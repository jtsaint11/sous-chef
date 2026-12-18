alter table recipes add column if not exists difficulty text check (difficulty is null or difficulty in ('easy', 'medium', 'chef'));
