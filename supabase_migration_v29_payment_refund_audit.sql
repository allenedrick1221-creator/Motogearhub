-- MotoGearHub V29 — Authorized Refund Workflow with Audit History & Unified Fulfillment Guard
-- Safe & non-destructive: preserves V21–V28 security, existing orders, inventory, and catalog.
-- Keeps COD unchanged and payments in demonstration mode.

-- 1. Extend payment_verification_logs action check to include refund lifecycle actions
alter table public.payment_verification_logs drop constraint if exists payment_verification_logs_action_check;
alter table public.payment_verification_logs add constraint payment_verification_logs_action_check
  check (action in ('Submitted', 'Approved', 'Rejected', 'Resubmitted', 'Refund Pending', 'Refunded'));

-- 2. Harden protect_order_financials() to enforce explicit refund RPC and block refunded/cancelled fulfillment for ALL methods (Prepaid & COD)
create or replace function public.protect_order_financials()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_is_cod boolean := coalesce(new.payment_method, '') ~* '^Cash on Delivery(\s|\(|$)';
begin
  if coalesce(current_setting('mgh.payment_rpc', true), '') <> 'on' and not private.is_staff_or_admin() then
    raise exception 'Only authorized staff or admin can modify order or payment status';
  end if;

  if new.payment_method is distinct from old.payment_method then
    raise exception 'Payment method cannot be changed after checkout';
  end if;

  -- The later restock trigger used to promote Paid to Refund Pending silently.
  if new.status = 'Cancelled' and old.status <> 'Cancelled' and old.payment_status = 'Paid'
     and new.payment_status <> 'Refund Pending' then
    raise exception 'Cancelling a paid order requires the authorized refund workflow with a reason';
  end if;
  if new.status = 'Cancelled' and new.payment_status = 'Paid' and old.payment_status <> 'Paid' then
    raise exception 'Cannot collect payment on a cancelled order';
  end if;

  if new.total is distinct from old.total
     or new.subtotal is distinct from old.subtotal
     or new.delivery_fee is distinct from old.delivery_fee then
    raise exception 'Order amounts cannot be modified after checkout';
  end if;

  if not v_is_cod
     and new.payment_status is distinct from old.payment_status
     and new.payment_status in ('Paid', 'Rejected')
     and coalesce(current_setting('mgh.payment_rpc', true), '') <> 'on' then
    raise exception 'Prepaid payments must be approved or rejected through payment verification';
  end if;

  if new.payment_status is distinct from old.payment_status
     and new.payment_status in ('Refund Pending', 'Refunded')
     and coalesce(current_setting('mgh.refund_order', true), '') <> old.id::text then
    raise exception 'Refunds must be processed through the authorized refund workflow with a reason';
  end if;

  -- Enforce strict payment & refund transition state machine: Paid -> Refund Pending -> Refunded
  if new.payment_status is distinct from old.payment_status then
    if old.payment_status in ('Refunded', 'Cancelled') then
      raise exception 'Payment status % is final and cannot be changed to %', old.payment_status, new.payment_status;
    end if;
    if old.payment_status = 'Refund Pending' and new.payment_status <> 'Refunded' then
      raise exception 'Refund Pending orders can only transition to Refunded';
    end if;
    if new.payment_status = 'Refund Pending' and old.payment_status <> 'Paid' then
      raise exception 'Only Paid orders can enter Refund Pending (current: %)', old.payment_status;
    end if;
    if new.payment_status = 'Refunded' and old.payment_status <> 'Refund Pending' then
      raise exception 'Refunded status requires Refund Pending first (Paid -> Refund Pending -> Refunded, current: %)', old.payment_status;
    end if;
    if old.payment_status = 'Paid' and new.payment_status <> 'Refund Pending' then
      raise exception 'Paid orders can only transition to Refund Pending (current: % -> %)', old.payment_status, new.payment_status;
    end if;
    if not v_is_cod and new.payment_status = 'Unpaid' then
      raise exception 'Prepaid orders cannot revert to Unpaid';
    end if;
    if old.payment_status = 'Rejected' and new.payment_status not in ('Pending', 'Cancelled') then
      raise exception 'Rejected orders can only transition to Pending (via resubmission) or Cancelled';
    end if;
    if v_is_cod and old.payment_status in ('Unpaid', 'Pending') and new.payment_status not in ('Paid', 'Cancelled') then
      raise exception 'COD orders with status % can only transition to Paid or Cancelled', old.payment_status;
    end if;
  end if;

  -- Block advancing refunded/cancelled orders (Prepaid or COD) or unverified prepaid orders into fulfillment
  if new.status is distinct from old.status
     and new.status in ('Processing', 'Shipped', 'Delivered') then
    if new.payment_status in ('Refund Pending', 'Refunded', 'Cancelled') then
      raise exception 'Orders with payment status % cannot proceed to %', new.payment_status, new.status;
    end if;
    if not v_is_cod and new.payment_status <> 'Paid' then
      raise exception 'Prepaid orders must have payment approved (Paid) before moving to %', new.status;
    end if;
  end if;

  if new.payment_status is distinct from old.payment_status then
    if new.payment_status = 'Paid' and new.payment_verified_at is null then
      new.payment_verified_at := now();
    elsif new.payment_status in ('Pending', 'Unpaid', 'Rejected', 'Cancelled') then
      new.payment_verified_at := null;
    end if;
  end if;

  return new;
end;
$$;

