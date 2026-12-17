set local lock_timeout='4s';
lock table public.product_costs in share row exclusive mode;
insert into public.verified_product_costs(product_id,unit_cost,verified_by,updated_at)
select c.product_id,c.cost_price,c.updated_by,c.updated_at from public.product_costs c join public.profiles p on p.id=c.updated_by and p.role='admin'
where c.variant_id is null on conflict(product_id) do nothing;

create function private.mgh_sync_base_cost() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' or (tg_op='UPDATE' and (old.product_id<>new.product_id or new.variant_id is not null)) then
   if old.variant_id is null then delete from public.verified_product_costs where product_id=old.product_id; end if;
 end if;
 if tg_op<>'DELETE' and new.variant_id is null then
   insert into public.verified_product_costs(product_id,unit_cost,verified_by,updated_at)
   values(new.product_id,new.cost_price,coalesce(auth.uid(),new.updated_by),now())
   on conflict(product_id) do update set unit_cost=excluded.unit_cost;
 end if;
 return null;
end $$;
revoke all on function private.mgh_sync_base_cost() from public,anon,authenticated;
create trigger sync_base_cost after insert or update or delete on public.product_costs for each row execute function private.mgh_sync_base_cost();

create or replace function private.capture_order_item_cost() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.cost_price_at_sale is not null then
  insert into public.order_item_cost_snapshots(order_item_id,order_id,unit_cost) values(new.id,new.order_id,new.cost_price_at_sale);
 end if;
 return new;
end $$;
insert into public.order_item_cost_snapshots(order_item_id,order_id,unit_cost)
select id,order_id,cost_price_at_sale from public.order_items where cost_price_at_sale is not null on conflict(order_item_id) do nothing;

create function public.mgh_save_pricing(p_product_id bigint,p_sell numeric,p_cost numeric)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select from public.profiles where id=auth.uid() and role='admin') then raise exception 'Admin required' using errcode='42501'; end if;
 if p_sell is null or p_sell<=0 or p_sell>='Infinity'::numeric or p_cost<0 or p_cost>='Infinity'::numeric then raise exception 'Invalid price or cost'; end if;
 update public.products set price=p_sell where id=p_product_id;
 if not found then raise exception 'Product unavailable'; end if;
 if p_cost is not null then
  update public.product_costs set cost_price=p_cost,updated_by=auth.uid(),updated_at=now() where product_id=p_product_id and variant_id is null;
  if not found then
   insert into public.product_costs(product_id,variant_id,cost_price,updated_by) values(p_product_id,null,p_cost,auth.uid());
  end if;
 end if;
end $$;
revoke all on function public.mgh_save_pricing(bigint,numeric,numeric) from public,anon;
grant execute on function public.mgh_save_pricing(bigint,numeric,numeric) to authenticated;
alter publication supabase_realtime add table public.contact_messages,public.cart_items,public.wishlist_items,public.addresses;
notify pgrst,'reload schema';