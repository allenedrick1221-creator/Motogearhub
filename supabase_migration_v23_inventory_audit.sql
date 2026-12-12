-- MotoGearHub V23 — Inventory Management Audit Migration
-- Safe & non-destructive: preserves all 40 product IDs, prices, existing stock, order history, V21 security, and V22 catalog.
-- DO NOT run on production until reviewed and approved.

-- 1. Remove legacy 4-arg overload that clamped negative stock to 0
drop function if exists public.record_stock_movement(bigint, text, integer, text);

-- 1b. Allow Refund Pending and Refunded payment_status values for cancelled paid orders
alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check
  check (payment_status in ('Unpaid', 'Pending', 'Paid', 'Refund Pending', 'Refunded', 'Cancelled'));

-- 2. Harden 5-arg record_stock_movement with row locking and movement-type validation
create or replace function public.record_stock_movement(
  p_product_id bigint,
  p_type text,
  p_qty integer,
  p_reference text,
  p_variant_id bigint default null::bigint
)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_name text;
  v_label text := '';
  v_new_stock integer;
begin
  if not private.is_staff_or_admin() then
    raise exception 'Staff or Admin access required';
  end if;
  if p_qty is null or p_qty <= 0 then
    raise exception 'Quantity must be positive';
  end if;
  if p_type not in ('Stock In', 'Stock Out') then
    raise exception 'Invalid movement type';
  end if;

  select name into v_name from public.products where id = p_product_id for update;
  if v_name is null then
    raise exception 'Product not found';
  end if;

  if p_variant_id is not null then
    select variant_label into v_label
    from public.product_variants
    where id = p_variant_id and product_id = p_product_id
    for update;
    if v_label is null then
      raise exception 'Variant not found for product';
    end if;

    if p_type = 'Stock Out' then
      update public.product_variants
      set stock = stock - p_qty
      where id = p_variant_id and stock >= p_qty
      returning stock into v_new_stock;
      if v_new_stock is null then
        raise exception 'Insufficient variant stock for Stock Out';
      end if;
    else
      update public.product_variants
      set stock = stock + p_qty
      where id = p_variant_id
      returning stock into v_new_stock;
    end if;

    update public.products
    set stock = coalesce((select sum(stock) from public.product_variants where product_id = p_product_id and is_active), 0)
    where id = p_product_id;
  else
    if p_type = 'Stock Out' then
      update public.products
      set stock = stock - p_qty
      where id = p_product_id and stock >= p_qty
      returning stock into v_new_stock;
      if v_new_stock is null then
        raise exception 'Insufficient product stock for Stock Out';
      end if;
    else
      update public.products
      set stock = stock + p_qty
      where id = p_product_id
      returning stock into v_new_stock;
    end if;
  end if;

  insert into public.stock_movements (product_id, variant_id, variant_label, product_name, type, qty, reference, created_by)
  values (p_product_id, p_variant_id, v_label, v_name, p_type, p_qty, coalesce(p_reference, ''), (select auth.uid()));

  return v_new_stock;
end;
$function$;

-- 3. Prevent silent overselling in direct order_items trigger
create or replace function public.decrement_stock_on_order_item()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_code text;
  v_updated integer;
begin
  if current_setting('mgh.skip_stock_trigger', true) = 'on' then
    return new;
  end if;

  if new.variant_id is not null then
    update public.product_variants
    set stock = stock - new.qty
    where id = new.variant_id and stock >= new.qty;
    get diagnostics v_updated = row_count;
    if v_updated = 0 then
      raise exception 'Insufficient variant stock for %', coalesce(new.product_name, 'item');
    end if;
    update public.products
    set stock = coalesce((select sum(stock) from public.product_variants where product_id = new.product_id and is_active), 0)
    where id = new.product_id;
  elsif new.product_id is not null then
    update public.products
    set stock = stock - new.qty
    where id = new.product_id and stock >= new.qty;
    get diagnostics v_updated = row_count;
    if v_updated = 0 then
      raise exception 'Insufficient stock for %', coalesce(new.product_name, 'item');
    end if;
  end if;

  if new.product_id is not null then
    select order_code into v_code from public.orders where id = new.order_id;
    insert into public.stock_movements (product_id, variant_id, variant_label, product_name, type, qty, reference)
    values (new.product_id, new.variant_id, coalesce(new.variant_label, new.color, ''), new.product_name, 'Stock Out', new.qty, coalesce(v_code, 'ORDER-' || new.order_id::text));
  end if;
  return new;
end;
$function$;

