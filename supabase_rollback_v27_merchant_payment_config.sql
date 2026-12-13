-- MotoGearHub V27 Rollback Script
-- Restores V26 protect_order_financials() and removes V27 merchant payment settings additions.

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
