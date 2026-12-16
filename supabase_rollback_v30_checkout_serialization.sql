begin;
drop function public.place_order_secure(text,text,text,text,text,text,text,jsonb,text,text,text);
alter function private.place_order_secure(text,text,text,text,text,text,text,jsonb,text,text,text)
  set schema public;
grant execute on function public.place_order_secure(text,text,text,text,text,text,text,jsonb,text,text,text)
  to authenticated;
commit;
