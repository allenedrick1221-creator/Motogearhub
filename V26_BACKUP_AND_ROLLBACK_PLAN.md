# MotoGearHub V26 — Payment Verification Backup & Rollback Plan

## 1. Pre-Flight Read-Only Checks (Before Any Production Changes)
Run these read-only queries in the Supabase SQL Editor before backing up:
```sql
select payment_method, payment_status, status, count(*)
from public.orders
group by 1, 2, 3
order by 4 desc;

select count(*) as unverified_prepaid_progressed
from public.orders
where coalesce(payment_method, '') !~* '^Cash on Delivery'
  and status in ('Processing', 'Shipped', 'Delivered')
  and payment_status <> 'Paid';

select distinct payment_status
from public.orders
where payment_status not in ('Unpaid', 'Pending', 'Paid', 'Rejected', 'Refund Pending', 'Refunded', 'Cancelled');
```
Confirm zero unexpected `payment_status` values before proceeding.

## 2. Pre-Migration Private Backup
Execute [supabase_backup_v26_pre_migration.sql](supabase_backup_v26_pre_migration.sql) in the Supabase SQL Editor. It creates `private_backups.*_pre_v26` snapshot tables (with `public`, `anon`, and `authenticated` privileges revoked) for:
- `orders`, `order_items`, `stock_movements`, `products`, `product_variants`
- `function_defs_pre_v26`
- `storage_policies_pre_v26`

Confirm every backup table row count matches the live source tables before proceeding.

## 3. Applying V26 Migration
Execute [supabase_migration_v26_payment_verification.sql](supabase_migration_v26_payment_verification.sql) in the Supabase SQL Editor, then run these post-migration verification queries:
```sql
-- Verify V26 functions exist with expected signatures
select p.oid::regprocedure::text
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('place_order_secure', 'staff_review_payment', 'resubmit_payment_proof', 'protect_order_financials');

-- Verify payment-proofs bucket & storage policies (select, insert, delete only — no update policy)
select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'payment-proofs';
select policyname, cmd from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'payment_proofs_%';

-- Verify public.orders is in supabase_realtime publication
select schemaname, tablename from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'orders';
```

## 4. Rollback Procedure
Because the V26 client calls the 11-argument `place_order_secure`, `staff_review_payment`, and `resubmit_payment_proof` RPCs, **both the database and the Vercel frontend must be rolled back together**:
1. Execute [supabase_rollback_v26_payment_verification.sql](supabase_rollback_v26_payment_verification.sql) in the Supabase SQL Editor. This drops V26 storage policies/RPCs and restores V23 `place_order_secure` (9-arg) and V21 `protect_order_financials()`, while preserving audit history and columns non-destructively.
2. Promote the previous pre-V26 deployment in Vercel (or revert the V26 commit on GitHub and redeploy).
3. If order payment fields ever need to be restored to their pre-V26 snapshot:
```sql
begin;
select set_config('mgh.payment_rpc', 'on', true);
update public.orders o
set payment_status = b.payment_status,
    payment_verified_at = b.payment_verified_at,
    status = b.status,
    notes = b.notes
from private_backups.orders_pre_v26 b
where b.id = o.id;
commit;
```
