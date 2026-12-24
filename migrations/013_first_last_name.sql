alter table users add column if not exists first_name text not null default '';
alter table users add column if not exists last_name text not null default '';

update users
set
  first_name = split_part(display_name, ' ', 1),
  last_name = case
    when position(' ' in display_name) > 0 then btrim(substr(display_name, position(' ' in display_name) + 1))
    else ''
  end
where first_name = '' and last_name = '';
