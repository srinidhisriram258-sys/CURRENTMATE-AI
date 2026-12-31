export interface ConsumerProfile {
  id: number
  name: string
  service_connection_number: string
  mobile_number: string
  email?: string | null
  category: 'LT-IA-DOMESTIC' | 'LT-V-COMMERCIAL' | string
  sanctioned_load_kw: number
  location: string
  district: string
  billing_cycle_days: number
  is_demo: boolean
  auth_note?: string
}

export interface SlabLineItem {
  slab_label: string
  units_in_slab: number
  approved_rate_inr: number
  subsidy_rate_inr: number
  payable_rate_inr: number
  gross_amount_inr: number
  subsidy_amount_inr: number
  net_amount_inr: number
}

export interface BillEstimateResponse {
  units: number
  category: string
  tariff_version: string
  tariff_title: string
  calculation_label: string
  is_official_verified: boolean
  disclaimer: string
  energy_charges_gross_inr: number
  government_subsidy_inr: number
  energy_charges_net_inr: number
  fixed_charges_inr: number
  electricity_tax_inr: number
  tax_rate_percent?: number
  tax_source?: string
  tax_effective_date?: string
  total_estimated_bill_inr: number
  effective_rate_per_unit_inr: number
  cliff_warning?: string | null
  slab_breakdown: SlabLineItem[]
}

export interface ForecastResponse {
  cycle_start: string
  cycle_end: string
  days_elapsed: number
  days_remaining: number
  total_cycle_days: number
  units_so_far: number
  daily_average_units: number
  predicted_cycle_units: number
  previous_cycle_units?: number | null
  delta_vs_previous_percent?: number | null
  estimated_bill: BillEstimateResponse
  algorithm_name: string
  explanation: string
  methodology_steps: string[]
  disclaimer: string
}

export interface BudgetStatus {
  cycle_label: string
  budget_amount_inr: number
  unit_threshold: number
  alert_at_percent: number
  alerts_enabled: boolean
  current_estimated_spend_inr: number
  projected_spend_inr: number
  budget_used_percent: number
  projected_budget_percent: number
  current_units: number
  projected_units: number
  status: 'on_track' | 'warning' | 'overspending'
  alerts: Array<{ severity: string; title: string; message: string }>
  is_demo: boolean
}

export interface DashboardData {
  is_demo_data: boolean
  consumer: {
    id: number
    name: string
    service_connection_number: string
    category: string
    location: string
    sanctioned_load_kw: number
    billing_cycle_days: number
  }
  kpis: {
    units_consumed_so_far: number
    predicted_cycle_units: number
    estimated_bill_inr: number
    daily_average_units: number
    previous_bill_units?: number | null
    previous_bill_amount_inr?: number | null
    delta_vs_previous_percent?: number | null
    days_elapsed: number
    days_remaining: number
    calculation_label: string
  }
  forecast: ForecastResponse
  budget: BudgetStatus
  usage_chart: Array<{ date: string; units: number; source: string }>
  bill_comparison_chart: Array<{ period: string; units: number; amount: number; is_demo: boolean }>
  insights: Array<{ id: string; title: string; detail: string; badge: string }>
  provider_status: {
    active_mode: string
    providers: Array<Record<string, any>>
  }
}

export interface BillItem {
  id: number
  bill_number?: string | null
  billing_period_start: string
  billing_period_end: string
  previous_meter_reading: number
  current_meter_reading: number
  units_consumed: number
  bill_amount: number
  subsidy_amount: number
  fixed_charges: number
  electricity_tax: number
  source_type: string
  file_name?: string | null
  ocr_raw_text?: string | null
  ocr_confidence_note?: string | null
  is_verified: boolean
  is_demo: boolean
  created_at: string
}

export interface SavingsRecommendation {
  id: string
  title: string
  category: string
  priority: 'high' | 'medium' | 'low'
  description: string
  estimated_monthly_units_saved: number
  estimated_bimonthly_savings_inr: number
  action_steps: string[]
}

export interface SavingsResponse {
  high_consumption_detected: boolean
  current_daily_avg_units: number
  projected_cycle_units: number
  previous_cycle_units?: number | null
  total_potential_bimonthly_savings_inr: number
  total_potential_units_saved: number
  recommendations: SavingsRecommendation[]
  disclaimer: string
}

export interface UsageRecord {
  id: number
  record_date: string
  previous_reading?: number | null
  current_reading?: number | null
  units_consumed: number
  source: string
  notes?: string | null
  is_demo: boolean
  created_at: string
}
