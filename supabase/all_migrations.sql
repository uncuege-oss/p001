-- ============================================
-- P001 CMMS — Auth & Kullanıcı Profili
-- ============================================

-- 1. Enum: Kullanıcı rolü
CREATE TYPE user_role AS ENUM ('admin', 'supervisor', 'technician', 'viewer');

-- 2. Profil tablosu (auth.users genişletmesi)
CREATE TABLE profiles (
  id         uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name       text NOT NULL CHECK (char_length(name) >= 2),
  phone      text,
  role       user_role NOT NULL DEFAULT 'technician',
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE profiles IS 'auth.users genişletmesi — kullanıcı profil ve rol bilgisi';

-- 3. Kullanıcı-tesis erişim eşlemesi
CREATE TABLE user_facilities (
  user_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  facility_id uuid NOT NULL,  -- FK → facilities(id) 00003_facilities migration'da eklenir
  PRIMARY KEY (user_id, facility_id)
);

COMMENT ON TABLE user_facilities IS 'Kullanıcının erişebileceği tesisler';

-- 4. İndeksler
CREATE INDEX idx_profiles_role ON profiles (role);
CREATE INDEX idx_profiles_active ON profiles (id) WHERE is_active = true;
CREATE INDEX idx_user_facilities_facility ON user_facilities (facility_id);

-- 5. updated_at trigger
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6. Yeni kullanıcı kaydında otomatik profil oluştur
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    'technician'  -- Rol her zaman technician olarak başlar, sadece admin RPC ile değiştirebilir
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================
-- RLS yardımcı fonksiyonu (self-reference döngüsünü kırar)
-- ============================================

-- RLS politikalarından çağrılır, SECURITY DEFINER ile RLS'i bypass eder
CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- ============================================
-- RLS Politikaları
-- ============================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_facilities ENABLE ROW LEVEL SECURITY;

-- profiles: herkes kendi profilini okur, admin herkesi okur
CREATE POLICY "Kendi profilini okur"
  ON profiles FOR SELECT
  USING (id = auth.uid() OR is_admin());

-- profiles: kendi profilini günceller (rol değiştirilemez)
CREATE POLICY "Kendi profilini günceller"
  ON profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    -- Rol değişikliği engellenir: mevcut rol korunmalı
    AND role = (SELECT p.role FROM profiles p WHERE p.id = auth.uid())
  );

-- profiles: admin her profili günceller (rol dahil — sadece RPC üzerinden kullanılmalı)
CREATE POLICY "Admin profil günceller"
  ON profiles FOR UPDATE
  USING (is_admin())
  WITH CHECK (is_admin());

-- user_facilities: kendi erişimlerini okur, admin herkesinkini okur
CREATE POLICY "Kendi tesis erişimini okur"
  ON user_facilities FOR SELECT
  USING (user_id = auth.uid() OR is_admin());

-- user_facilities: sadece admin ekler/siler
CREATE POLICY "Admin tesis erişimi yönetir"
  ON user_facilities FOR ALL
  USING (is_admin());

-- ============================================
-- Yardımcı fonksiyonlar (RPC)
-- ============================================

-- Mevcut kullanıcının rolünü döner
CREATE OR REPLACE FUNCTION get_my_role()
RETURNS user_role
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$;

-- Mevcut kullanıcının erişebildiği tesis ID'lerini döner
CREATE OR REPLACE FUNCTION get_my_facility_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT facility_id FROM user_facilities WHERE user_id = auth.uid();
$$;

