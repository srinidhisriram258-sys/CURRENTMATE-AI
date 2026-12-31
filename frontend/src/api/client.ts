import type {
  BillEstimateResponse,
  BillItem,
  BudgetStatus,
  ConsumerProfile,
  DashboardData,
  ForecastResponse,
  SavingsResponse,
  UsageRecord,
} from '../types'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'
const TOKEN_KEY = 'currentmate_auth_token'

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken()
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  }
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json'
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      const err = await res.json()
      detail = err.detail || detail
    } catch {
      // ignore parse failure
    }
    throw new Error(detail)
  }
  return res.json() as Promise<T>
}

export const api = {
  health: () => request<{ status: string; app: string; database: string }>('/health'),
  getDashboard: () => request<DashboardData>('/dashboard'),
  getUsageHistory: (limit = 30) => request<UsageRecord[]>(`/usage/history?limit=${limit}`),
  addUsage: (payload: {
    record_date: string
    previous_reading?: number
    current_reading?: number
    units_consumed?: number
    notes?: string
  }) =>
    request<UsageRecord>('/usage', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  runForecast: (payload: { cycle_start?: string; cycle_end?: string; current_cycle_units?: number } = {}) =>
    request<ForecastResponse>('/usage/forecast', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  estimateBill: (payload: {
    units: number
    category: string
    sanctioned_load_kw: number
    billing_cycle_days: number
  }) =>
    request<BillEstimateResponse>('/bills/estimate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listBills: () => request<BillItem[]>('/bills'),
  createManualBill: (payload: {
    bill_number?: string
    billing_period_start: string
    billing_period_end: string
    previous_meter_reading: number
    current_meter_reading: number
    units_consumed?: number
    bill_amount?: number
  }) =>
    request<BillItem>('/bills/manual', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  uploadBill: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<{
      bill: BillItem
      extracted_fields: Record<string, any>
      verification_required: boolean
      message: string
    }>('/bills/upload', {
      method: 'POST',
      body: form,
    })
  },
  verifyBill: (billId: number, payload: Partial<BillItem>) =>
    request<BillItem>(`/bills/${billId}/verify`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getSavings: () => request<SavingsResponse>('/savings/recommendations'),
  getBudget: () => request<BudgetStatus>('/budget'),
  upsertBudget: (payload: {
    cycle_label: string
    budget_amount_inr: number
    unit_threshold: number
    alert_at_percent: number
    alerts_enabled: boolean
  }) =>
    request<BudgetStatus>('/budget', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getProfile: () => request<ConsumerProfile>('/consumer/profile'),
  updateProfile: (payload: Partial<ConsumerProfile>) =>
    request<ConsumerProfile>('/consumer/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  login: (identifier: string, password: string) =>
    request<{ access_token: string; consumer: ConsumerProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),
  register: (payload: {
    name: string
    service_connection_number: string
    mobile_number: string
    email: string
    password: string
    category: string
    sanctioned_load_kw: number
    location: string
    district: string
    billing_cycle_days: number
  }) =>
    request<{ access_token: string; consumer: ConsumerProfile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getTnpdclStatus: () => request<{ active_mode: string; providers: Array<Record<string, any>> }>('/providers/tnpdcl/status'),
}
