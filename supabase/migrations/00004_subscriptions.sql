-- ============================================================
-- Migration: 00004_subscriptions
-- Abonelik tablosu — tesislerin elektrik/su/doğalgaz abonelikleri
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. Sözlük: abonelik türü
-- ────────────────────────────────────────────────────────────
insert into public.dictionary_categories (code, name, description, is_system) values
  ('subscription_type', 'Abonelik Türü', 'Tesis abonelik türleri (elektrik, su vb.)', true)
on conflict (code) do nothing;

insert into public.dictionary_items (category_id, label, value, sort_order)
select c.id, v.label, v.value, v.sort_order
from public.dictionary_categories c,
  (values
    ('Elektrik',    'elektrik',    1),
    ('Su',          'su',          2),
    ('Doğalgaz',    'dogalgaz',    3),
    ('İnternet',    'internet',    4),
    ('Telefon',     'telefon',     5)
  ) as v(label, value, sort_order)
where c.code = 'subscription_type'
on conflict (category_id, label) do nothing;

-- ────────────────────────────────────────────────────────────
-- 2. subscriptions tablosu
-- ────────────────────────────────────────────────────────────
create table if not exists public.subscriptions (
  id                    uuid primary key default gen_random_uuid(),
  facility_id           uuid not null references public.facilities(id) on delete cascade,
  subscription_type_id  uuid not null references public.dictionary_items(id),
  subscriber_no         text not null,             -- abone numarası
  meter_no              text,                      -- sayaç numarası
  provider              text,                      -- tedarikçi / dağıtım şirketi
  contract_start_date   date,                      -- sözleşme başlangıç
  contract_end_date     date,                      -- sözleşme bitiş
  is_active             boolean not null default true,
  notes                 text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

comment on table public.subscriptions is 'Tesis abonelikleri — elektrik, su, doğalgaz vb.';

-- ────────────────────────────────────────────────────────────
-- 3. İndeksler
-- ────────────────────────────────────────────────────────────
create index idx_subscriptions_facility on public.subscriptions (facility_id);
create index idx_subscriptions_type     on public.subscriptions (subscription_type_id);
create index idx_subscriptions_active   on public.subscriptions (id) where is_active = true;
create unique index idx_subscriptions_subscriber_no
  on public.subscriptions (subscriber_no) where is_active = true;

-- ────────────────────────────────────────────────────────────
-- 4. Trigger — updated_at
-- ────────────────────────────────────────────────────────────
create trigger trg_subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function set_updated_at();

-- ────────────────────────────────────────────────────────────
-- 5. RLS
-- ────────────────────────────────────────────────────────────
alter table public.subscriptions enable row level security;

-- SELECT: admin hepsini, diğerleri atandıkları tesislerin aboneliklerini görür
create policy "subscriptions_select"
  on public.subscriptions for select
  to authenticated
  using (
    is_admin()
    or facility_id in (
      select facility_id from public.user_facilities where user_id = auth.uid()
    )
  );

-- INSERT: sadece admin
create policy "subscriptions_insert"
  on public.subscriptions for insert
  to authenticated
  with check (is_admin());

-- UPDATE: sadece admin
create policy "subscriptions_update"
  on public.subscriptions for update
  to authenticated
  using (is_admin())
  with check (is_admin());

-- DELETE: sadece admin
create policy "subscriptions_delete"
  on public.subscriptions for delete
  to authenticated
  using (is_admin());
