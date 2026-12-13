-- MotoGearHub V26 — Pre-Migration Private Backup Script
-- Run this in Supabase SQL Editor BEFORE applying supabase_migration_v26_payment_verification.sql.
-- Creates isolated snapshot tables in private_backups schema with all public/anon/authenticated privileges revoked.

create schema if not exists private_backups;
revoke all on schema private_backups from public, anon, authenticated;

create table private_backups.orders_pre_v26 as
  select * from public.orders;

create table private_backups.order_items_pre_v26 as
  select * from public.order_items;

create table private_backups.stock_movements_pre_v26 as
  select * from public.stock_movements;

create table private_backups.products_pre_v26 as
  select * from public.products;

create table private_backups.product_variants_pre_v26 as
  select * from public.product_variants;

create table private_backups.function_defs_pre_v26 as
  select
    p.oid::regprocedure::text as signature,
    pg_get_functiondef(p.oid) as definition,
    now() as captured_at
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'place_order_secure',
      'protect_order_financials',
      'restock_on_order_cancel',
      'record_stock_movement',
      'track_order_public'
    );

create table private_backups.storage_policies_pre_v26 as
  select * from pg_policies where schemaname = 'storage';

revoke all on all tables in schema private_backups from public, anon, authenticated;

select 'orders_pre_v26' as table_name, count(*) as row_count from private_backups.orders_pre_v26
union all select 'order_items_pre_v26', count(*) from private_backups.order_items_pre_v26
union all select 'stock_movements_pre_v26', count(*) from private_backups.stock_movements_pre_v26
union all select 'products_pre_v26', count(*) from private_backups.products_pre_v26
union all select 'product_variants_pre_v26', count(*) from private_backups.product_variants_pre_v26
union all select 'function_defs_pre_v26', count(*) from private_backups.function_defs_pre_v26
union all select 'storage_policies_pre_v26', count(*) from private_backups.storage_policies_pre_v26;
