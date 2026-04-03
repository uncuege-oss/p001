-- ============================================================
-- Migration: 00002_dictionaries
-- Sözlük (lookup) tabloları — tüm modüllerde kullanılacak
-- referans veriler için tek merkezi yapı.
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. dictionary_categories — sözlük kategorileri
-- ────────────────────────────────────────────────────────────
create table if not exists public.dictionary_categories (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,          -- 'facility_type', 'failure_type' vb.
  name        text not null,                 -- 'Tesis Türü', 'Arıza Türü' vb.
  description text,
  is_system   boolean not null default false, -- true ise admin silemez/kod değiştiremez
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index idx_dict_cat_code on public.dictionary_categories (code);

-- ────────────────────────────────────────────────────────────
-- 2. dictionary_items — sözlük kalemleri
-- ────────────────────────────────────────────────────────────
create table if not exists public.dictionary_items (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.dictionary_categories(id) on delete cascade,
  label       text not null,                 -- görünen ad
  value       text,                          -- opsiyonel makine-okunur değer
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  metadata    jsonb default '{}'::jsonb,     -- ek alanlar (renk, ikon vb.)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (category_id, label)
);

create index idx_dict_item_category on public.dictionary_items (category_id);
create index idx_dict_item_active   on public.dictionary_items (is_active) where is_active = true;

-- ────────────────────────────────────────────────────────────
-- 3. Triggers — updated_at otomatik güncelleme
-- ────────────────────────────────────────────────────────────
-- set_updated_at() fonksiyonu 00001'de zaten tanımlı

create trigger trg_dict_categories_updated
  before update on public.dictionary_categories
  for each row execute function set_updated_at();

create trigger trg_dict_items_updated
  before update on public.dictionary_items
  for each row execute function set_updated_at();

-- ────────────────────────────────────────────────────────────
-- 4. RLS — Row Level Security
-- ────────────────────────────────────────────────────────────
alter table public.dictionary_categories enable row level security;
alter table public.dictionary_items      enable row level security;

-- Okuma: herkes (oturum açmış) okuyabilir
create policy "dict_categories_select"
  on public.dictionary_categories for select
  to authenticated
  using (true);

create policy "dict_items_select"
  on public.dictionary_items for select
  to authenticated
  using (true);

-- Yazma: sadece admin
create policy "dict_categories_insert"
  on public.dictionary_categories for insert
  to authenticated
  with check (is_admin());

create policy "dict_categories_update"
  on public.dictionary_categories for update
  to authenticated
  using (is_admin())
  with check (is_admin());

create policy "dict_categories_delete"
  on public.dictionary_categories for delete
  to authenticated
  using (is_admin());

create policy "dict_items_insert"
  on public.dictionary_items for insert
  to authenticated
  with check (is_admin());

create policy "dict_items_update"
  on public.dictionary_items for update
  to authenticated
  using (is_admin())
  with check (is_admin());

create policy "dict_items_delete"
  on public.dictionary_items for delete
  to authenticated
  using (is_admin());

-- ────────────────────────────────────────────────────────────
-- 5. Seed — varsayılan sistem sözlükleri
-- ────────────────────────────────────────────────────────────
insert into public.dictionary_categories (code, name, description, is_system) values
  ('facility_type',    'Tesis Türü',           'Tesis/bina türleri',                           true),
  ('system_type',      'Teknik Sistem Türü',   'Tesislerdeki teknik sistem kategorileri',       true),
  ('failure_type',     'Arıza Türü',           'Arıza/bakım talep türleri',                    true),
  ('priority',         'Öncelik',              'İş emri öncelik seviyeleri',                    true),
  ('maintenance_type', 'Bakım Türü',           'Periyodik bakım türleri',                      true),
  ('unit',             'Birim',                'Stok/malzeme ölçü birimleri',                   true),
  ('material_category','Malzeme Kategorisi',   'Stok/malzeme ana kategorileri',                 true),
  ('work_order_status','İş Emri Durumu',       'İş emri yaşam döngüsü durumları',              true)
on conflict (code) do nothing;

-- Tesis Türü
insert into public.dictionary_items (category_id, label, value, sort_order)
select c.id, v.label, v.value, v.sort_order
from public.dictionary_categories c,
  (values
    ('Spor Salonu',       'spor_salonu',        1),
    ('Yüzme Havuzu',      'yuzme_havuzu',       2),
    ('Kültür Merkezi',    'kultur_merkezi',     3),
    ('Park / Yeşil Alan', 'park',               4),
    ('İdari Bina',        'idari_bina',         5),
    ('Sosyal Tesis',      'sosyal_tesis',       6)
  ) as v(label, value, sort_order)
where c.code = 'facility_type'
on conflict (category_id, label) do nothing;

-- Teknik Sistem Türü
insert into public.dictionary_items (category_id, label, value, sort_order)
select c.id, v.label, v.value, v.sort_order
from public.dictionary_categories c,
  (values
    ('Elektrik',           'elektrik',           1),
    ('Mekanik / Tesisat',  'mekanik',            2),
    ('HVAC (Isıtma/Soğutma)', 'hvac',           3),
    ('Asansör',            'asansor',            4),
    ('Yangın Algılama',    'yangin',             5),
    ('Jeneratör',          'jenerator',          6),
    ('Su Arıtma',          'su_aritma',          7),
    ('Güvenlik / CCTV',    'guvenlik',           8),
    ('Aydınlatma',         'aydinlatma',         9),
    ('Havuz Sistemleri',   'havuz',             10)
  ) as v(label, value, sort_order)
where c.code = 'system_type'
on conflict (category_id, label) do nothing;

-- Arıza Türü
insert into public.dictionary_items (category_id, label, value, sort_order)
select c.id, v.label, v.value, v.sort_order
from public.dictionary_categories c,
  (values
    ('Elektrik Arızası',   'elektrik_ariza',     1),
    ('Mekanik Arıza',      'mekanik_ariza',      2),
    ('Su Kaçağı',          'su_kacagi',          3),
    ('Isıtma/Soğutma',     'isitma_sogutma',     4),
    ('Yapısal Hasar',      'yapisal_hasar',      5),
    ('Diğer',              'diger',              99)
  ) as v(label, value, sort_order)
where c.code = 'failure_type'
on conflict (category_id, label) do nothing;

-- Öncelik
insert into public.dictionary_items (category_id, label, value, sort_order, metadata)
select c.id, v.label, v.value, v.sort_order, v.metadata::jsonb
from public.dictionary_categories c,
  (values
    ('Acil',     'critical', 1, '{"color": "#DC2626"}'),
    ('Yüksek',   'high',     2, '{"color": "#F97316"}'),
    ('Normal',   'medium',   3, '{"color": "#3B82F6"}'),
    ('Düşük',    'low',      4, '{"color": "#6B7280"}')
  ) as v(label, value, sort_order, metadata)
where c.code = 'priority'
on conflict (category_id, label) do nothing;

-- Bakım Türü
insert into public.dictionary_items (category_id, label, value, sort_order)
select c.id, v.label, v.value, v.sort_order
from public.dictionary_categories c,
  (values
    ('Periyodik Bakım',    'periyodik',    1),
    ('Koruyucu Bakım',     'koruyucu',     2),
    ('Arızi Bakım',        'arizi',        3),
    ('Revizyon',           'revizyon',     4)
  ) as v(label, value, sort_order)
where c.code = 'maintenance_type'
on conflict (category_id, label) do nothing;

-- Birim
insert into public.dictionary_items (category_id, label, value, sort_order)
select c.id, v.label, v.value, v.sort_order
from public.dictionary_categories c,
  (values
    ('Adet',    'adet',    1),
    ('Metre',   'metre',   2),
    ('Kg',      'kg',      3),
    ('Litre',   'litre',   4),
    ('Kutu',    'kutu',    5),
    ('Paket',   'paket',   6),
    ('Takım',   'takim',   7)
  ) as v(label, value, sort_order)
where c.code = 'unit'
on conflict (category_id, label) do nothing;

-- Malzeme Kategorisi
insert into public.dictionary_items (category_id, label, value, sort_order)
select c.id, v.label, v.value, v.sort_order
from public.dictionary_categories c,
  (values
    ('Elektrik Malzemesi',  'elektrik_malz',  1),
    ('Tesisat Malzemesi',   'tesisat_malz',   2),
    ('Boya / Kimyasal',     'boya_kimyasal',  3),
    ('Hırdavat',            'hirdavat',       4),
    ('Yedek Parça',         'yedek_parca',    5),
    ('Temizlik Malzemesi',  'temizlik',       6),
    ('Diğer',               'diger',          99)
  ) as v(label, value, sort_order)
where c.code = 'material_category'
on conflict (category_id, label) do nothing;

-- İş Emri Durumu
insert into public.dictionary_items (category_id, label, value, sort_order, metadata)
select c.id, v.label, v.value, v.sort_order, v.metadata::jsonb
from public.dictionary_categories c,
  (values
    ('Açık',           'open',         1, '{"color": "#3B82F6"}'),
    ('Atandı',         'assigned',     2, '{"color": "#8B5CF6"}'),
    ('Devam Ediyor',   'in_progress',  3, '{"color": "#F59E0B"}'),
    ('Beklemede',      'on_hold',      4, '{"color": "#6B7280"}'),
    ('Tamamlandı',     'completed',    5, '{"color": "#10B981"}'),
    ('İptal Edildi',   'cancelled',    6, '{"color": "#EF4444"}')
  ) as v(label, value, sort_order, metadata)
where c.code = 'work_order_status'
on conflict (category_id, label) do nothing;
