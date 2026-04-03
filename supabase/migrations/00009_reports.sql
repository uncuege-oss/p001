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
