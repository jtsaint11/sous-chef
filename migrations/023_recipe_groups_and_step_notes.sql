-- Additive recipe import fields: ingredient groups plus step titles and notes.
-- Existing recipes keep empty defaults and continue to render as ungrouped lists.

alter table ingredients add column if not exists group_name text not null default '';
alter table steps add column if not exists title text not null default '';
alter table steps add column if not exists note text not null default '';
