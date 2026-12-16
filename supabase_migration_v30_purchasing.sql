begin;

create table public.suppliers (
  id bigint generated always as identity primary key,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  contact text not null default '',
  phone text not null default '',
  email text not null default '',
  created_at timestamptz not null default now()
);
create unique index suppliers_unique_name on public.suppliers(lower(btrim(name)));

create table public.purchase_orders (
  id bigint generated always as identity primary key,
  supplier_id bigint not null references public.suppliers(id) on delete restrict,
  product_id bigint not null references public.products(id) on delete restrict,
  variant_id bigint references public.product_variants(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now(),
  received_at timestamptz,
  received_by uuid
);

alter table public.suppliers enable row level security;
alter table public.purchase_orders enable row level security;
revoke all on public.suppliers, public.purchase_orders from public, anon, authenticated;
grant select on public.suppliers, public.purchase_orders to authenticated;
grant insert (name,contact,phone,email), update (name,contact,phone,email)
  on public.suppliers to authenticated;
grant insert (supplier_id,product_id,variant_id,quantity) on public.purchase_orders to authenticated;

create policy suppliers_admin_read on public.suppliers for select to authenticated using ((select private.is_admin()));
create policy suppliers_admin_create on public.suppliers for insert to authenticated with check ((select private.is_admin()));
create policy suppliers_admin_update on public.suppliers for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy purchase_orders_admin_read on public.purchase_orders for select to authenticated using ((select private.is_admin()));
create policy purchase_orders_admin_create on public.purchase_orders for insert to authenticated with check (
  (select private.is_admin()) and
  (
    (variant_id is null and exists (
      select 1 from public.products p where p.id=product_id and coalesce(cardinality(p.colors),0)=0
    ) and not exists (
      select 1 from public.product_variants v where v.product_id=purchase_orders.product_id
    ))
    or exists (
      select 1 from public.product_variants v where v.id=variant_id and
      v.product_id=purchase_orders.product_id and v.is_active
    )
  )
);

create function public.receive_purchase_order(p_order_id bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  purchase public.purchase_orders;
begin
  if not coalesce(private.is_admin(),false) then raise exception 'Administrator access required'; end if;
  select * into strict purchase from public.purchase_orders where id=p_order_id for update;
  if purchase.received_at is not null then return false; end if;
  perform public.record_stock_movement(purchase.product_id,'Stock In',purchase.quantity,'PO-'||purchase.id,purchase.variant_id);
  update public.purchase_orders set received_at=now(),received_by=auth.uid() where id=purchase.id;
  return true;
end;
$$;

revoke all on function public.receive_purchase_order(bigint) from public, anon, authenticated;
grant execute on function public.receive_purchase_order(bigint) to authenticated;

commit;
