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
