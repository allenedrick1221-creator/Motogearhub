-- Roll back the application first. Keep every purchase, supplier and stock movement.
begin;
revoke execute on function public.receive_purchase_order(bigint) from authenticated;
revoke insert, update on public.suppliers from authenticated;
revoke insert (name,contact,phone,email), update (name,contact,phone,email) on public.suppliers from authenticated;
revoke insert (supplier_id,product_id,variant_id,quantity) on public.purchase_orders from authenticated;
commit;
