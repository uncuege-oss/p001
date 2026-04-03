-- ============================================================
-- Migration: 00010_neighborhoods
-- Mahalle sozluk kategorisi ve Sehitkamil mahalleleri
-- ============================================================

INSERT INTO public.dictionary_categories (code, name, description, is_system) VALUES
  ('neighborhood', 'Mahalle', 'Sehitkamil ilcesi mahalleleri', true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.dictionary_items (category_id, label, value, sort_order)
SELECT c.id, v.label, v.value, v.sort_order
FROM public.dictionary_categories c,
  (VALUES
    ('15 Temmuz',             '15_temmuz',             1),
    ('25 Aralik',             '25_aralik',             2),
    ('60. Yil',               '60_yil',                3),
    ('75. Yil',               '75_yil',                4),
    ('Abide',                 'abide',                 5),
    ('Ali Bektas',            'ali_bektas',            6),
    ('Ataturk',               'ataturk',               7),
    ('Barak',                 'barak',                 8),
    ('Battal Gazi',           'battal_gazi',           9),
    ('Belkis',                'belkis',               10),
    ('Binevler',              'binevler',             11),
    ('Bulent Ecevit',         'bulent_ecevit',        12),
    ('Cebeli',                'cebeli',               13),
    ('Cumhuriyet',            'cumhuriyet',           14),
    ('Daracik',               'daracik',              15),
    ('Dere',                  'dere',                 16),
    ('Esentepe',              'esentepe',             17),
    ('Eyup Sultan',           'eyup_sultan',          18),
    ('Fatih',                 'fatih',                19),
    ('Fidanlik',              'fidanlik',             20),
    ('Gazi',                  'gazi',                 21),
    ('Gazikent',              'gazikent',             22),
    ('Guneykent',             'guneykent',            23),
    ('Guvenevler',            'guvenevler',           24),
    ('Ibrahimli',             'ibrahimli',            25),
    ('Incilipinar',           'incilipinar',          26),
    ('Istasyon',              'istasyon',             27),
    ('Karatas',               'karatas',              28),
    ('Karaagac',              'karaagac',             29),
    ('Kolejtepe',             'kolejtepe',            30),
    ('Kurtulus',              'kurtulus',             31),
    ('Mavikent',              'mavikent',             32),
    ('Merce',                 'merce',               33),
    ('Meshur',                'meshur',               34),
    ('Mithatpasa',            'mithatpasa',           35),
    ('Murselpinar',           'murselpinar',          36),
    ('Mustafa Kemal',         'mustafa_kemal',        37),
    ('Nurdagi',               'nurdagi',              38),
    ('Oguzeli',               'oguzeli',              39),
    ('Osmangazi',             'osmangazi',            40),
    ('Pamukcu',               'pamukcu',              41),
    ('Perilikaya',            'perilikaya',           42),
    ('Sanayi',                'sanayi',               43),
    ('Sehit Kamil',           'sehit_kamil',          44),
    ('Seyrantepe',            'seyrantepe',           45),
    ('Sirintepe',             'sirintepe',            46),
    ('Sumer',                 'sumer',                47),
    ('Turkmenler',            'turkmenler',           48),
    ('Universite',            'universite',           49),
    ('Yesilkent',             'yesilkent',            50),
    ('Yesilyurt',             'yesilyurt',            51)
  ) AS v(label, value, sort_order)
WHERE c.code = 'neighborhood'
ON CONFLICT (category_id, label) DO NOTHING;
