-- MotoGearHub V27 — Configurable Merchant Payment Instructions & Refund Transition Guard
-- Safe & non-destructive: preserves V21–V26 security, existing orders, inventory, and catalog.
-- Keeps COD unchanged and payments in demonstration mode (never invents merchant credentials).
-- DO NOT run on production until reviewed and approved.

-- 1. Storage Bucket for Admin-Managed Merchant QR Codes (5 MB max, JPEG/PNG/WEBP only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('merchant-payment-qr', 'merchant-payment-qr', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "merchant_qr_select_authenticated" on storage.objects;
create policy "merchant_qr_select_authenticated"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'merchant-payment-qr');

drop policy if exists "merchant_qr_insert_admin" on storage.objects;
create policy "merchant_qr_insert_admin"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'merchant-payment-qr'
    and private.is_admin()
  );

drop policy if exists "merchant_qr_update_admin" on storage.objects;
create policy "merchant_qr_update_admin"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'merchant-payment-qr'
    and private.is_admin()
  )
  with check (
    bucket_id = 'merchant-payment-qr'
    and private.is_admin()
  );

drop policy if exists "merchant_qr_delete_admin" on storage.objects;
create policy "merchant_qr_delete_admin"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'merchant-payment-qr'
    and private.is_admin()
  );

-- 2. Configurable Merchant Payment Channels Table (Admin-managed, empty defaults until configured)
create table if not exists public.merchant_payment_settings (
  method text primary key check (method in ('GCash', 'PayPal', 'MariBank')),
  is_enabled boolean not null default true,
  recipient_name text not null default '',
  account_identifier text not null default '',
  instructions text not null default '',
  qr_image_path text not null default '',
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

alter table public.merchant_payment_settings enable row level security;

drop policy if exists "merchant_pay_settings_select_auth" on public.merchant_payment_settings;
create policy "merchant_pay_settings_select_auth"
  on public.merchant_payment_settings for select
  to authenticated
  using (true);

drop policy if exists "merchant_pay_settings_admin_write" on public.merchant_payment_settings;
create policy "merchant_pay_settings_admin_write"
  on public.merchant_payment_settings for all
  to authenticated
  using (private.is_admin())
  with check (private.is_admin());

do $$
begin
  perform set_config('mgh.merchant_seed', 'on', true);
  insert into public.merchant_payment_settings (method, is_enabled, recipient_name, account_identifier, instructions, qr_image_path)
  values
    ('GCash', true, '', '', 'Demonstration Mode: When configured by Admin, send the exact payable total to the GCash recipient details above, then enter your transaction reference and upload a proof screenshot below.', ''),
    ('PayPal', true, '', '', 'Demonstration Mode: When configured by Admin, send the exact payable total to the PayPal recipient email above, then enter your transaction reference and upload a proof screenshot below.', ''),
    ('MariBank', true, '', '', 'Demonstration Mode: When configured by Admin, transfer the exact payable total to the MariBank recipient account above, then enter your transaction reference and upload a proof screenshot below.', '')
  on conflict (method) do nothing;
end $$;

create or replace function public.guard_merchant_payment_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_qr text;
begin
  if coalesce(current_setting('mgh.merchant_seed', true), '') <> 'on'
     and not private.is_admin() then
    raise exception 'Only administrators can modify merchant payment details';
  end if;

  new.recipient_name := left(trim(coalesce(new.recipient_name, '')), 120);
  new.account_identifier := left(trim(coalesce(new.account_identifier, '')), 120);
  new.instructions := left(trim(coalesce(new.instructions, '')), 600);
  v_qr := left(trim(coalesce(new.qr_image_path, '')), 300);

  if new.method = 'PayPal' and new.account_identifier <> ''
     and new.account_identifier !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'PayPal recipient account must be a valid email address';
  end if;

  if v_qr <> '' then
    if v_qr !~* ('^' || new.method || '/[^/]+\.(jpe?g|png|webp)$') then
      raise exception 'Invalid merchant QR image path for %', new.method;
    end if;
    if not exists (
      select 1 from storage.objects so
      where so.bucket_id = 'merchant-payment-qr'
        and so.name = v_qr
        and coalesce((so.metadata->>'size')::bigint, 0) between 1 and 5242880
        and lower(coalesce(so.metadata->>'mimetype', '')) in ('image/jpeg', 'image/png', 'image/webp')
    ) then
      raise exception 'Merchant QR image not found or invalid (JPG/PNG/WEBP, max 5 MB)';
    end if;
  end if;

  new.qr_image_path := v_qr;
  new.updated_by := (select auth.uid());
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_merchant_payment_settings on public.merchant_payment_settings;
create trigger trg_guard_merchant_payment_settings
  before insert or update on public.merchant_payment_settings
  for each row execute function public.guard_merchant_payment_settings();

create or replace function public.admin_upsert_merchant_payment_setting(
  p_method text,
  p_is_enabled boolean default true,
  p_recipient_name text default '',
  p_account_identifier text default '',
  p_instructions text default '',
  p_qr_image_path text default ''
)
returns public.merchant_payment_settings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.merchant_payment_settings;
begin
  if not private.is_admin() then
    raise exception 'Only administrators can manage merchant payment settings';
  end if;

  insert into public.merchant_payment_settings (
    method, is_enabled, recipient_name, account_identifier, instructions, qr_image_path
  ) values (
    p_method, coalesce(p_is_enabled, true), p_recipient_name, p_account_identifier, p_instructions, p_qr_image_path
  )
  on conflict (method) do update
    set is_enabled = excluded.is_enabled,
        recipient_name = excluded.recipient_name,
        account_identifier = excluded.account_identifier,
        instructions = excluded.instructions,
        qr_image_path = excluded.qr_image_path
  returning * into v_row;

  return v_row;
end;
$$;

grant execute on function public.admin_upsert_merchant_payment_setting(text, boolean, text, text, text, text) to authenticated;

-- 3. Harden Refund & Payment Status Transitions in protect_order_financials()
create or replace function public.protect_order_financials()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_is_cod boolean := coalesce(new.payment_method, '') ~* '^Cash on Delivery';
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

  -- Enforce valid payment & refund transition state machine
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
    if new.payment_status = 'Refunded' and old.payment_status not in ('Paid', 'Refund Pending') then
      raise exception 'Only Paid or Refund Pending orders can be marked Refunded (current: %)', old.payment_status;
    end if;
    if not v_is_cod and new.payment_status = 'Unpaid' then
      raise exception 'Prepaid orders cannot revert to Unpaid';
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

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'merchant_payment_settings'
    ) then
      alter publication supabase_realtime add table public.merchant_payment_settings;
    end if;
  end if;
end $$;
