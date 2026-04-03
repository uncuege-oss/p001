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
