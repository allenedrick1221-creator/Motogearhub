-- MotoGearHub V27 Safe Rollback Migration
-- Preserves merchant payment settings and merchant QR storage metadata in private_backups (with RLS),
-- leaves storage.objects QR files intact, and restores V26 protect_order_financials() & place_order_secure().

begin;

create schema if not exists private_backups;
revoke all on schema private_backups from public, anon, authenticated;

create table if not exists private_backups.merchant_payment_settings_v27_rollback (
  rollback_run_id uuid not null,
  backed_up_at timestamptz not null default now(),
  method text not null,
  is_enabled boolean not null,
  recipient_name text not null,
  account_identifier text not null,
  instructions text not null,
  qr_image_path text not null,
  updated_by uuid,
  updated_at timestamptz,
  primary key (rollback_run_id, method)
);

create table if not exists private_backups.merchant_qr_objects_v27_rollback (
  rollback_run_id uuid not null,
  backed_up_at timestamptz not null default now(),
  object_id uuid not null,
  bucket_id text,
  name text,
  metadata jsonb,
  primary key (rollback_run_id, object_id)
);

create table if not exists private_backups.function_defs_v27_rollback (
  rollback_run_id uuid not null,
  backed_up_at timestamptz not null default now(),
  signature text not null,
  definition text not null,
  primary key (rollback_run_id, signature)
);

alter table private_backups.merchant_payment_settings_v27_rollback enable row level security;
alter table private_backups.merchant_qr_objects_v27_rollback enable row level security;
alter table private_backups.function_defs_v27_rollback enable row level security;

revoke all on all tables in schema private_backups from public, anon, authenticated;

-- Snapshot merchant payment settings, merchant QR storage objects, and V27 functions before rollback
do $$
declare
  v_run_id uuid := gen_random_uuid();
begin
  if to_regclass('public.merchant_payment_settings') is not null then
    execute $q$
      insert into private_backups.merchant_payment_settings_v27_rollback (
        rollback_run_id, method, is_enabled, recipient_name, account_identifier, instructions, qr_image_path, updated_by, updated_at
      )
      select $1, method, is_enabled, recipient_name, account_identifier, instructions, qr_image_path, updated_by, updated_at
      from public.merchant_payment_settings
    $q$ using v_run_id;
  end if;

  insert into private_backups.merchant_qr_objects_v27_rollback (
    rollback_run_id, object_id, bucket_id, name, metadata
  )
  select v_run_id, so.id, so.bucket_id, so.name, so.metadata
  from storage.objects so
  where so.bucket_id = 'merchant-payment-qr';

  insert into private_backups.function_defs_v27_rollback (rollback_run_id, signature, definition)
  select
    v_run_id,
    p.oid::regprocedure::text,
    pg_get_functiondef(p.oid)
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('admin_upsert_merchant_payment_setting', 'guard_merchant_payment_settings', 'protect_order_financials', 'place_order_secure');
end $$;

-- Remove merchant_payment_settings from supabase_realtime if present
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'merchant_payment_settings'
     ) then
    execute 'alter publication supabase_realtime drop table public.merchant_payment_settings';
  end if;
end $$;

-- Drop V27 RPC, trigger, table, and QR policies (do NOT delete bucket or QR objects in storage.objects)
drop function if exists public.admin_upsert_merchant_payment_setting(text, boolean, text, text, text, text);
drop trigger if exists trg_guard_merchant_payment_settings on public.merchant_payment_settings;
drop function if exists public.guard_merchant_payment_settings();
drop table if exists public.merchant_payment_settings;

drop policy if exists "merchant_qr_select_authenticated" on storage.objects;
drop policy if exists "merchant_qr_insert_admin" on storage.objects;
drop policy if exists "merchant_qr_update_admin" on storage.objects;
drop policy if exists "merchant_qr_delete_admin" on storage.objects;

-- Restore V26 protect_order_financials()
create or replace function public.protect_order_financials()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('mgh.payment_rpc', true), '') <> 'on' and not private.is_staff_or_admin() then
    raise exception 'Only authorized staff or admin can modify order or payment status';
  end if;

  if new.total is distinct from old.total
     or new.subtotal is distinct from old.subtotal
     or new.delivery_fee is distinct from old.delivery_fee then
    raise exception 'Order amounts cannot be modified after checkout';
  end if;

  if coalesce(new.payment_method, '') !~* '^Cash on Delivery'
     and new.payment_status is distinct from old.payment_status
     and new.payment_status in ('Paid', 'Rejected')
     and coalesce(current_setting('mgh.payment_rpc', true), '') <> 'on' then
    raise exception 'Prepaid payments must be approved or rejected through payment verification';
  end if;

  if coalesce(new.payment_method, '') !~* '^Cash on Delivery'
     and new.status is distinct from old.status
     and new.status in ('Processing', 'Shipped', 'Delivered')
     and new.payment_status <> 'Paid' then
    raise exception 'Prepaid orders must have payment approved (Paid) before moving to %', new.status;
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

