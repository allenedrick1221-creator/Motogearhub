-- Roll the web app back first. Preserve captured costs and recorded expenses.
-- Disables capture of new snapshots. Re-enable the trigger if resuming V30.
begin;
alter table public.order_items disable trigger capture_order_item_cost;
commit;
