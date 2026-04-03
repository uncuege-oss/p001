-- ============================================================
-- Migration: 00003_facilities
-- Tesis (facility) tablosu — konum, tür, iletişim bilgileri
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. facilities tablosu
-- ────────────────────────────────────────────────────────────
create table if not exists public.facilities (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (char_length(name) >= 2),
  code             text unique,                    -- tesis kodu: T-001 vb.
  facility_type_id uuid not null
                   references public.dictionary_items(id),
  address          text,
  neighborhood     text,                           -- mahalle
  district         text not null default 'Şehitkamil',
  city             text not null default 'Gaziantep',
  latitude         numeric(10, 7),
  longitude        numeric(10, 7),
  phone            text,
  email            text,
  capacity         integer,                        -- kişi kapasitesi
  area_sqm         numeric(10, 2),                 -- alan (m²)
  year_built       smallint,                       -- yapım yılı
  is_active        boolean not null default true,
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on table public.facilities is 'Kurum tesisleri — konum ve tür bilgileri';

-- ────────────────────────────────────────────────────────────
-- 2. İndeksler
-- ────────────────────────────────────────────────────────────
create index idx_facilities_type     on public.facilities (facility_type_id);
create index idx_facilities_active   on public.facilities (id) where is_active = true;
create index idx_facilities_district on public.facilities (district);
create index idx_facilities_coords   on public.facilities (latitude, longitude)
  where latitude is not null and longitude is not null;

-- ────────────────────────────────────────────────────────────
-- 3. user_facilities FK — 00001'de ertelenen FK burada eklenir
-- ────────────────────────────────────────────────────────────
alter table public.user_facilities
  add constraint user_facilities_facility_id_fkey
  foreign key (facility_id) references public.facilities(id) on delete cascade;

-- ────────────────────────────────────────────────────────────
-- 4. Trigger — updated_at
-- ────────────────────────────────────────────────────────────
create trigger trg_facilities_updated_at
  before update on public.facilities
  for each row execute function set_updated_at();

-- ────────────────────────────────────────────────────────────
-- 5. RLS
-- ────────────────────────────────────────────────────────────
alter table public.facilities enable row level security;

-- SELECT: admin hepsini görür, diğerleri sadece atandıkları tesisleri
create policy "facilities_select"
  on public.facilities for select
  to authenticated
  using (
    is_admin()
    or id in (select facility_id from public.user_facilities where user_id = auth.uid())
  );

-- INSERT: sadece admin
create policy "facilities_insert"
  on public.facilities for insert
  to authenticated
  with check (is_admin());

-- UPDATE: sadece admin
create policy "facilities_update"
  on public.facilities for update
  to authenticated
  using (is_admin())
  with check (is_admin());

-- DELETE: sadece admin
create policy "facilities_delete"
  on public.facilities for delete
  to authenticated
  using (is_admin());
