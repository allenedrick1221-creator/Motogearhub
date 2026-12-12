-- MotoGearHub Capstone Readiness Migration
-- Safe & idempotent: run in Supabase Dashboard -> SQL Editor

-- 1. Installation time slots & conflict prevention
alter table public.installation_bookings
  add column if not exists preferred_slot text not null default '09:00 AM';

-- Assign distinct slots to any existing bookings sharing the same date (preserves all rows)
with ranked as (
  select id,
         row_number() over (partition by preferred_date order by id) as rn
  from public.installation_bookings
  where status <> 'Cancelled' and preferred_date <> ''
),
slots as (
  select array['09:00 AM','10:30 AM','01:00 PM','02:30 PM','04:00 PM'] as arr
)
update public.installation_bookings b
set preferred_slot = case
  when r.rn <= 5 then (select arr[r.rn] from slots)
  else 'Slot ' || r.rn::text
end
from ranked r
where b.id = r.id;

create unique index if not exists idx_unique_booking_slot
  on public.installation_bookings (preferred_date, preferred_slot)
  where status <> 'Cancelled' and preferred_date <> '';

create or replace function public.get_booked_slots(p_date text)
returns table(preferred_slot text)
language sql
stable
security definer
set search_path = ''
as $$
  select b.preferred_slot
  from public.installation_bookings b
  where b.preferred_date = p_date
    and b.status <> 'Cancelled';
$$;

grant execute on function public.get_booked_slots(text) to anon, authenticated;

-- 2. Public order status lookup by exact order code (returns no PII)
create or replace function public.track_order_public(p_order_code text)
returns table(
  order_code text,
  status text,
  total numeric,
  payment_method text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select o.order_code, o.status, o.total, split_part(o.payment_method, ' (', 1) as payment_method, o.created_at
  from public.orders o
  where upper(o.order_code) = upper(trim(p_order_code))
  limit 1;
$$;

grant execute on function public.track_order_public(text) to anon, authenticated;

-- 3. Automatic stock deduction + stock_movements audit log on order item insert
create or replace function public.decrement_stock_on_order_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if new.product_id is not null then
    update public.products
    set stock = greatest(0, stock - new.qty)
    where id = new.product_id;

    select order_code into v_code from public.orders where id = new.order_id;

    insert into public.stock_movements (product_id, product_name, type, qty, reference)
    values (new.product_id, new.product_name, 'Stock Out', new.qty, coalesce(v_code, 'ORDER-' || new.order_id::text));
  end if;
  return new;
end;
$$;

drop trigger if exists on_order_item_inserted on public.order_items;
create trigger on_order_item_inserted
  after insert on public.order_items
  for each row execute function public.decrement_stock_on_order_item();
