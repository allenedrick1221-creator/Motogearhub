-- Rollback MotoGearHub V30 financial cost & expense management
-- Note: Preserves existing orders and order_items. Only removes V30 objects.

drop policy if exists operating_expenses_admin_all on public.operating_expenses;
drop table if exists public.operating_expenses;

drop policy if exists product_costs_admin_all on public.product_costs;
drop table if exists public.product_costs;

alter table public.order_items drop column if exists cost_price_at_sale;
