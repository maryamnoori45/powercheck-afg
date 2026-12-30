-- Run in the Supabase SQL Editor for project ckowqnkwnbimceymzvcn.
-- Syncs public.outage_reports to the 10 verified, sourced records in data/areas.json.
-- Removes the old test row and the unverified "Herat: no power for 3 nights" record.

alter table public.outage_reports add column if not exists status text default 'out';
alter table public.outage_reports add column if not exists duration_hours numeric;
alter table public.outage_reports add column if not exists is_ongoing boolean default true;
alter table public.outage_reports add column if not exists reported_date timestamptz default now();
alter table public.outage_reports add column if not exists source_url text;
alter table public.outage_reports add column if not exists last_verified date;

-- Backup/backfill before replacing seeded rows.
update public.outage_reports
   set duration_hours = coalesce(duration_hours, hours),
       is_ongoing = coalesce(is_ongoing, coalesce(is_active, true)),
       reported_date = coalesce(reported_date, created_at),
       status = coalesce(status, case when is_active then 'out' else 'on' end);

delete from public.outage_reports where area = '__test__';
delete from public.outage_reports where area = 'Herat' and reason ilike '%three nights%';
delete from public.outage_reports where source_url is not null;

insert into public.outage_reports
  (area, utility, status, start_time, end_time, duration_hours, is_ongoing, reported_date, reason, source_url, last_verified, hours, is_active)
values
  ('Kabul','power','out',null,null,19,true,'2026-12-30T10:00:00Z','Winter rationing: residents report receiving about 4-5 hours of electricity per day','https://www.tolonews.com/business/2026/12/24/kabul-residents-complain-of-power-outages','2026-12-30',19,true),
  ('Kabul','power','out','21:30','04:00',6.5,true,'2026-12-30T16:00:00Z','Reported daily electricity cycle: 9:30 PM to 4:00 AM','https://8am.media/eng/kabul-in-the-dark-talibans-energy-failures-grind-daily-life-to-a-halt/','2026-12-30',6.5,true),
  ('Kabul','power','out','14:00','18:30',4.5,true,'2026-12-30T14:00:00Z','Reported daily electricity cycle: 2:00 PM to 6:30 PM','https://8am.media/eng/kabul-in-the-dark-talibans-energy-failures-grind-daily-life-to-a-halt/','2026-12-30',4.5,true),
  ('Kabul','power','out',null,null,19,false,'2026-07-19T08:00:00Z','Summer outages: residents report less than 5 hours of supply per day','https://pajhwok.com/2026/07/19/kabul-residents-decry-power-outages-dabs-links-solution-to-project-completion/','2026-12-30',19,false),
  ('Herat','power','out','09:00','20:00',11,true,'2026-12-30T11:00:00Z','Residents report continuous outage from 9 AM to 8 PM; irregular distribution','https://8am.media/eng/herat-power-outages-rising-bills/','2026-12-30',11,true),
  ('Herat','power','out','06:00','18:00',12,true,'2026-12-30T12:00:00Z','Resident reports no electricity from 6 AM to 6 PM; cited repairs/technical problems','https://8am.media/eng/herat-power-outages-rising-bills/','2026-12-30',12,true),
  ('Herat','power','out',null,null,21,true,'2026-12-30T15:00:00Z','Most days only 2-3 hours of electricity, usually without prior notice','https://8am.media/eng/herat-power-outages-rising-bills/','2026-12-30',21,true),
  ('Herat','power','out',null,null,96,false,'2026-12-24T09:00:00Z','4-day continuous outage after transmission poles from Turkmenistan collapsed','https://www.tolonews.com/index.php/node/198365','2026-12-30',96,false),
  ('Herat','power','out',null,null,null,true,'2026-12-30T13:00:00Z','Winter outages: power cut in parts of Herat after rain or snow, sometimes for several days; low-income families and businesses affected','https://8am.media/eng/frequent-power-outages-during-winter-worsen-living-conditions-for-herat-residents/','2026-12-30',null,true),
  ('13 provinces (incl. Kabul and Herat)','power','out',null,null,4,true,'2026-12-30T09:00:00Z','DABS announced temporary power cut in 13 provinces for repairs on imported line from Uzbekistan','https://www.bakhtarnews.af/en/tag/dabs?page=2','2026-12-30',4,true);

grant usage on schema public to anon;
grant select, insert on public.outage_reports to anon;
grant usage, select on all sequences in schema public to anon;
