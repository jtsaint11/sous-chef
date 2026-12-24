do $$
declare
  cname text;
begin
  select conname into cname
  from pg_constraint
  where conrelid = 'notifications'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%kind%';
  if cname is not null then
    execute format('alter table notifications drop constraint %I', cname);
  end if;
end $$;

alter table notifications
  add constraint notifications_kind_check
  check (kind in ('follow', 'like', 'comment', 'cooked', 'remix', 'share', 'message'));
