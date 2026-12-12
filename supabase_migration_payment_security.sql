-- MotoGearHub Payment Security Hardening Migration
-- Safe & idempotent; preserves all existing orders, products, variants, and user accounts.

-- 1. Idempotency key on orders to prevent duplicate orders / duplicate payments
alter table public.orders
  add column if not exists idempotency_key text;

create unique index if not exists idx_orders_idempotency_key
  on public.orders(user_id, idempotency_key)
  where idempotency_key is not null;

-- 2. Block direct client INSERT into orders and order_items (must use place_order_secure RPC)
drop policy if exists "orders_insert_own" on public.orders;
drop policy if exists "order_items_insert_own" on public.order_items;

-- 3. Trigger to prevent unauthorized payment_status / total tampering on orders
create or replace function public.protect_order_financials()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_staff_or_admin() then
    raise exception 'Only authorized staff or admin can modify order or payment status';
  end if;
  if new.payment_status is distinct from old.payment_status then
    if new.payment_status = 'Paid' and new.payment_verified_at is null then
      new.payment_verified_at := now();
    elsif new.payment_status <> 'Paid' then
      new.payment_verified_at := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_order_financials on public.orders;
create trigger trg_protect_order_financials
  before update on public.orders
  for each row execute function public.protect_order_financials();

-- 4. Hardened atomic place_order_secure with idempotency, server-side pricing, and safe payment_status
create or replace function public.place_order_secure(
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_delivery_address text,
  p_payment_method text,
  p_notes text,
  p_discount_code text,
  p_items jsonb,
  p_idempotency_key text default null
)
returns table(order_id bigint, order_code text, total numeric)
language plpgsql
security definer
set search_path = ''
as $$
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
    select id, o.order_code, o.total into v_existing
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
$$;

grant execute on function public.place_order_secure(text, text, text, text, text, text, text, jsonb, text) to authenticated;
