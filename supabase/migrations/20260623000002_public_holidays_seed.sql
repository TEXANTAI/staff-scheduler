-- ============================================================
-- Malaysian Public Holidays 2025 Seed
-- Run AFTER inserting your first company row.
-- Replace 'YOUR_COMPANY_UUID' with the actual company id.
-- ============================================================

-- Example: first create a company and capture its id, then run:
--   insert into public.companies (name) values ('My Restaurant') returning id;
-- Paste that UUID below.

do $$
declare
  cid uuid;
begin
  -- Get the first company (adjust if you have multiple)
  select id into cid from public.companies order by created_at limit 1;

  if cid is null then
    raise exception 'No company found. Insert a company row first.';
  end if;

  insert into public.public_holidays (company_id, holiday_date, name_en, name_zh, is_paid) values
    (cid, '2025-01-01', 'New Year''s Day',                    '新年',         true),
    (cid, '2025-01-29', 'Chinese New Year (Day 1)',            '农历新年(第一天)', true),
    (cid, '2025-01-30', 'Chinese New Year (Day 2)',            '农历新年(第二天)', true),
    (cid, '2025-03-31', 'Hari Raya Aidilfitri (Day 1)',        null,           true),
    (cid, '2025-04-01', 'Hari Raya Aidilfitri (Day 2)',        null,           true),
    (cid, '2025-05-01', 'Labour Day',                          '劳动节',        true),
    (cid, '2025-05-12', 'Wesak Day',                           '卫塞节',        true),
    (cid, '2025-06-02', 'Yang di-Pertuan Agong''s Birthday',   null,           true),
    (cid, '2025-06-07', 'Hari Raya Aidiladha',                 null,           true),
    (cid, '2025-06-27', 'Awal Muharram (Maal Hijrah)',         null,           true),
    (cid, '2025-08-31', 'National Day (Hari Merdeka)',         '国庆日',        true),
    (cid, '2025-09-16', 'Malaysia Day',                        '马来西亚日',    true),
    (cid, '2025-10-02', 'Prophet Muhammad''s Birthday',        null,           true),
    (cid, '2025-10-20', 'Deepavali',                           '屠妖节',        true),
    (cid, '2025-12-25', 'Christmas Day',                       '圣诞节',        true)
  on conflict (company_id, holiday_date, name_en) do nothing;

  raise notice 'Seeded % Malaysian public holidays for company %', 15, cid;
end;
$$;
