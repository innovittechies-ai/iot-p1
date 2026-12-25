-- Run once in the Supabase SQL editor.
create table if not exists public.gps_data (
  id          bigint generated always as identity primary key,
  device_id   text not null default 'esp32',
  latitude    double precision not null,
  longitude   double precision not null,
  altitude    double precision,
  speed       double precision,
  heading     double precision,
  satellites  integer,
  hdop        double precision,
  fix         boolean,
  recorded_at timestamptz,            -- time reported by the device (optional)
  extra       jsonb,                  -- any additional fields sent
  created_at  timestamptz not null default now()
);
create index if not exists gps_data_created_at_idx on public.gps_data (created_at desc);
-- Only the server's secret key accesses this table; keep RLS on with no public policies.
alter table public.gps_data enable row level security;
