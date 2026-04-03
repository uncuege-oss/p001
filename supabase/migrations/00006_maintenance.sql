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