-- Restore V26 place_order_secure() (without dependency on dropped merchant_payment_settings)
create or replace function public.place_order_secure(
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_delivery_address text,
  p_payment_method text,
  p_notes text,
  p_discount_code text,
  p_items jsonb,
  p_idempotency_key text default null::text,
  p_payment_reference text default ''::text,
  p_payment_proof_path text default ''::text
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
  v_clean_ref text;
  v_clean_proof text;
  v_is_cod boolean;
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

  v_is_cod := v_clean_pay ~* '^Cash on Delivery';
  v_clean_ref := left(trim(coalesce(p_payment_reference, '')), 120);
  v_clean_proof := left(trim(coalesce(p_payment_proof_path, '')), 300);

  if not v_is_cod then
    if v_clean_ref = '' then
      raise exception 'Transaction reference number is required for online wallet payments';
    end if;
    if v_clean_proof = '' then
      raise exception 'Proof-of-payment image upload is required for online wallet payments';
    end if;
    if v_clean_proof not like (v_uid::text || '/%') then
      raise exception 'Invalid payment proof ownership';
    end if;
    if v_clean_proof !~* '\.(jpe?g|png|webp)$' then
      raise exception 'Invalid payment proof file type';
    end if;
    if not exists (
      select 1 from storage.objects so
      where so.bucket_id = 'payment-proofs'
        and so.name = v_clean_proof
        and coalesce((so.metadata->>'size')::bigint, 0) between 1 and 5242880
        and lower(coalesce(so.metadata->>'mimetype', '')) in ('image/jpeg', 'image/png', 'image/webp')
    ) then
      raise exception 'Payment proof file not found or invalid (JPG/PNG/WEBP, max 5 MB)';
    end if;
    if exists (
      select 1 from public.orders o
      where lower(trim(o.payment_reference)) = lower(v_clean_ref)
    ) or exists (
      select 1 from public.payment_verification_logs l
      where nullif(trim(l.payment_reference), '') is not null
        and lower(trim(l.payment_reference)) = lower(v_clean_ref)
    ) then
      raise exception 'Duplicate transaction reference number: this reference has already been used';
    end if;
    if exists (
      select 1 from public.orders o
      where o.payment_proof_path = v_clean_proof
    ) or exists (
      select 1 from public.payment_verification_logs l
      where l.payment_proof_path = v_clean_proof
    ) then
      raise exception 'This payment proof image was already submitted';
    end if;
  else
    v_clean_ref := '';
    v_clean_proof := '';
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
  v_pay_status := case when v_is_cod then 'Unpaid' else 'Pending' end;

  insert into public.orders (
    order_code, user_id, customer_name, customer_email, customer_phone,
    delivery_address, payment_method, payment_status, payment_reference, payment_proof_path,
    notes, subtotal, delivery_fee, total, status, idempotency_key
  ) values (
    v_code, v_uid, trim(p_customer_name), trim(p_customer_email), trim(p_customer_phone),
    trim(p_delivery_address), v_clean_pay, v_pay_status, v_clean_ref, v_clean_proof,
    coalesce(p_notes, ''), greatest(0, v_subtotal - v_discount), v_delivery, v_total, 'Pending',
    nullif(trim(coalesce(p_idempotency_key, '')), '')
  ) returning id into v_oid;

  if not v_is_cod then
    insert into public.payment_verification_logs (
      order_id, order_code, action, payment_method, payment_reference, payment_proof_path, actor_id, actor_name
    ) values (
      v_oid, v_code, 'Submitted', v_clean_pay, v_clean_ref, v_clean_proof, v_uid, trim(p_customer_name)
    );
  end if;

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

revoke all on function public.place_order_secure(text, text, text, text, text, text, text, jsonb, text, text, text) from public, anon;
grant execute on function public.place_order_secure(text, text, text, text, text, text, text, jsonb, text, text, text) to authenticated;

commit;
