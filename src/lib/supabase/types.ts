// Supabase CLI ile otomatik üretilecek: npx supabase gen types typescript
// Şimdilik elle tanımlanıyor — migration sonrası güncellenecek

export type UserRole = "admin" | "supervisor" | "technician" | "viewer";

export interface DictionaryCategory {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_system: boolean;
  created_at: string;
  updated_at: string;
}

export interface DictionaryItem {
  id: string;
  category_id: string;
  label: string;
  value: string | null;
  sort_order: number;
  is_active: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Facility {
  id: string;
  name: string;
  code: string | null;
  facility_type_id: string;
  address: string | null;
  neighborhood: string | null;
  district: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  email: string | null;
  capacity: number | null;
  area_sqm: number | null;
  year_built: number | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Subscription {
  id: string;
  facility_id: string;
  subscription_type_id: string;
  subscriber_no: string;
  meter_no: string | null;
  provider: string | null;
  contract_start_date: string | null;
  contract_end_date: string | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface TechnicalSystem {
  id: string;
  facility_id: string;
  system_type_id: string;
  name: string;
  code: string | null;
  brand: string | null;
  model: string | null;
  serial_no: string | null;
  capacity: string | null;
  location_detail: string | null;
  installation_date: string | null;
  warranty_start_date: string | null;
  warranty_end_date: string | null;
  supplier: string | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface MaintenanceRecord {
  id: string;
  technical_system_id: string;
  maintenance_type_id: string;
  priority_id: string;
  status_id: string;
  title: string;
  description: string | null;
  assigned_to: string | null;
  scheduled_date: string | null;
  completed_date: string | null;
  estimated_duration_min: number | null;
  actual_duration_min: number | null;
  cost: number | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface MaintenanceLog {
  id: string;
  maintenance_record_id: string;
  action: string;
  old_value: string | null;
  new_value: string | null;
  comment: string | null;
  created_by: string;
  created_at: string;
}

export interface FaultReport {
  id: string;
  facility_id: string;
  fault_type_id: string;
  priority_id: string;
  status_id: string;
  title: string;
  description: string | null;
  location_detail: string | null;
  reported_by: string | null;
  assigned_to: string | null;
  reported_date: string;
  resolved_date: string | null;
  resolution: string | null;
  estimated_duration_min: number | null;
  actual_duration_min: number | null;
  cost: number | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface FaultLog {
  id: string;
  fault_report_id: string;
  action: string;
  old_value: string | null;
  new_value: string | null;
  comment: string | null;
  created_by: string;
  created_at: string;
}

export type StockMovementType = "in" | "out" | "adjustment";

export interface StockItem {
  id: string;
  name: string;
  code: string | null;
  category_id: string;
  unit_id: string;
  min_quantity: number;
  current_quantity: number;
  description: string | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface StockMovement {
  id: string;
  stock_item_id: string;
  movement_type: StockMovementType;
  quantity: number;
  facility_id: string | null;
  maintenance_record_id: string | null;
  fault_report_id: string | null;
  reference_note: string | null;
  created_by: string;
  created_at: string;
}

// ── Report RPC response types ──────────────────────────────

export interface RptDashboardSummary {
  facilities: { total: number; active: number };
  technical_systems: { total: number; active: number };
  faults: { total: number; open: number; completed: number; on_hold: number; this_month: number };
  maintenance: { total: number; open: number; completed: number; overdue: number; this_month: number };
  stock: { total_items: number; active_items: number; low_stock_count: number };
}

export interface RptFaultsByFacility {
  facility_id: string;
  facility_name: string;
  facility_code: string | null;
  total: number;
  open: number;
  completed: number;
  cancelled: number;
  avg_resolution_hours: number | null;
  total_cost: number;
}

export interface RptFaultsByType {
  fault_type_id: string;
  fault_type_label: string;
  total: number;
  open: number;
  completed: number;
  avg_resolution_hours: number | null;
  total_cost: number;
}

export interface RptFaultsByPriority {
  priority_id: string;
  priority_label: string;
  priority_color: string | null;
  total: number;
  open: number;
  completed: number;
  avg_resolution_hours: number | null;
}

export interface RptMonthlyTrend {
  month: string;
  reported?: number;
  resolved?: number;
  created?: number;
  completed?: number;
  total_cost: number;
}

export interface RptMaintenanceByFacility {
  facility_id: string;
  facility_name: string;
  facility_code: string | null;
  total: number;
  completed: number;
  overdue: number;
  avg_duration_min: number | null;
  total_cost: number;
}

export interface RptMaintenanceByType {
  maintenance_type_id: string;
  maintenance_type_label: string;
  total: number;
  completed: number;
  overdue: number;
  avg_duration_min: number | null;
  total_cost: number;
}

export interface RptStockSummary {
  stock_item_id: string;
  item_name: string;
  item_code: string | null;
  category_label: string;
  unit_label: string;
  current_quantity: number;
  min_quantity: number;
  is_low_stock: boolean;
  total_in: number;
  total_out: number;
  last_movement_at: string | null;
}

export interface RptStockMovement {
  movement_id: string;
  stock_item_name: string;
  stock_item_code: string | null;
  movement_type: StockMovementType;
  quantity: number;
  facility_name: string | null;
  reference_note: string | null;
  created_by_name: string;
  created_at: string;
}

export interface RptCostSummary {
  facility_id: string;
  facility_name: string;
  fault_cost: number;
  maintenance_cost: number;
  total_cost: number;
  fault_count: number;
  maintenance_count: number;
}

export interface RptPersonnelPerformance {
  user_id: string;
  user_name: string;
  user_role: UserRole;
  assigned_faults: number;
  completed_faults: number;
  avg_fault_resolution_h: number | null;
  assigned_maintenance: number;
  completed_maintenance: number;
  avg_maint_duration_min: number | null;
  total_cost_handled: number;
}

export interface RptKpiMttr {
  facility_id: string;
  facility_name: string;
  resolved_count: number;
  mttr_hours: number;
}

export interface RptKpiMtbf {
  facility_id: string;
  facility_name: string;
  fault_count: number;
  first_fault: string;
  last_fault: string;
  span_days: number;
  mtbf_days: number | null;
}

export interface Database {
  public: {
    Tables: {
      dictionary_categories: {
        Row: DictionaryCategory;
        Insert: {
          code: string;
          name: string;
          description?: string | null;
          is_system?: boolean;
        };
        Update: {
          name?: string;
          description?: string | null;
        };
        Relationships: [];
      };
      dictionary_items: {
        Row: DictionaryItem;
        Insert: {
          category_id: string;
          label: string;
          value?: string | null;
          sort_order?: number;
          is_active?: boolean;
          metadata?: Record<string, unknown>;
        };
        Update: {
          label?: string;
          value?: string | null;
          sort_order?: number;
          is_active?: boolean;
          metadata?: Record<string, unknown>;
        };
        Relationships: [
          {
            foreignKeyName: "dictionary_items_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "dictionary_categories";
            referencedColumns: ["id"];
          }
        ];
      };
      facilities: {
        Row: Facility;
        Insert: {
          name: string;
          facility_type_id: string;
          code?: string | null;
          address?: string | null;
          neighborhood?: string | null;
          district?: string;
          city?: string;
          latitude?: number | null;
          longitude?: number | null;
          phone?: string | null;
          email?: string | null;
          capacity?: number | null;
          area_sqm?: number | null;
          year_built?: number | null;
          is_active?: boolean;
          notes?: string | null;
        };
        Update: {
          name?: string;
          code?: string | null;
          facility_type_id?: string;
          address?: string | null;
          neighborhood?: string | null;
          district?: string;
          city?: string;
          latitude?: number | null;
          longitude?: number | null;
          phone?: string | null;
          email?: string | null;
          capacity?: number | null;
          area_sqm?: number | null;
          year_built?: number | null;
          is_active?: boolean;
          notes?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "facilities_facility_type_id_fkey";
            columns: ["facility_type_id"];
            isOneToOne: false;
            referencedRelation: "dictionary_items";
            referencedColumns: ["id"];
          }
        ];
      };
      stock_items: {
        Row: StockItem;
        Insert: {
          name: string;
          category_id: string;
          unit_id: string;
          code?: string | null;
          min_quantity?: number;
          description?: string | null;
          is_active?: boolean;
          notes?: string | null;
        };
        Update: {
          name?: string;
          code?: string | null;
          category_id?: string;
          unit_id?: string;
          min_quantity?: number;
          description?: string | null;
          is_active?: boolean;
          notes?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "stock_items_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "dictionary_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stock_items_unit_id_fkey";
            columns: ["unit_id"];
            isOneToOne: false;
            referencedRelation: "dictionary_items";
            referencedColumns: ["id"];
          }
        ];
      };
      stock_movements: {
        Row: StockMovement;
        Insert: {
          stock_item_id: string;
          movement_type: StockMovementType;
          quantity: number;
          created_by: string;
          facility_id?: string | null;
          maintenance_record_id?: string | null;
          fault_report_id?: string | null;
          reference_note?: string | null;
        };
        Update: never;
        Relationships: [
          {
            foreignKeyName: "stock_movements_stock_item_id_fkey";
            columns: ["stock_item_id"];
            isOneToOne: false;
            referencedRelation: "stock_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stock_movements_facility_id_fkey";
            columns: ["facility_id"];
            isOneToOne: false;
            referencedRelation: "facilities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stock_movements_maintenance_record_id_fkey";
            columns: ["maintenance_record_id"];
            isOneToOne: false;
            referencedRelation: "maintenance_records";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stock_movements_fault_report_id_fkey";
            columns: ["fault_report_id"];
            isOneToOne: false;
            referencedRelation: "fault_reports";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stock_movements_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      fault_reports: {
        Row: FaultReport;
        Insert: {
          facility_id: string;
          fault_type_id: string;
          priority_id: string;
          status_id: string;
          title: string;
          created_by: string;
          description?: string | null;
          location_detail?: string | null;
          reported_by?: string | null;
          assigned_to?: string | null;
          reported_date?: string;
          resolved_date?: string | null;
          resolution?: string | null;
          estimated_duration_min?: number | null;
          actual_duration_min?: number | null;
          cost?: number | null;
          notes?: string | null;
        };
        Update: {
          facility_id?: string;
          fault_type_id?: string;
          priority_id?: string;
          status_id?: string;
          title?: string;
          description?: string | null;
          location_detail?: string | null;
          reported_by?: string | null;
          assigned_to?: string | null;
          resolved_date?: string | null;
          resolution?: string | null;
          estimated_duration_min?: number | null;
          actual_duration_min?: number | null;
          cost?: number | null;
          notes?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "fault_reports_facility_id_fkey";
            columns: ["facility_id"];
            isOneToOne: false;
            referencedRelation: "facilities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fault_reports_fault_type_id_fkey";
            columns: ["fault_type_id"];
            isOneToOne: false;
            referencedRelation: "dictionary_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fault_reports_priority_id_fkey";
            columns: ["priority_id"];
            isOneToOne: false;
            referencedRelation: "dictionary_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fault_reports_status_id_fkey";
            columns: ["status_id"];
            isOneToOne: false;
            referencedRelation: "dictionary_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fault_reports_reported_by_fkey";
            columns: ["reported_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fault_reports_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fault_reports_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      fault_logs: {
        Row: FaultLog;
        Insert: {
          fault_report_id: string;
          action: string;
          created_by: string;
          old_value?: string | null;
          new_value?: string | null;
          comment?: string | null;
        };
        Update: never;
        Relationships: [
          {
            foreignKeyName: "fault_logs_fault_report_id_fkey";
            columns: ["fault_report_id"];
            isOneToOne: false;
            referencedRelation: "fault_reports";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fault_logs_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      maintenance_records: {
        Row: MaintenanceRecord;
        Insert: {
          technical_system_id: string;
          maintenance_type_id: string;
          priority_id: string;
          status_id: string;
          title: string;
          created_by: string;
          description?: string | null;
          assigned_to?: string | null;
          scheduled_date?: string | null;
          completed_date?: string | null;
          estimated_duration_min?: number | null;
          actual_duration_min?: number | null;
          cost?: number | null;
          notes?: string | null;
        };
        Update: {
          technical_system_id?: string;
          maintenance_type_id?: string;
          priority_id?: string;
          status_id?: string;
          title?: string;
          description?: string | null;
          assigned_to?: string | null;
          scheduled_date?: string | null;
          completed_date?: string | null;
          estimated_duration_min?: number | null;
          actual_duration_min?: number | null;
          cost?: number | null;
          notes?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "maintenance_records_technical_system_id_fkey";
            columns: ["technical_system_id"];
            isOneToOne: false;
            referencedRelation: "technical_systems";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "maintenance_records_maintenance_type_id_fkey";
            columns: ["maintenance_type_id"];
            isOneToOne: false;
            referencedRelation: "dictionary_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "maintenance_records_priority_id_fkey";
            columns: ["priority_id"];
            isOneToOne: false;
            referencedRelation: "dictionary_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "maintenance_records_status_id_fkey";
            columns: ["status_id"];
            isOneToOne: false;
            referencedRelation: "dictionary_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "maintenance_records_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "maintenance_records_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      maintenance_logs: {
        Row: MaintenanceLog;
        Insert: {
          maintenance_record_id: string;
          action: string;
          created_by: string;
          old_value?: string | null;
          new_value?: string | null;
          comment?: string | null;
        };
        Update: never;
        Relationships: [
          {
            foreignKeyName: "maintenance_logs_maintenance_record_id_fkey";
            columns: ["maintenance_record_id"];
            isOneToOne: false;
            referencedRelation: "maintenance_records";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "maintenance_logs_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      technical_systems: {
        Row: TechnicalSystem;
        Insert: {
          facility_id: string;
          system_type_id: string;
          name: string;
          code?: string | null;
          brand?: string | null;
          model?: string | null;
          serial_no?: string | null;
          capacity?: string | null;
          location_detail?: string | null;
          installation_date?: string | null;
          warranty_start_date?: string | null;
          warranty_end_date?: string | null;
          supplier?: string | null;
          is_active?: boolean;
          notes?: string | null;
        };
        Update: {
          facility_id?: string;
          system_type_id?: string;
          name?: string;
          code?: string | null;
          brand?: string | null;
          model?: string | null;
          serial_no?: string | null;
          capacity?: string | null;
          location_detail?: string | null;
          installation_date?: string | null;
          warranty_start_date?: string | null;
          warranty_end_date?: string | null;
          supplier?: string | null;
          is_active?: boolean;
          notes?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "technical_systems_facility_id_fkey";
            columns: ["facility_id"];
            isOneToOne: false;
            referencedRelation: "facilities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "technical_systems_system_type_id_fkey";
            columns: ["system_type_id"];
            isOneToOne: false;
            referencedRelation: "dictionary_items";
            referencedColumns: ["id"];
          }
        ];
      };
      subscriptions: {
        Row: Subscription;
        Insert: {
          facility_id: string;
          subscription_type_id: string;
          subscriber_no: string;
          meter_no?: string | null;
          provider?: string | null;
          contract_start_date?: string | null;
          contract_end_date?: string | null;
          is_active?: boolean;
          notes?: string | null;
        };
        Update: {
          facility_id?: string;
          subscription_type_id?: string;
          subscriber_no?: string;
          meter_no?: string | null;
          provider?: string | null;
          contract_start_date?: string | null;
          contract_end_date?: string | null;
          is_active?: boolean;
          notes?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "subscriptions_facility_id_fkey";
            columns: ["facility_id"];
            isOneToOne: false;
            referencedRelation: "facilities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subscriptions_subscription_type_id_fkey";
            columns: ["subscription_type_id"];
            isOneToOne: false;
            referencedRelation: "dictionary_items";
            referencedColumns: ["id"];
          }
        ];
      };
      profiles: {
        Row: {
          id: string;
          name: string;
          phone: string | null;
          role: UserRole;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          name: string;
          phone?: string | null;
          role?: UserRole;
          is_active?: boolean;
        };
        Update: {
          name?: string;
          phone?: string | null;
          role?: UserRole;
          is_active?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          }
        ];
      };
      user_facilities: {
        Row: {
          user_id: string;
          facility_id: string;
        };
        Insert: {
          user_id: string;
          facility_id: string;
        };
        Update: {
          user_id?: string;
          facility_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_facilities_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_facilities_facility_id_fkey";
            columns: ["facility_id"];
            isOneToOne: false;
            referencedRelation: "facilities";
            referencedColumns: ["id"];
          }
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      get_my_role: {
        Args: Record<string, never>;
        Returns: UserRole;
      };
      get_my_facility_ids: {
        Args: Record<string, never>;
        Returns: string[];
      };
      update_user_role: {
        Args: { target_user_id: string; new_role: UserRole };
        Returns: undefined;
      };
      assign_facility: {
        Args: { target_user_id: string; target_facility_id: string };
        Returns: undefined;
      };
      revoke_facility: {
        Args: { target_user_id: string; target_facility_id: string };
        Returns: undefined;
      };
      // ── Report RPC functions ──
      rpt_dashboard_summary: {
        Args: Record<string, never>;
        Returns: RptDashboardSummary;
      };
      rpt_faults_by_facility: {
        Args: { p_date_from: string | null; p_date_to: string | null };
        Returns: RptFaultsByFacility[];
      };
      rpt_faults_by_type: {
        Args: { p_date_from: string | null; p_date_to: string | null; p_facility_id: string | null };
        Returns: RptFaultsByType[];
      };
      rpt_faults_by_priority: {
        Args: { p_date_from: string | null; p_date_to: string | null; p_facility_id: string | null };
        Returns: RptFaultsByPriority[];
      };
      rpt_faults_monthly_trend: {
        Args: { p_facility_id: string | null; p_months: number };
        Returns: RptMonthlyTrend[];
      };
      rpt_maintenance_by_facility: {
        Args: { p_date_from: string | null; p_date_to: string | null };
        Returns: RptMaintenanceByFacility[];
      };
      rpt_maintenance_by_type: {
        Args: { p_date_from: string | null; p_date_to: string | null; p_facility_id: string | null };
        Returns: RptMaintenanceByType[];
      };
      rpt_maintenance_monthly_trend: {
        Args: { p_facility_id: string | null; p_months: number };
        Returns: RptMonthlyTrend[];
      };
      rpt_stock_summary: {
        Args: Record<string, never>;
        Returns: RptStockSummary[];
      };
      rpt_stock_movements_report: {
        Args: {
          p_date_from: string | null;
          p_date_to: string | null;
          p_stock_item_id: string | null;
          p_facility_id: string | null;
          p_movement_type: string | null;
        };
        Returns: RptStockMovement[];
      };
      rpt_cost_summary: {
        Args: { p_date_from: string | null; p_date_to: string | null; p_facility_id: string | null };
        Returns: RptCostSummary[];
      };
      rpt_personnel_performance: {
        Args: { p_date_from: string | null; p_date_to: string | null };
        Returns: RptPersonnelPerformance[];
      };
      rpt_kpi_mttr: {
        Args: { p_date_from: string | null; p_date_to: string | null; p_facility_id: string | null };
        Returns: RptKpiMttr[];
      };
      rpt_kpi_mtbf: {
        Args: { p_date_from: string | null; p_date_to: string | null; p_facility_id: string | null };
        Returns: RptKpiMtbf[];
      };
    };
    Enums: {
      user_role: UserRole;
      stock_movement_type: StockMovementType;
    };
    CompositeTypes: Record<string, never>;
  };
}