-- Admin: kullanıcı rolünü değiştirir
CREATE OR REPLACE FUNCTION update_user_role(
  target_user_id uuid,
  new_role user_role
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  -- Sadece admin çağırabilir
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Yetki hatası: Sadece admin rol değiştirebilir';
  END IF;

  -- Admin kendini düşüremez
  IF target_user_id = auth.uid() AND new_role != 'admin' THEN
    RAISE EXCEPTION 'Admin kendi rolünü düşüremez';
  END IF;

  UPDATE profiles SET role = new_role WHERE id = target_user_id;
END;
$$;

-- Admin: kullanıcıya tesis erişimi ekler
CREATE OR REPLACE FUNCTION assign_facility(
  target_user_id uuid,
  target_facility_id uuid
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Yetki hatası: Sadece admin tesis atayabilir';
  END IF;

  INSERT INTO user_facilities (user_id, facility_id)
  VALUES (target_user_id, target_facility_id)
  ON CONFLICT DO NOTHING;
END;
$$;

-- Admin: kullanıcıdan tesis erişimi kaldırır
CREATE OR REPLACE FUNCTION revoke_facility(
  target_user_id uuid,
  target_facility_id uuid
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Yetki hatası: Sadece admin tesis erişimi kaldırabilir';
  END IF;

  DELETE FROM user_facilities
  WHERE user_id = target_user_id AND facility_id = target_facility_id;
END;
$$;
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
-- ============================================================
-- Migration: 00006_maintenance
-- Bakım kayıtları — teknik sistem bazlı bakım takibi
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. maintenance_records — bakım ana tablosu
-- ────────────────────────────────────────────────────────────
create table if not exists public.maintenance_records (
  id                      uuid primary key default gen_random_uuid(),
  technical_system_id     uuid not null references public.technical_systems(id) on delete cascade,
  maintenance_type_id     uuid not null references public.dictionary_items(id),  -- maintenance_type sözlüğü
  priority_id             uuid not null references public.dictionary_items(id),  -- priority sözlüğü
  status_id               uuid not null references public.dictionary_items(id),  -- work_order_status sözlüğü
  title                   text not null check (char_length(title) >= 3),
  description             text,
  assigned_to             uuid references public.profiles(id),                   -- atanan teknisyen
  scheduled_date          date,                          -- planlanan tarih
  completed_date          timestamptz,                   -- tamamlanma tarihi
  estimated_duration_min  integer,                       -- tahmini süre (dk)
  actual_duration_min     integer,                       -- gerçekleşen süre (dk)
  cost                    numeric(12, 2),                -- maliyet (₺)
  notes                   text,
  created_by              uuid not null references public.profiles(id),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

comment on table public.maintenance_records is 'Bakım kayıtları — teknik sistem bazlı periyodik/koruyucu/arızi bakım takibi';

-- ────────────────────────────────────────────────────────────
-- 2. maintenance_logs — durum/not geçmişi
-- ────────────────────────────────────────────────────────────
create table if not exists public.maintenance_logs (
  id                    uuid primary key default gen_random_uuid(),
  maintenance_record_id uuid not null references public.maintenance_records(id) on delete cascade,
  action                text not null,                   -- 'status_change', 'note', 'assignment' vb.
  old_value             text,                            -- önceki değer (durum değişikliğinde)
  new_value             text,                            -- yeni değer
  comment               text,                            -- açıklama / not
  created_by            uuid not null references public.profiles(id),
  created_at            timestamptz not null default now()
);

comment on table public.maintenance_logs is 'Bakım kaydı geçmişi — durum değişiklikleri ve notlar';

-- ────────────────────────────────────────────────────────────
-- 3. İndeksler
-- ────────────────────────────────────────────────────────────
create index idx_maint_system     on public.maintenance_records (technical_system_id);
create index idx_maint_status     on public.maintenance_records (status_id);
create index idx_maint_assigned   on public.maintenance_records (assigned_to);
create index idx_maint_scheduled  on public.maintenance_records (scheduled_date) where scheduled_date is not null;
create index idx_maint_created_by on public.maintenance_records (created_by);

create index idx_maint_logs_record on public.maintenance_logs (maintenance_record_id);

-- ────────────────────────────────────────────────────────────
-- 4. Trigger — updated_at
-- ────────────────────────────────────────────────────────────
create trigger trg_maintenance_records_updated_at
  before update on public.maintenance_records
  for each row execute function set_updated_at();

-- ────────────────────────────────────────────────────────────
-- 5. Trigger — durum değişikliğinde otomatik log
-- ────────────────────────────────────────────────────────────
create or replace function log_maintenance_status_change()
returns trigger as $$
begin
  if OLD.status_id is distinct from NEW.status_id then
    insert into public.maintenance_logs (
      maintenance_record_id, action, old_value, new_value, created_by
    ) values (
      NEW.id,
      'status_change',
      OLD.status_id::text,
      NEW.status_id::text,
      coalesce(
        current_setting('app.current_user_id', true)::uuid,
        auth.uid()
      )
    );
  end if;
  return NEW;
end;
$$ language plpgsql security definer;

create trigger trg_maintenance_status_log
  after update on public.maintenance_records
  for each row execute function log_maintenance_status_change();

-- ────────────────────────────────────────────────────────────
-- 6. RLS
-- ────────────────────────────────────────────────────────────
alter table public.maintenance_records enable row level security;
alter table public.maintenance_logs     enable row level security;

-- maintenance_records SELECT: admin hepsini, diğerleri kendi tesislerinin bakımlarını
create policy "maint_select"
  on public.maintenance_records for select
  to authenticated
  using (
    is_admin()
    or technical_system_id in (
      select ts.id from public.technical_systems ts
      where ts.facility_id in (
        select facility_id from public.user_facilities where user_id = auth.uid()
      )
    )
  );

-- INSERT: admin, supervisor, technician oluşturabilir
create policy "maint_insert"
  on public.maintenance_records for insert
  to authenticated
  with check (
    (select role from public.profiles where id = auth.uid())
      in ('admin', 'supervisor', 'technician')
  );

-- UPDATE: admin her şeyi, supervisor kendi tesislerini, technician kendine atananları
create policy "maint_update"
  on public.maintenance_records for update
  to authenticated
  using (
    is_admin()
    or (
      (select role from public.profiles where id = auth.uid()) = 'supervisor'
      and technical_system_id in (
        select ts.id from public.technical_systems ts
        where ts.facility_id in (
          select facility_id from public.user_facilities where user_id = auth.uid()
        )
      )
    )
    or (
      assigned_to = auth.uid()
    )
  );

-- DELETE: sadece admin
create policy "maint_delete"
  on public.maintenance_records for delete
  to authenticated
  using (is_admin());

-- maintenance_logs SELECT: bakım kaydını görebilen log'u da görür
create policy "maint_logs_select"
  on public.maintenance_logs for select
  to authenticated
  using (
    is_admin()
    or maintenance_record_id in (
      select mr.id from public.maintenance_records mr
      where mr.technical_system_id in (
        select ts.id from public.technical_systems ts
        where ts.facility_id in (
          select facility_id from public.user_facilities where user_id = auth.uid()
        )
      )
    )
  );

-- INSERT: bakım kaydını güncelleyebilen log ekleyebilir
create policy "maint_logs_insert"
  on public.maintenance_logs for insert
  to authenticated
  with check (
    (select role from public.profiles where id = auth.uid())
      in ('admin', 'supervisor', 'technician')
  );
-- ============================================================
-- Migration: 00007_faults
-- Arıza kayıtları — tesis bazlı arıza bildirimi ve takibi
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. fault_reports — arıza ana tablosu
-- ────────────────────────────────────────────────────────────
create table if not exists public.fault_reports (
  id                    uuid primary key default gen_random_uuid(),
  facility_id           uuid not null references public.facilities(id) on delete cascade,
  fault_type_id         uuid not null references public.dictionary_items(id),  -- failure_type sözlüğü
  priority_id           uuid not null references public.dictionary_items(id),  -- priority sözlüğü
  status_id             uuid not null references public.dictionary_items(id),  -- work_order_status sözlüğü
  title                 text not null check (char_length(title) >= 3),
  description           text,
  location_detail       text,                            -- tesis içi konum (kat, oda vb.)
  reported_by           uuid references public.profiles(id),  -- bildiren kişi
  assigned_to           uuid references public.profiles(id),  -- atanan teknisyen
  reported_date         timestamptz not null default now(),    -- bildirim tarihi
  resolved_date         timestamptz,                     -- çözüm tarihi
  resolution            text,                            -- çözüm açıklaması
  estimated_duration_min integer,                        -- tahmini süre (dk)
  actual_duration_min   integer,                         -- gerçekleşen süre (dk)
  cost                  numeric(12, 2),                  -- maliyet (₺)
  notes                 text,
  created_by            uuid not null references public.profiles(id),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

comment on table public.fault_reports is 'Arıza bildirimleri — tesis bazlı arıza takibi';

-- ────────────────────────────────────────────────────────────
-- 2. fault_logs — durum/not geçmişi
-- ────────────────────────────────────────────────────────────
create table if not exists public.fault_logs (
  id               uuid primary key default gen_random_uuid(),
  fault_report_id  uuid not null references public.fault_reports(id) on delete cascade,
  action           text not null,                   -- 'status_change', 'note', 'assignment' vb.
  old_value        text,
  new_value        text,
  comment          text,
  created_by       uuid not null references public.profiles(id),
  created_at       timestamptz not null default now()
);

comment on table public.fault_logs is 'Arıza kaydı geçmişi — durum değişiklikleri ve notlar';

-- ────────────────────────────────────────────────────────────
-- 3. İndeksler
-- ────────────────────────────────────────────────────────────
create index idx_fault_facility    on public.fault_reports (facility_id);
create index idx_fault_status      on public.fault_reports (status_id);
create index idx_fault_type        on public.fault_reports (fault_type_id);
create index idx_fault_assigned    on public.fault_reports (assigned_to);
create index idx_fault_reported    on public.fault_reports (reported_date);
create index idx_fault_created_by  on public.fault_reports (created_by);

create index idx_fault_logs_report on public.fault_logs (fault_report_id);

-- ────────────────────────────────────────────────────────────
-- 4. Trigger — updated_at
-- ────────────────────────────────────────────────────────────
create trigger trg_fault_reports_updated_at
  before update on public.fault_reports
  for each row execute function set_updated_at();

-- ────────────────────────────────────────────────────────────
-- 5. Trigger — durum değişikliğinde otomatik log
-- ────────────────────────────────────────────────────────────
create or replace function log_fault_status_change()
returns trigger as $$
begin
  if OLD.status_id is distinct from NEW.status_id then
    insert into public.fault_logs (
      fault_report_id, action, old_value, new_value, created_by
    ) values (
      NEW.id,
      'status_change',
      OLD.status_id::text,
      NEW.status_id::text,
      coalesce(
        current_setting('app.current_user_id', true)::uuid,
        auth.uid()
      )
    );
  end if;
  return NEW;
end;
$$ language plpgsql security definer;

create trigger trg_fault_status_log
  after update on public.fault_reports
  for each row execute function log_fault_status_change();

-- ────────────────────────────────────────────────────────────
-- 6. RLS
-- ────────────────────────────────────────────────────────────
alter table public.fault_reports enable row level security;
alter table public.fault_logs    enable row level security;

-- fault_reports SELECT: admin hepsini, diğerleri kendi tesislerinin arızalarını
create policy "fault_select"
  on public.fault_reports for select
  to authenticated
  using (
    is_admin()
    or facility_id in (
      select facility_id from public.user_facilities where user_id = auth.uid()
    )
  );

-- INSERT: admin, supervisor, technician arıza bildirebilir
create policy "fault_insert"
  on public.fault_reports for insert
  to authenticated
  with check (
    (select role from public.profiles where id = auth.uid())
      in ('admin', 'supervisor', 'technician')
  );

-- UPDATE: admin her şeyi, supervisor kendi tesislerini, technician kendine atananları
create policy "fault_update"
  on public.fault_reports for update
  to authenticated
  using (
    is_admin()
    or (
      (select role from public.profiles where id = auth.uid()) = 'supervisor'
      and facility_id in (
        select facility_id from public.user_facilities where user_id = auth.uid()
      )
    )
    or (
      assigned_to = auth.uid()
    )
  );

-- DELETE: sadece admin
create policy "fault_delete"
  on public.fault_reports for delete
  to authenticated
  using (is_admin());

-- fault_logs SELECT: arıza kaydını görebilen log'u da görür
create policy "fault_logs_select"
  on public.fault_logs for select
  to authenticated
  using (
    is_admin()
    or fault_report_id in (
      select fr.id from public.fault_reports fr
      where fr.facility_id in (
        select facility_id from public.user_facilities where user_id = auth.uid()
      )
    )
  );

-- fault_logs INSERT: admin/supervisor/technician
create policy "fault_logs_insert"
  on public.fault_logs for insert
  to authenticated
  with check (
    (select role from public.profiles where id = auth.uid())
      in ('admin', 'supervisor', 'technician')
  );
-- ============================================================
-- Migration: 00008_stock
-- Depo & stok yönetimi — malzeme kartları ve stok hareketleri
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. Enum: stok hareket türü
-- ────────────────────────────────────────────────────────────
create type stock_movement_type as enum ('in', 'out', 'adjustment');

-- ────────────────────────────────────────────────────────────
-- 2. stock_items — malzeme kartları
-- ────────────────────────────────────────────────────────────
create table if not exists public.stock_items (
  id                uuid primary key default gen_random_uuid(),
  name              text not null check (char_length(name) >= 2),
  code              text unique,                    -- malzeme kodu: MLZ-001 vb.
  category_id       uuid not null references public.dictionary_items(id),  -- material_category
  unit_id           uuid not null references public.dictionary_items(id),  -- unit
  min_quantity      numeric(12, 2) not null default 0,  -- minimum stok seviyesi
  current_quantity  numeric(12, 2) not null default 0,  -- güncel miktar (trigger ile güncellenir)
  description       text,
  is_active         boolean not null default true,
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

comment on table public.stock_items is 'Malzeme kartları — merkezi stok tanımları';

-- ────────────────────────────────────────────────────────────
-- 3. stock_movements — stok hareketleri
-- ────────────────────────────────────────────────────────────
create table if not exists public.stock_movements (
  id                      uuid primary key default gen_random_uuid(),
  stock_item_id           uuid not null references public.stock_items(id) on delete cascade,
  movement_type           stock_movement_type not null,    -- in / out / adjustment
  quantity                numeric(12, 2) not null check (quantity > 0),
  facility_id             uuid references public.facilities(id),            -- çıkış yapılan tesis
  maintenance_record_id   uuid references public.maintenance_records(id),   -- bakım için çıkış
  fault_report_id         uuid references public.fault_reports(id),         -- arıza için çıkış
  reference_note          text,                            -- açıklama / fatura no vb.
  created_by              uuid not null references public.profiles(id),
  created_at              timestamptz not null default now()
);

comment on table public.stock_movements is 'Stok hareketleri — giriş, çıkış, sayım farkı';

-- ────────────────────────────────────────────────────────────
-- 4. İndeksler
-- ────────────────────────────────────────────────────────────
create index idx_stock_items_category on public.stock_items (category_id);
create index idx_stock_items_active   on public.stock_items (id) where is_active = true;
create index idx_stock_items_low      on public.stock_items (id) where current_quantity <= min_quantity;

create index idx_stock_mov_item       on public.stock_movements (stock_item_id);
create index idx_stock_mov_type       on public.stock_movements (movement_type);
create index idx_stock_mov_facility   on public.stock_movements (facility_id) where facility_id is not null;
create index idx_stock_mov_maint      on public.stock_movements (maintenance_record_id) where maintenance_record_id is not null;
create index idx_stock_mov_fault      on public.stock_movements (fault_report_id) where fault_report_id is not null;
create index idx_stock_mov_created    on public.stock_movements (created_at);

-- ────────────────────────────────────────────────────────────
-- 5. Trigger — updated_at
-- ────────────────────────────────────────────────────────────
create trigger trg_stock_items_updated_at
  before update on public.stock_items
  for each row execute function set_updated_at();

-- ────────────────────────────────────────────────────────────
-- 6. Trigger — stok miktarını otomatik güncelle
-- ────────────────────────────────────────────────────────────
create or replace function update_stock_quantity()
returns trigger as $$
begin
  if NEW.movement_type = 'in' then
    update public.stock_items
      set current_quantity = current_quantity + NEW.quantity
      where id = NEW.stock_item_id;

  elsif NEW.movement_type = 'out' then
    -- Yetersiz stok kontrolü
    if (select current_quantity from public.stock_items where id = NEW.stock_item_id) < NEW.quantity then
      raise exception 'Yetersiz stok: çıkış miktarı mevcut stoktan fazla';
    end if;
    update public.stock_items
      set current_quantity = current_quantity - NEW.quantity
      where id = NEW.stock_item_id;

  elsif NEW.movement_type = 'adjustment' then
    -- Sayım farkı: quantity, yeni güncel miktarı temsil eder
    update public.stock_items
      set current_quantity = NEW.quantity
      where id = NEW.stock_item_id;
  end if;

  return NEW;
end;
$$ language plpgsql security definer;

create trigger trg_stock_movement_qty
  after insert on public.stock_movements
  for each row execute function update_stock_quantity();

-- ────────────────────────────────────────────────────────────
-- 7. RLS
-- ────────────────────────────────────────────────────────────
alter table public.stock_items     enable row level security;
alter table public.stock_movements enable row level security;

-- stock_items: herkes (authenticated) okuyabilir — stok merkezi yönetim
create policy "stock_items_select"
  on public.stock_items for select
  to authenticated
  using (true);

create policy "stock_items_insert"
  on public.stock_items for insert
  to authenticated
  with check (is_admin());

create policy "stock_items_update"
  on public.stock_items for update
  to authenticated
  using (is_admin())
  with check (is_admin());

create policy "stock_items_delete"
  on public.stock_items for delete
  to authenticated
  using (is_admin());

-- stock_movements: herkes okur, admin/supervisor/technician hareket ekler
create policy "stock_mov_select"
  on public.stock_movements for select
  to authenticated
  using (true);

create policy "stock_mov_insert"
  on public.stock_movements for insert
  to authenticated
  with check (
    (select role from public.profiles where id = auth.uid())
      in ('admin', 'supervisor', 'technician')
  );

-- Hareket silme/güncelleme yok — stok geçmişi immutable
-- Düzeltme gerekiyorsa adjustment hareketi eklenir
-- ============================================================
-- Migration: 00009_reports
-- Raporlama modulu — dashboard, ariza, bakim, stok, maliyet,
-- personel performans ve KPI (MTTR/MTBF) raporlari
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. rpt_dashboard_summary — Genel ozet (dashboard kartlari)
-- ────────────────────────────────────────────────────────────
create or replace function rpt_dashboard_summary()
returns json
language sql stable security invoker as $$
  select json_build_object(
    'facilities', (
      select json_build_object(
        'total',  count(*),
        'active', count(*) filter (where is_active)
      ) from facilities
    ),
    'technical_systems', (
      select json_build_object(
        'total',  count(*),
        'active', count(*) filter (where is_active)
      ) from technical_systems
    ),
    'faults', (
      select json_build_object(
        'total',       count(*),
        'open',        count(*) filter (where di.value in ('open', 'assigned', 'in_progress')),
        'completed',   count(*) filter (where di.value = 'completed'),
        'on_hold',     count(*) filter (where di.value = 'on_hold'),
        'this_month',  count(*) filter (where fr.reported_date >= date_trunc('month', now()))
      )
      from fault_reports fr
      join dictionary_items di on di.id = fr.status_id
    ),
    'maintenance', (
      select json_build_object(
        'total',       count(*),
        'open',        count(*) filter (where di.value in ('open', 'assigned', 'in_progress')),
        'completed',   count(*) filter (where di.value = 'completed'),
        'overdue',     count(*) filter (where mr.scheduled_date < current_date
                                          and di.value not in ('completed', 'cancelled')),
        'this_month',  count(*) filter (where mr.created_at >= date_trunc('month', now()))
      )
      from maintenance_records mr
      join dictionary_items di on di.id = mr.status_id
    ),
    'stock', (
      select json_build_object(
        'total_items',    count(*),
        'active_items',   count(*) filter (where is_active),
        'low_stock_count', count(*) filter (where current_quantity <= min_quantity and is_active)
      ) from stock_items
    )
  );
$$;

comment on function rpt_dashboard_summary() is 'Dashboard ozet kartlari — tesis, ariza, bakim, stok sayilari';

-- ────────────────────────────────────────────────────────────
-- 2. rpt_faults_by_facility — Tesis bazli ariza dagilimi
-- ────────────────────────────────────────────────────────────
create or replace function rpt_faults_by_facility(
  p_date_from timestamptz default null,
  p_date_to   timestamptz default null
)
returns table (
  facility_id   uuid,
  facility_name text,
  facility_code text,
  total         bigint,
  open          bigint,
  completed     bigint,
  cancelled     bigint,
  avg_resolution_hours numeric,
  total_cost    numeric
)
language sql stable security invoker as $$
  select
    f.id,
    f.name,
    f.code,
    count(fr.id),
    count(fr.id) filter (where ds.value in ('open', 'assigned', 'in_progress', 'on_hold')),
    count(fr.id) filter (where ds.value = 'completed'),
    count(fr.id) filter (where ds.value = 'cancelled'),
    round(avg(
      extract(epoch from (fr.resolved_date - fr.reported_date)) / 3600.0
    ) filter (where fr.resolved_date is not null), 1),
    coalesce(sum(fr.cost), 0)
  from facilities f
  left join fault_reports fr on fr.facility_id = f.id
    and (p_date_from is null or fr.reported_date >= p_date_from)
    and (p_date_to   is null or fr.reported_date <= p_date_to)
  left join dictionary_items ds on ds.id = fr.status_id
  where f.is_active
  group by f.id, f.name, f.code
  order by count(fr.id) desc;
$$;

-- ────────────────────────────────────────────────────────────
-- 3. rpt_faults_by_type — Ariza turu dagilimi
-- ────────────────────────────────────────────────────────────
create or replace function rpt_faults_by_type(
  p_date_from timestamptz default null,
  p_date_to   timestamptz default null,
  p_facility_id uuid default null
)
returns table (
  fault_type_id    uuid,
  fault_type_label text,
  total            bigint,
  open             bigint,
  completed        bigint,
  avg_resolution_hours numeric,
  total_cost       numeric
)
language sql stable security invoker as $$
  select
    di.id,
    di.label,
    count(fr.id),
    count(fr.id) filter (where ds.value in ('open', 'assigned', 'in_progress', 'on_hold')),
    count(fr.id) filter (where ds.value = 'completed'),
    round(avg(
      extract(epoch from (fr.resolved_date - fr.reported_date)) / 3600.0
    ) filter (where fr.resolved_date is not null), 1),
    coalesce(sum(fr.cost), 0)
  from dictionary_items di
  join dictionary_categories dc on dc.id = di.category_id and dc.code = 'failure_type'
  left join fault_reports fr on fr.fault_type_id = di.id
    and (p_date_from   is null or fr.reported_date >= p_date_from)
    and (p_date_to     is null or fr.reported_date <= p_date_to)
    and (p_facility_id is null or fr.facility_id = p_facility_id)
  left join dictionary_items ds on ds.id = fr.status_id
  where di.is_active
  group by di.id, di.label, di.sort_order
  order by di.sort_order;
$$;

-- ────────────────────────────────────────────────────────────
-- 4. rpt_faults_by_priority — Oncelik dagilimi
-- ────────────────────────────────────────────────────────────
create or replace function rpt_faults_by_priority(
  p_date_from timestamptz default null,
  p_date_to   timestamptz default null,
  p_facility_id uuid default null
)
returns table (
  priority_id    uuid,
  priority_label text,
  priority_color text,
  total          bigint,
  open           bigint,
  completed      bigint,
  avg_resolution_hours numeric
)
language sql stable security invoker as $$
  select
    di.id,
    di.label,
    di.metadata->>'color',
    count(fr.id),
    count(fr.id) filter (where ds.value in ('open', 'assigned', 'in_progress', 'on_hold')),
    count(fr.id) filter (where ds.value = 'completed'),
    round(avg(
      extract(epoch from (fr.resolved_date - fr.reported_date)) / 3600.0
    ) filter (where fr.resolved_date is not null), 1)
  from dictionary_items di
  join dictionary_categories dc on dc.id = di.category_id and dc.code = 'priority'
  left join fault_reports fr on fr.priority_id = di.id
    and (p_date_from   is null or fr.reported_date >= p_date_from)
    and (p_date_to     is null or fr.reported_date <= p_date_to)
    and (p_facility_id is null or fr.facility_id = p_facility_id)
  left join dictionary_items ds on ds.id = fr.status_id
  where di.is_active
  group by di.id, di.label, di.metadata, di.sort_order
  order by di.sort_order;
$$;

-- ────────────────────────────────────────────────────────────
-- 5. rpt_faults_monthly_trend — Aylik ariza trendi (son 12 ay)
-- ────────────────────────────────────────────────────────────
create or replace function rpt_faults_monthly_trend(
  p_facility_id uuid default null,
  p_months int default 12
)
returns table (
  month      date,
  reported   bigint,
  resolved   bigint,
  total_cost numeric
)
language sql stable security invoker as $$
  with months as (
    select generate_series(
      date_trunc('month', now()),
      date_trunc('month', now()) + ((p_months - 1) || ' months')::interval * -1,
      '-1 month'::interval
    )::date as month
  ),
  fault_data as (
    select
      date_trunc('month', fr.reported_date)::date as reported_month,
      date_trunc('month', fr.resolved_date)::date as resolved_month,
      fr.id,
      fr.cost
    from fault_reports fr
    where fr.reported_date >= date_trunc('month', now()) - ((p_months - 1) || ' months')::interval
      and (p_facility_id is null or fr.facility_id = p_facility_id)
  )
  select
    m.month,
    count(fd.id) filter (where fd.reported_month = m.month),
    count(fd.id) filter (where fd.resolved_month = m.month),
    coalesce(sum(fd.cost) filter (where fd.reported_month = m.month), 0)
  from months m
  left join fault_data fd on fd.reported_month = m.month or fd.resolved_month = m.month
  group by m.month
  order by m.month;
$$;

-- ────────────────────────────────────────────────────────────
-- 6. rpt_maintenance_by_facility — Tesis bazli bakim dagilimi
-- ────────────────────────────────────────────────────────────
create or replace function rpt_maintenance_by_facility(
  p_date_from timestamptz default null,
  p_date_to   timestamptz default null
)
returns table (
  facility_id   uuid,
  facility_name text,
  facility_code text,
  total         bigint,
  completed     bigint,
  overdue       bigint,
  avg_duration_min numeric,
  total_cost    numeric
)
language sql stable security invoker as $$
  select
    f.id,
    f.name,
    f.code,
    count(mr.id),
    count(mr.id) filter (where ds.value = 'completed'),
    count(mr.id) filter (where mr.scheduled_date < current_date
                           and ds.value not in ('completed', 'cancelled')),
    round(avg(mr.actual_duration_min) filter (where mr.actual_duration_min is not null), 0),
    coalesce(sum(mr.cost), 0)
  from facilities f
  join technical_systems ts on ts.facility_id = f.id
  left join maintenance_records mr on mr.technical_system_id = ts.id
    and (p_date_from is null or mr.created_at >= p_date_from)
    and (p_date_to   is null or mr.created_at <= p_date_to)
  left join dictionary_items ds on ds.id = mr.status_id
  where f.is_active
  group by f.id, f.name, f.code
  order by count(mr.id) desc;
$$;

-- ────────────────────────────────────────────────────────────
-- 7. rpt_maintenance_by_type — Bakim turu dagilimi
-- ────────────────────────────────────────────────────────────
create or replace function rpt_maintenance_by_type(
  p_date_from   timestamptz default null,
  p_date_to     timestamptz default null,
  p_facility_id uuid default null
)
returns table (
  maintenance_type_id    uuid,
  maintenance_type_label text,
  total                  bigint,
  completed              bigint,
  overdue                bigint,
  avg_duration_min       numeric,
  total_cost             numeric
)
language sql stable security invoker as $$
  select
    di.id,
    di.label,
    count(mr.id),
    count(mr.id) filter (where ds.value = 'completed'),
    count(mr.id) filter (where mr.scheduled_date < current_date
                           and ds.value not in ('completed', 'cancelled')),
    round(avg(mr.actual_duration_min) filter (where mr.actual_duration_min is not null), 0),
    coalesce(sum(mr.cost), 0)
  from dictionary_items di
  join dictionary_categories dc on dc.id = di.category_id and dc.code = 'maintenance_type'
  left join maintenance_records mr on mr.maintenance_type_id = di.id
    and (p_date_from   is null or mr.created_at >= p_date_from)
    and (p_date_to     is null or mr.created_at <= p_date_to)
    and (p_facility_id is null or mr.technical_system_id in (
      select id from technical_systems where facility_id = p_facility_id
    ))
  left join dictionary_items ds on ds.id = mr.status_id
  where di.is_active
  group by di.id, di.label, di.sort_order
  order by di.sort_order;
$$;

-- ────────────────────────────────────────────────────────────
-- 8. rpt_maintenance_monthly_trend — Aylik bakim trendi
-- ────────────────────────────────────────────────────────────
create or replace function rpt_maintenance_monthly_trend(
  p_facility_id uuid default null,
  p_months int default 12
)
returns table (
  month      date,
  created    bigint,
  completed  bigint,
  total_cost numeric
)
language sql stable security invoker as $$
  with months as (
    select generate_series(
      date_trunc('month', now()),
      date_trunc('month', now()) + ((p_months - 1) || ' months')::interval * -1,
      '-1 month'::interval
    )::date as month
  ),
  maint_data as (
    select
      date_trunc('month', mr.created_at)::date as created_month,
      date_trunc('month', mr.completed_date)::date as completed_month,
      mr.id,
      mr.cost
    from maintenance_records mr
    where mr.created_at >= date_trunc('month', now()) - ((p_months - 1) || ' months')::interval
      and (p_facility_id is null or mr.technical_system_id in (
        select ts.id from technical_systems ts where ts.facility_id = p_facility_id
      ))
  )
  select
    m.month,
    count(md.id) filter (where md.created_month = m.month),
    count(md.id) filter (where md.completed_month = m.month),
    coalesce(sum(md.cost) filter (where md.created_month = m.month), 0)
  from months m
  left join maint_data md on md.created_month = m.month or md.completed_month = m.month
  group by m.month
  order by m.month;
$$;

-- ────────────────────────────────────────────────────────────
-- 9. rpt_stock_summary — Stok durumu ozeti
-- ────────────────────────────────────────────────────────────
create or replace function rpt_stock_summary()
returns table (
  stock_item_id    uuid,
  item_name        text,
  item_code        text,
  category_label   text,
  unit_label       text,
  current_quantity numeric,
  min_quantity     numeric,
  is_low_stock     boolean,
  total_in         numeric,
  total_out        numeric,
  last_movement_at timestamptz
)
language sql stable security invoker as $$
  select
    si.id,
    si.name,
    si.code,
    dc.label,
    du.label,
    si.current_quantity,
    si.min_quantity,
    si.current_quantity <= si.min_quantity,
    coalesce(sum(sm.quantity) filter (where sm.movement_type = 'in'), 0),
    coalesce(sum(sm.quantity) filter (where sm.movement_type = 'out'), 0),
    max(sm.created_at)
  from stock_items si
  left join dictionary_items dc on dc.id = si.category_id
  left join dictionary_items du on du.id = si.unit_id
  left join stock_movements sm on sm.stock_item_id = si.id
  where si.is_active
  group by si.id, si.name, si.code, dc.label, du.label,
           si.current_quantity, si.min_quantity
  order by (si.current_quantity <= si.min_quantity) desc, si.name;
$$;

-- ────────────────────────────────────────────────────────────
-- 10. rpt_stock_movements_report — Stok hareketleri raporu
-- ────────────────────────────────────────────────────────────
create or replace function rpt_stock_movements_report(
  p_date_from     timestamptz default null,
  p_date_to       timestamptz default null,
  p_stock_item_id uuid default null,
  p_facility_id   uuid default null,
  p_movement_type text default null  -- 'in', 'out', 'adjustment'
)
returns table (
  movement_id     uuid,
  stock_item_name text,
  stock_item_code text,
  movement_type   stock_movement_type,
  quantity        numeric,
  facility_name   text,
  reference_note  text,
  created_by_name text,
  created_at      timestamptz
)
language sql stable security invoker as $$
  select
    sm.id,
    si.name,
    si.code,
    sm.movement_type,
    sm.quantity,
    f.name,
    sm.reference_note,
    p.name,
    sm.created_at
  from stock_movements sm
  join stock_items si on si.id = sm.stock_item_id
  left join facilities f on f.id = sm.facility_id
  left join profiles p on p.id = sm.created_by
  where (p_date_from     is null or sm.created_at >= p_date_from)
    and (p_date_to       is null or sm.created_at <= p_date_to)
    and (p_stock_item_id is null or sm.stock_item_id = p_stock_item_id)
    and (p_facility_id   is null or sm.facility_id = p_facility_id)
    and (p_movement_type is null or sm.movement_type = p_movement_type::stock_movement_type)
  order by sm.created_at desc;
$$;

-- ────────────────────────────────────────────────────────────
-- 11. rpt_cost_summary — Maliyet ozeti (ariza + bakim)
-- ────────────────────────────────────────────────────────────
create or replace function rpt_cost_summary(
  p_date_from   timestamptz default null,
  p_date_to     timestamptz default null,
  p_facility_id uuid default null
)
returns table (
  facility_id        uuid,
  facility_name      text,
  fault_cost         numeric,
  maintenance_cost   numeric,
  total_cost         numeric,
  fault_count        bigint,
  maintenance_count  bigint
)
language sql stable security invoker as $$
  with fault_costs as (
    select
      fr.facility_id,
      coalesce(sum(fr.cost), 0) as cost,
      count(fr.id) as cnt
    from fault_reports fr
    where (p_date_from   is null or fr.reported_date >= p_date_from)
      and (p_date_to     is null or fr.reported_date <= p_date_to)
      and (p_facility_id is null or fr.facility_id = p_facility_id)
    group by fr.facility_id
  ),
  maint_costs as (
    select
      ts.facility_id,
      coalesce(sum(mr.cost), 0) as cost,
      count(mr.id) as cnt
    from maintenance_records mr
    join technical_systems ts on ts.id = mr.technical_system_id
    where (p_date_from   is null or mr.created_at >= p_date_from)
      and (p_date_to     is null or mr.created_at <= p_date_to)
      and (p_facility_id is null or ts.facility_id = p_facility_id)
    group by ts.facility_id
  )
  select
    f.id,
    f.name,
    coalesce(fc.cost, 0),
    coalesce(mc.cost, 0),
    coalesce(fc.cost, 0) + coalesce(mc.cost, 0),
    coalesce(fc.cnt, 0),
    coalesce(mc.cnt, 0)
  from facilities f
  left join fault_costs fc on fc.facility_id = f.id
  left join maint_costs mc on mc.facility_id = f.id
  where f.is_active
    and (p_facility_id is null or f.id = p_facility_id)
    and (coalesce(fc.cost, 0) + coalesce(mc.cost, 0) > 0)
  order by coalesce(fc.cost, 0) + coalesce(mc.cost, 0) desc;
$$;

-- ────────────────────────────────────────────────────────────
-- 12. rpt_personnel_performance — Personel performans raporu
-- ────────────────────────────────────────────────────────────
create or replace function rpt_personnel_performance(
  p_date_from timestamptz default null,
  p_date_to   timestamptz default null
)
returns table (
  user_id                uuid,
  user_name              text,
  user_role              user_role,
  assigned_faults        bigint,
  completed_faults       bigint,
  avg_fault_resolution_h numeric,
  assigned_maintenance   bigint,
  completed_maintenance  bigint,
  avg_maint_duration_min numeric,
  total_cost_handled     numeric
)
language sql stable security invoker as $$
  with fault_stats as (
    select
      fr.assigned_to as uid,
      count(*) as assigned,
      count(*) filter (where ds.value = 'completed') as completed,
      round(avg(
        extract(epoch from (fr.resolved_date - fr.reported_date)) / 3600.0
      ) filter (where fr.resolved_date is not null), 1) as avg_hours,
      coalesce(sum(fr.cost), 0) as cost
    from fault_reports fr
    join dictionary_items ds on ds.id = fr.status_id
    where fr.assigned_to is not null
      and (p_date_from is null or fr.reported_date >= p_date_from)
      and (p_date_to   is null or fr.reported_date <= p_date_to)
    group by fr.assigned_to
  ),
  maint_stats as (
    select
      mr.assigned_to as uid,
      count(*) as assigned,
      count(*) filter (where ds.value = 'completed') as completed,
      round(avg(mr.actual_duration_min) filter (where mr.actual_duration_min is not null), 0) as avg_min,
      coalesce(sum(mr.cost), 0) as cost
    from maintenance_records mr
    join dictionary_items ds on ds.id = mr.status_id
    where mr.assigned_to is not null
      and (p_date_from is null or mr.created_at >= p_date_from)
      and (p_date_to   is null or mr.created_at <= p_date_to)
    group by mr.assigned_to
  )
  select
    p.id,
    p.name,
    p.role,
    coalesce(fs.assigned, 0),
    coalesce(fs.completed, 0),
    fs.avg_hours,
    coalesce(ms.assigned, 0),
    coalesce(ms.completed, 0),
    ms.avg_min,
    coalesce(fs.cost, 0) + coalesce(ms.cost, 0)
  from profiles p
  left join fault_stats fs on fs.uid = p.id
  left join maint_stats ms on ms.uid = p.id
  where p.is_active
    and p.role in ('technician', 'supervisor')
    and (fs.uid is not null or ms.uid is not null)
  order by coalesce(fs.completed, 0) + coalesce(ms.completed, 0) desc;
$$;

-- ────────────────────────────────────────────────────────────
-- 13. rpt_kpi_mttr — Mean Time To Repair (MTTR) — tesis bazli
--     Ortalama onarim suresi (saat)
-- ────────────────────────────────────────────────────────────
create or replace function rpt_kpi_mttr(
  p_date_from   timestamptz default null,
  p_date_to     timestamptz default null,
  p_facility_id uuid default null
)
returns table (
  facility_id   uuid,
  facility_name text,
  resolved_count bigint,
  mttr_hours     numeric
)
language sql stable security invoker as $$
  select
    f.id,
    f.name,
    count(fr.id),
    round(avg(
      extract(epoch from (fr.resolved_date - fr.reported_date)) / 3600.0
    ), 1)
  from facilities f
  join fault_reports fr on fr.facility_id = f.id
  where fr.resolved_date is not null
    and (p_date_from   is null or fr.reported_date >= p_date_from)
    and (p_date_to     is null or fr.reported_date <= p_date_to)
    and (p_facility_id is null or f.id = p_facility_id)
  group by f.id, f.name
  order by round(avg(
    extract(epoch from (fr.resolved_date - fr.reported_date)) / 3600.0
  ), 1);
$$;

-- ────────────────────────────────────────────────────────────
-- 14. rpt_kpi_mtbf — Mean Time Between Failures (MTBF)
--     Tesis bazli ortalama arizalar arasi sure (gun)
-- ────────────────────────────────────────────────────────────
create or replace function rpt_kpi_mtbf(
  p_date_from   timestamptz default null,
  p_date_to     timestamptz default null,
  p_facility_id uuid default null
)
returns table (
  facility_id    uuid,
  facility_name  text,
  fault_count    bigint,
  first_fault    timestamptz,
  last_fault     timestamptz,
  span_days      numeric,
  mtbf_days      numeric
)
language sql stable security invoker as $$
  select
    f.id,
    f.name,
    count(fr.id),
    min(fr.reported_date),
    max(fr.reported_date),
    round(extract(epoch from (max(fr.reported_date) - min(fr.reported_date))) / 86400.0, 1),
    case
      when count(fr.id) > 1 then
        round(
          extract(epoch from (max(fr.reported_date) - min(fr.reported_date)))
          / 86400.0 / (count(fr.id) - 1),
          1
        )
      else null
    end
  from facilities f
  join fault_reports fr on fr.facility_id = f.id
  where (p_date_from   is null or fr.reported_date >= p_date_from)
    and (p_date_to     is null or fr.reported_date <= p_date_to)
    and (p_facility_id is null or f.id = p_facility_id)
  group by f.id, f.name
  having count(fr.id) >= 1
  order by case
    when count(fr.id) > 1 then
      extract(epoch from (max(fr.reported_date) - min(fr.reported_date)))
      / 86400.0 / (count(fr.id) - 1)
    else 999999
  end;
$$;

-- ────────────────────────────────────────────────────────────
-- 15. Guvenlik notu
-- ────────────────────────────────────────────────────────────
-- Rapor fonksiyonlari SECURITY INVOKER ile calisir.
-- Bu sayede mevcut RLS politikalari gecerli olur ve
-- kullanici sadece yetkili oldugu tesislerin verilerini gorur.
-- Ek yetki kontrolu API katmaninda requireRole() ile yapilir.
