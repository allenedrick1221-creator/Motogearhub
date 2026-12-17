set local lock_timeout='4s';
alter table public.order_item_cost_snapshots
 add column cost_source text not null default 'at_sale' check (cost_source in ('at_sale','estimated_base_cost')),
 add column source_cost_updated_at timestamptz,
 add column estimated_at timestamptz;
insert into public.order_item_cost_snapshots(order_item_id,order_id,unit_cost,cost_source,source_cost_updated_at,estimated_at)
select i.id,i.order_id,v.unit_cost,'estimated_base_cost',v.updated_at,now()
from public.order_items i join public.verified_product_costs v on v.product_id=i.product_id
join public.orders o on o.id=i.order_id
where i.cost_price_at_sale is null and i.variant_id is null and o.created_at < '2026-12-17 03:28:29+00'
on conflict(order_item_id) do nothing;
notify pgrst,'reload schema';