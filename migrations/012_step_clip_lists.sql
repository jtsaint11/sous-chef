alter table uploads drop constraint if exists uploads_size_check;
alter table uploads add constraint uploads_size_check check (size > 0 and size <= 250000000);

create table if not exists upload_chunks (
  upload_id text not null references uploads (id) on delete cascade,
  start_offset integer not null,
  bytes bytea not null,
  primary key (upload_id, start_offset)
);

create table if not exists step_clips (
  id text primary key,
  step_id text not null references steps (id) on delete cascade,
  position integer not null,
  video_url text not null
);

create index if not exists step_clips_step_id_idx on step_clips (step_id, position);

insert into step_clips (id, step_id, position, video_url)
select md5(id || ':clip:1'), id, 1, video_url
from steps
where video_url is not null and video_url <> ''
  and not exists (select 1 from step_clips c where c.step_id = steps.id);
