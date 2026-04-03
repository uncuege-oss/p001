-- ============================================
-- P001 CMMS — Profil tablosunu auth.users'tan ayır
-- Personel, program kullanıcısı olmak zorunda değil.
-- ============================================

-- 1. FK kaldır
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_pkey;
ALTER TABLE profiles ADD PRIMARY KEY (id);

-- 2. id için default UUID üretimi (non-auth kayıtlar için)
ALTER TABLE profiles ALTER COLUMN id SET DEFAULT gen_random_uuid();

-- 3. email alanı ekle (opsiyonel, giriş yapanlar için)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS email text;

-- 4. Auth kullanıcılarının email'lerini profiles'a kopyala
UPDATE profiles p
SET email = u.email
FROM auth.users u
WHERE p.id = u.id AND p.email IS NULL;

-- 5. Admin INSERT politikası (non-auth personel eklemek için)
CREATE POLICY "Admin profil ekler"
  ON profiles FOR INSERT
  WITH CHECK (is_admin());

-- 6. Admin DELETE politikası
CREATE POLICY "Admin profil siler"
  ON profiles FOR DELETE
  USING (is_admin());