-- 4. Automatic, idempotent restocking on order cancellation (and prevent reopening cancelled orders)
create or replace function public.restock_on_order_cancel()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_ref text;
  v_it record;
begin
  if old.status = 'Cancelled' and new.status <> 'Cancelled' then
    raise exception 'Cancelled orders cannot be reopened; please create a new order';
  end if;

  if old.status <> 'Cancelled' and new.status = 'Cancelled' then
    if old.status in ('Shipped', 'Delivered') then
      raise exception 'Shipped or Delivered orders cannot be cancelled directly; process a return instead';
    end if;

    if old.payment_status = 'Paid' and new.payment_status = 'Paid' then
      new.payment_status := 'Refund Pending';
    elsif old.payment_status in ('Pending', 'Unpaid') and new.payment_status = old.payment_status then
      new.payment_status := 'Cancelled';
    end if;

    -- Historical/seeded orders without a matching Stock Out movement must not inflate live inventory
    if not exists (
      select 1 from public.stock_movements
      where reference = new.order_code and type = 'Stock Out'
    ) then
      return new;
    end if;

    v_ref := 'RESTOCK-' || coalesce(new.order_code, 'ORDER-' || new.id::text);
    if exists (select 1 from public.stock_movements where reference = v_ref) then
      return new;
    end if;

    for v_it in
      select product_id, variant_id, variant_label, color, product_name, qty
      from public.order_items
      where order_id = new.id
    loop
      if v_it.variant_id is not null then
        update public.product_variants
        set stock = stock + v_it.qty
        where id = v_it.variant_id;

        update public.products
        set stock = coalesce((select sum(stock) from public.product_variants where product_id = v_it.product_id and is_active), 0)
        where id = v_it.product_id;
      elsif v_it.product_id is not null then
        update public.products
        set stock = stock + v_it.qty
        where id = v_it.product_id;
      end if;

      if v_it.product_id is not null then
        insert into public.stock_movements (
          product_id, variant_id, variant_label, product_name, type, qty, reference, created_by
        ) values (
          v_it.product_id,
          v_it.variant_id,
          coalesce(v_it.variant_label, v_it.color, ''),
          v_it.product_name,
          'Stock In',
          v_it.qty,
          v_ref,
          (select auth.uid())
        );
      end if;
    end loop;
  end if;

  return new;
end;
$function$;

drop trigger if exists trg_restock_on_order_cancel on public.orders;
create trigger trg_restock_on_order_cancel
  before update of status on public.orders
  for each row
  execute function public.restock_on_order_cancel();

