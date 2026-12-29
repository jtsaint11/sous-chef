alter table step_clips add column if not exists focal_x real not null default 50;
alter table step_clips add column if not exists focal_y real not null default 50;
