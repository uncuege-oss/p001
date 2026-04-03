-- ============================================================
-- Migration: 00005_technical_systems
-- Teknik sistem kartları — tesislerdeki teknik altyapı envanter
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. technical_systems tablosu
-- ────────────────────────────────────────────────────────────
create table if not exists public.technical_systems (
  id                  uuid primary key default gen_random_uuid(),
  facility_id         uuid not null references public.facilities(id) on delete cascade,
  system_type_id      uuid not null references public.dictionary_items(id),
  name                text not null check (char_length(name) >= 2),  -- sistem adı
  code                text unique,                  -- sistem kodu: SIS-001 vb.
  brand               text,                         -- marka
  model               text,                         -- model
  serial_no           text,                         -- seri numarası
  capacity            text,                         -- kapasite (500 kW, 2 ton vb.)
  location_detail     text,                         -- tesis içi konum (bodrum, çatı vb.)
  installation_date   date,                         -- kurulum tarihi
  warranty_start_date date,                         -- garanti başlangıç
  warranty_end_date   date,                         -- garanti bitiş
  supplier            text,                         -- tedarikçi / kurulumcu firma
  is_active           boolean not null default true,
  notes               text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

comment on table public.technical_systems is 'Teknik sistem kartları — tesislerdeki mekanik, elektrik vb. altyapı envanter';

-- ────────────────────────────────────────────────────────────
-- 2. İndeksler
-- ────────────────────────────────────────────────────────────
create index idx_techsys_facility on public.technical_systems (facility_id);
create index idx_techsys_type     on public.technical_systems (system_type_id);
create index idx_techsys_active   on public.technical_systems (id) where is_active = true;

-- ────────────────────────────────────────────────────────────
-- 3. Trigger — updated_at
-- ────────────────────────────────────────────────────────────
create trigger trg_technical_systems_updated_at
  before update on public.technical_systems
  for each row execute function set_updated_at();

-- ────────────────────────────────────────────────────────────
-- 4. RLS
-- ────────────────────────────────────────────────────────────
alter table public.technical_systems enable row level security;

-- SELECT: admin hepsini, diğerleri atandıkları tesislerin sistemlerini görür
create policy "techsys_select"
  on public.technical_systems for select
  to authenticated
  using (
    is_admin()
    or facility_id in (
      select facility_id from public.user_facilities where user_id = auth.uid()
    )
  );

-- INSERT: sadece admin
create policy "techsys_insert"
  on public.technical_systems for insert
  to authenticated
  with check (is_admin());

-- UPDATE: sadece admin
create policy "techsys_update"
  on public.technical_systems for update
  to authenticated
  using (is_admin())
  with check (is_admin());

-- DELETE: sadece admin
create policy "techsys_delete"
  on public.technical_systems for delete
  to authenticated
  using (is_admin());