-- 5. Enforce unverified color-stock block in place_order_secure (while preserving V21 & V22 protections)
create or replace function public.place_order_secure(
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_delivery_address text,
  p_payment_method text,
  p_notes text,
  p_discount_code text,
  p_items jsonb,
  p_idempotency_key text default null::text
)
returns table(order_id bigint, order_code text, total numeric)
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_existing record;
  v_item jsonb;
  v_pid bigint;
  v_vid bigint;
  v_qty integer;
  v_label text;
  v_prod record;
  v_var record;
  v_unit_price numeric(10,2);
  v_sku text;
  v_img text;
  v_subtotal numeric(10,2) := 0;
  v_discount numeric(10,2) := 0;
  v_delivery numeric(10,2) := 0;
  v_total numeric(10,2) := 0;
  v_code text;
  v_oid bigint;
  v_pay_status text;
  v_clean_pay text;
  v_resolved jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if nullif(trim(coalesce(p_idempotency_key, '')), '') is not null then
    select o.id, o.order_code, o.total into v_existing
    from public.orders o
    where o.user_id = v_uid and o.idempotency_key = trim(p_idempotency_key)
    limit 1;
    if v_existing.id is not null then
      return query select v_existing.id, v_existing.order_code, v_existing.total;
      return;
    end if;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart is empty';
  end if;

  v_clean_pay := left(trim(coalesce(p_payment_method, 'Cash on Delivery')), 80);
  if v_clean_pay ~* '(cardNumber|cvv|cardCvv)' then
    raise exception 'Direct card credentials are not permitted';
  end if;

  perform set_config('mgh.skip_stock_trigger', 'on', true);

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_pid := (v_item->>'product_id')::bigint;
    v_vid := nullif(v_item->>'variant_id', '')::bigint;
    v_qty := coalesce((v_item->>'qty')::integer, 0);
    v_label := coalesce(v_item->>'variant_label', '');

    if v_qty <= 0 then
      raise exception 'Invalid item quantity';
    end if;

    select * into v_prod from public.products where id = v_pid for update;
    if v_prod.id is null then
      raise exception 'Product % not found', v_pid;
    end if;

    if nullif(trim(coalesce(v_prod.catalog_warning, '')), '') is not null then
      raise exception 'Product % (%) is pending verification and cannot be purchased: %', v_prod.name, v_prod.sku, v_prod.catalog_warning;
    end if;

    if v_vid is not null then
      select * into v_var from public.product_variants
      where id = v_vid and product_id = v_pid and is_active = true
      for update;
      if v_var.id is null then
        raise exception 'Selected variant is unavailable for %', v_prod.name;
      end if;
      if v_var.stock < v_qty then
        raise exception 'Only % left in stock for % (%)', v_var.stock, v_prod.name, v_var.variant_label;
      end if;
      v_unit_price := v_var.price;
      v_sku := v_var.sku;
      v_label := v_var.variant_label;
      v_img := coalesce(nullif(v_var.image, ''), v_prod.image);

      update public.product_variants set stock = stock - v_qty where id = v_var.id;
      update public.products
      set stock = coalesce((select sum(stock) from public.product_variants where product_id = v_pid and is_active), 0)
      where id = v_pid;
    else
      if coalesce(array_length(v_prod.colors, 1), 0) > 0 then
        raise exception 'Product % (%) requires verified per-color variant stock before purchase', v_prod.name, v_prod.sku;
      end if;
      if v_prod.stock < v_qty then
        raise exception 'Only % left in stock for %', v_prod.stock, v_prod.name;
      end if;
      v_unit_price := v_prod.price;
      v_sku := v_prod.sku;
      v_img := coalesce(nullif(v_prod.color_images->>v_label, ''), v_prod.image);

      update public.products set stock = stock - v_qty where id = v_pid;
    end if;

    v_subtotal := v_subtotal + (v_unit_price * v_qty);
    v_resolved := v_resolved || jsonb_build_object(
      'product_id', v_pid,
      'variant_id', v_vid,
      'variant_label', v_label,
      'sku', v_sku,
      'product_name', v_prod.name,
      'image', v_img,
      'qty', v_qty,
      'price', v_unit_price
    );
  end loop;

  if upper(trim(coalesce(p_discount_code, ''))) = 'RIDEON10' then
    v_discount := round(v_subtotal * 0.10, 2);
  end if;

  if (v_subtotal - v_discount) >= 1500 then
    v_delivery := 0;
  else
    v_delivery := 49;
  end if;

  v_total := greatest(0, v_subtotal - v_discount + v_delivery);
  v_code := 'MGH-' || (1053 + floor(random() * 8900)::int)::text;
  v_pay_status := case when v_clean_pay ~* '^Cash on Delivery' then 'Unpaid' else 'Pending' end;

  insert into public.orders (
    order_code, user_id, customer_name, customer_email, customer_phone,
    delivery_address, payment_method, payment_status, notes, subtotal, delivery_fee, total, status, idempotency_key
  ) values (
    v_code, v_uid, trim(p_customer_name), trim(p_customer_email), trim(p_customer_phone),
    trim(p_delivery_address), v_clean_pay, v_pay_status, coalesce(p_notes, ''),
    greatest(0, v_subtotal - v_discount), v_delivery, v_total, 'Pending', nullif(trim(coalesce(p_idempotency_key, '')), '')
  ) returning id into v_oid;

  for v_item in select * from jsonb_array_elements(v_resolved) loop
    insert into public.order_items (
      order_id, product_id, variant_id, variant_label, sku, product_name, color, image, qty, price
    ) values (
      v_oid,
      (v_item->>'product_id')::bigint,
      nullif(v_item->>'variant_id', '')::bigint,
      coalesce(v_item->>'variant_label', ''),
      coalesce(v_item->>'sku', ''),
      v_item->>'product_name',
      coalesce(v_item->>'variant_label', ''),
      coalesce(v_item->>'image', ''),
      (v_item->>'qty')::integer,
      (v_item->>'price')::numeric
    );

    insert into public.stock_movements (
      product_id, variant_id, variant_label, product_name, type, qty, reference, created_by
    ) values (
      (v_item->>'product_id')::bigint,
      nullif(v_item->>'variant_id', '')::bigint,
      coalesce(v_item->>'variant_label', ''),
      v_item->>'product_name',
      'Stock Out',
      (v_item->>'qty')::integer,
      v_code,
      v_uid
    );
  end loop;

  delete from public.cart_items where user_id = v_uid;

  return query select v_oid, v_code, v_total;
end;
$function$;
