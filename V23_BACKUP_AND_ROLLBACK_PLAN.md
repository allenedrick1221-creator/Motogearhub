# MotoGearHub V23 — Inventory Backup & Rollback Plan

## 1. Pre-Migration Private Backup (Before Applying V23 to Production)
Before running `supabase_migration_v23_inventory_audit.sql` on production, create private backup tables in `private_backups` (with all access revoked from `public`, `anon`, and `authenticated`):
```sql
create schema if not exists private_backups;
revoke all on schema private_backups from public, anon, authenticated;

create table if not exists private_backups.products_pre_v23 as select * from public.products;
create table if not exists private_backups.product_variants_pre_v23 as select * from public.product_variants;
create table if not exists private_backups.stock_movements_pre_v23 as select * from public.stock_movements;

revoke all on table private_backups.products_pre_v23 from public, anon, authenticated;
revoke all on table private_backups.product_variants_pre_v23 from public, anon, authenticated;
revoke all on table private_backups.stock_movements_pre_v23 from public, anon, authenticated;
```

## 2. Applying V23 Migration
1. Execute `supabase_migration_v23_inventory_audit.sql` in the Supabase SQL Editor.
2. Verify:
   - `trg_restock_on_order_cancel` is active on `public.orders`.
   - `record_stock_movement` has 1 overload (5-arg).
   - `products` count = `40` and all stock values are unchanged.

## 3. Rollback Procedure
1. Execute `supabase_rollback_v23_inventory_audit.sql` in the Supabase SQL Editor to drop `trg_restock_on_order_cancel` / `restock_on_order_cancel()` and restore pre-V23 `decrement_stock_on_order_item()` and `record_stock_movement()`.
2. If any stock values need to be restored to pre-V23 state:
   ```sql
   update public.products p set stock = b.stock from private_backups.products_pre_v23 b where b.id = p.id;
   ```
3. Revert `js/script.js` and `index.html` via Git and redeploy on Vercel.
