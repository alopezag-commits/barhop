-- Run this in the Supabase SQL Editor to create the checkins table

create table checkins (
  id bigint generated always as identity primary key,
  created_at timestamptz default now(),
  bar_id text not null,
  bar_name text not null,
  city text,
  visitor_name text not null,
  rating int not null,
  comment text
);

-- Let the app read and add check-ins
alter table checkins enable row level security;

create policy "Allow reads" on checkins for select using (true);
create policy "Allow inserts" on checkins for insert with check (true);
