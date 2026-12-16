-- MotoGearHub V29 Rollback Script
-- Restores V27 protect_order_financials() and removes staff_process_refund() while preserving audit logs.

drop function if exists public.staff_process_refund(bigint, text, text, boolean, text, text);
drop function if exists public.admin_initialize_color_variants(bigint, jsonb, jsonb);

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

  if not v_is_cod
     and new.status is distinct from old.status
     and new.status in ('Processing', 'Shipped', 'Delivered')
     and new.payment_status <> 'Paid' then
    raise exception 'Prepaid orders must have payment approved (Paid) before moving to %', new.status;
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