-- 3. Explicit Authorized Refund Workflow RPC with Reason & Audit History
create or replace function public.staff_process_refund(
  p_order_id bigint,
  p_target_status text,
  p_reason text,
  p_cancel_order boolean default false,
  p_notes text default null,
  p_expected_status text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_actor_name text;
  v_ord record;
  v_reason text := regexp_replace(coalesce(p_reason, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
begin
  if not private.is_staff_or_admin() then
    raise exception 'Only authorized staff or admin can process refunds';
  end if;
  if p_target_status is null or p_target_status not in ('Refund Pending', 'Refunded') then
    raise exception 'Invalid refund target status: %', p_target_status;
  end if;
  if v_reason = '' then
    raise exception 'Refund reason or reference is required';
  end if;

  if length(v_reason) > 300 then
    raise exception 'Refund reason cannot exceed 300 characters';
  end if;
  select * into v_ord from public.orders where id = p_order_id for update;
  if v_ord.id is null then
    raise exception 'Order not found';
  end if;
  if p_expected_status is not null and p_expected_status is distinct from v_ord.status then
    raise exception 'Order status changed. Reopen the order to review it.';
  end if;
  if p_cancel_order and v_ord.status in ('Shipped','Delivered') then
    raise exception 'Shipped or Delivered orders cannot be cancelled directly';
  end if;
  if p_target_status = 'Refund Pending' and v_ord.payment_status <> 'Paid' then
    raise exception 'Only Paid orders can enter Refund Pending (current: %)', v_ord.payment_status;
  end if;
  if p_target_status = 'Refunded' and v_ord.payment_status <> 'Refund Pending' then
    raise exception 'Refunded status requires Refund Pending first (Paid -> Refund Pending -> Refunded, current: %)', v_ord.payment_status;
  end if;

  select coalesce(full_name, email, 'Staff') into v_actor_name from public.profiles where id = v_uid;
  perform set_config('mgh.refund_order', p_order_id::text, true);

  update public.orders
  set payment_status = p_target_status,
      status = case when p_cancel_order then 'Cancelled' else status end,
      notes = coalesce(p_notes, notes),
      payment_reviewed_by = v_uid,
      payment_reviewer_name = v_actor_name,
      payment_reviewed_at = now()
  where id = p_order_id;

  perform set_config('mgh.refund_order', '', true);

  insert into public.payment_verification_logs (
    order_id, order_code, action, payment_method, payment_reference, payment_proof_path, reason, actor_id, actor_name
  ) values (
    v_ord.id,
    v_ord.order_code,
    p_target_status,
    v_ord.payment_method,
    v_ord.payment_reference,
    v_ord.payment_proof_path,
    v_reason,
    v_uid,
    v_actor_name
  );

  return jsonb_build_object('ok', true, 'order_id', v_ord.id, 'payment_status', p_target_status);
end;
$function$;

revoke all on function public.staff_process_refund(bigint, text, text, boolean, text, text) from public, anon;
grant execute on function public.staff_process_refund(bigint, text, text, boolean, text, text) to authenticated;

-- 4. First-time allocation only. Lock the product and commit all rows together.
-- Run with the caller's existing product / variant policies.
create or replace function public.admin_initialize_color_variants(
  p_product_id bigint, p_product jsonb, p_variants jsonb
) returns integer
language plpgsql security invoker set search_path = ''
as $$
declare
  v_product public.products;
  v_edit public.products;
  v_count integer;
  v_sum bigint;
begin
  if private.is_admin() is not true then
    raise exception 'Only administrators can initialize color inventory';
  end if;
  select * into strict v_product from public.products where id = p_product_id for update;
  if exists (select 1 from public.product_variants where product_id = p_product_id) then
    raise exception 'Variants already exist. Reload the product.';
  end if;
  v_edit := jsonb_populate_record(v_product, p_product);
  if coalesce(cardinality(v_edit.colors),0) = 0 or jsonb_typeof(p_variants) is distinct from 'array' then
    raise exception 'Enter a stock count for each color';
  end if;
  select count(*), sum(v.stock) into v_count,v_sum
    from jsonb_populate_recordset(null::public.product_variants, p_variants) v
    where v.stock >= 0 and v.price >= 0 and v.is_active and trim(v.sku) <> ''
      and trim(v.variant_label) <> '' and v.attributes->>'color' = any(v_edit.colors);
  if v_count <> jsonb_array_length(p_variants) or v_count <> cardinality(v_edit.colors)
     or (select count(distinct lower(x->'attributes'->>'color')) from jsonb_array_elements(p_variants) x) <> v_count then
    raise exception 'Provide one valid active row per color';
  end if;
  if v_sum is distinct from v_product.stock::bigint then
    raise exception 'Color counts must match the current warehouse stock of %', v_product.stock;
  end if;
  insert into public.product_variants(product_id,sku,variant_label,attributes,price,stock,image,is_active)
    select p_product_id, v.sku, v.variant_label, v.attributes, v.price, v.stock, coalesce(v.image,''), true
    from jsonb_populate_recordset(null::public.product_variants, p_variants) v;
  update public.products set sku=v_edit.sku, name=v_edit.name, brand=v_edit.brand,
    price=v_edit.price, original_price=v_edit.original_price, category_id=v_edit.category_id,
    category=v_edit.category, image=v_edit.image, colors=v_edit.colors, color_images=v_edit.color_images,
    catalog_warning=v_edit.catalog_warning where id=p_product_id;
  if not found then raise exception 'Product could not be saved'; end if;
  return v_count;
end;
$$;
revoke all on function public.admin_initialize_color_variants(bigint,jsonb,jsonb) from public, anon;
grant execute on function public.admin_initialize_color_variants(bigint,jsonb,jsonb) to authenticated;
