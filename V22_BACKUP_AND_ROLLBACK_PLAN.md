# MotoGearHub V22 — Database Backup & Rollback Plan

## 1. Pre-Migration Backup (Before Running V22 on Production)
1. **Snapshot Export**: A read-only pre-V22 JSON snapshot of all 40 `public.products` rows was captured prior to migration design.
2. **Recommended Production Backup**: Before executing `supabase_migration_v22_catalog_overhaul.sql` in the Supabase SQL Editor, export a full backup or table backup:
   ```sql
   create table if not exists public.products_backup_pre_v22 as
   select * from public.products;
   ```
   (Drop `public.products_backup_pre_v22` only after post-deployment verification succeeds.)

## 2. Applying V22 Migration
1. Run `supabase_migration_v22_catalog_overhaul.sql` in the Supabase SQL Editor.
2. Verify row counts, preserved prices/stock, and zero duplicate SKUs:
   ```sql
   select count(*) as total_products,
          count(distinct sku) as unique_skus,
          sum(stock) as total_stock
   from public.products;
   ```

## 3. Rollback Procedure
If any issue is discovered after applying V22:
1. Run `supabase_rollback_v22_catalog_overhaul.sql` in the Supabase SQL Editor (wrapped in a `begin; ... commit;` transaction).
   - Restores exact pre-V22 `name`, `brand`, `material`, `colors`, `color_images`, `compatibility`, and `description` for all 40 products (`id = 1..40`).
   - Drops the added `fit_models` and `catalog_warning` columns.
   - Preserves all `orders`, `order_items`, `product_variants`, `stock_movements`, and `profiles`.
2. Revert `js/script.js` via Git (`git revert <v22-commit>`) and redeploy on Vercel.
