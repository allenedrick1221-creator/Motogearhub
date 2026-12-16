-- Additive. Existing orders deliberately have no historical cost snapshot.
begin;

create table public.verified_product_costs (
  product_id bigint primary key references public.products(id) on delete cascade,
  unit_cost numeric(12, 2) not null check (unit_cost >= 0 and unit_cost < 'Infinity'::numeric),
  updated_at timestamptz not null default now(),
  verified_by uuid default auth.uid()
);

create table public.order_item_cost_snapshots (
  order_item_id bigint primary key references public.order_items(id) on delete restrict,
  order_id bigint not null references public.orders(id) on delete restrict,
  unit_cost numeric(12, 2) not null check (unit_cost >= 0 and unit_cost < 'Infinity'::numeric)
);

create index order_item_cost_snapshots_order_idx on public.order_item_cost_snapshots(order_id);

create table public.operating_expenses (
  id bigint generated always as identity primary key,
  category text not null check (char_length(btrim(category)) between 1 and 80),
  description text not null check (char_length(btrim(description)) between 1 and 300),
  amount numeric(12, 2) not null check (amount > 0 and amount < 'Infinity'::numeric),
  expense_date date not null check (expense_date <= (now() at time zone 'Asia/Manila')::date),
  recorded_at timestamptz not null default now(),
  recorded_by uuid default auth.uid()
);

create index operating_expenses_date_idx on public.operating_expenses(expense_date,id);

alter table public.verified_product_costs enable row level security;
alter table public.order_item_cost_snapshots enable row level security;
alter table public.operating_expenses enable row level security;

revoke all on public.verified_product_costs, public.order_item_cost_snapshots,
  public.operating_expenses from public, anon, authenticated;
grant select on public.verified_product_costs, public.order_item_cost_snapshots,
  public.operating_expenses to authenticated;
grant insert (product_id,unit_cost), update (unit_cost) on public.verified_product_costs to authenticated;
grant insert (category,description,amount,expense_date) on public.operating_expenses to authenticated;

create policy verified_product_costs_read on public.verified_product_costs
  for select to authenticated using ((select private.is_admin()));
create policy verified_product_costs_add on public.verified_product_costs
  for insert to authenticated with check ((select private.is_admin()));
create policy verified_product_costs_update on public.verified_product_costs
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy order_item_cost_snapshots_read on public.order_item_cost_snapshots
  for select to authenticated using ((select private.is_admin()));
create policy operating_expenses_read on public.operating_expenses
  for select to authenticated using ((select private.is_admin()));
create policy operating_expenses_add on public.operating_expenses
  for insert to authenticated with check ((select private.is_admin()));

create function private.stamp_verified_product_cost()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.verified_by := auth.uid();
  return new;
end;
$$;

create trigger stamp_verified_product_cost
before update on public.verified_product_costs
for each row execute function private.stamp_verified_product_cost();

create function private.capture_order_item_cost()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.order_item_cost_snapshots(order_item_id,order_id,unit_cost)
  select new.id,new.order_id,c.unit_cost
  from public.verified_product_costs c
  where c.product_id = new.product_id;
  return new;
end;
$$;

revoke all on function private.capture_order_item_cost() from public, anon, authenticated;

create trigger capture_order_item_cost
after insert on public.order_items
for each row execute function private.capture_order_item_cost();

commit;
