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
