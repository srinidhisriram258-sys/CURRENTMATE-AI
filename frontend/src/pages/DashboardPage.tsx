import React, { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  AlertTriangle,
  ArrowUpRight,
  Bolt,
  Calendar,
  IndianRupee,
  PlusCircle,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { api } from '../api/client'
import type { DashboardData } from '../types'

interface DashboardPageProps {
  data: DashboardData
  onRefresh: () => void
  onNavigateCalculator: () => void
  onNavigateBills: () => void
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  data,
  onRefresh,
  onNavigateCalculator,
  onNavigateBills,
}) => {
  const [unitsInput, setUnitsInput] = useState('')
  const [dateInput, setDateInput] = useState(new Date().toISOString().slice(0, 10))
  const [notesInput, setNotesInput] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const handleQuickUsage = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr(null)
    setMsg(null)
    const val = parseFloat(unitsInput)
    if (isNaN(val) || val < 0) {
      setErr('Enter a valid non-negative kWh value.')
      return
    }
    setSubmitting(true)
    try {
      await api.addUsage({
        record_date: dateInput,
        units_consumed: val,
        notes: notesInput.trim() || 'Dashboard quick entry',
      })
      setUnitsInput('')
      setNotesInput('')
      setMsg(`Logged ${val} kWh for ${dateInput}.`)
      onRefresh()
    } catch (e: any) {
      setErr(e.message || 'Failed to log usage.')
    } finally {
      setSubmitting(false)
    }
  }

  const { kpis, budget, usage_chart, bill_comparison_chart, insights } = data
  const budgetBarWidth = Math.min(100, Math.max(0, budget.projected_budget_percent))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30">
              {data.consumer.category}
            </span>
            {data.is_demo_data && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                DEMO DATA
              </span>
            )}
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30">
              {kpis.calculation_label}
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight">
            Energy Command Center
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Service No: <span className="font-mono">{data.consumer.service_connection_number}</span> · {data.consumer.location}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={onNavigateCalculator}
            className="px-4 py-2 rounded-xl text-sm font-medium glass-card hover:border-cyan-400/50 transition flex items-center gap-1.5"
          >
            <span>Slab Calculator</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
          <button
            onClick={onNavigateBills}
            className="px-4 py-2 rounded-xl text-sm font-medium bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-glow hover:opacity-95 transition flex items-center gap-1.5"
          >
            <span>Upload Bill</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Units Consumed (Cycle)',
            value: `${kpis.units_consumed_so_far.toFixed(1)} kWh`,
            sub: `${kpis.days_elapsed} days elapsed · ${kpis.days_remaining} left`,
            icon: Bolt,
            accent: 'from-blue-500 to-cyan-400',
          },
          {
            label: 'Predicted Cycle Usage',
            value: `${kpis.predicted_cycle_units.toFixed(1)} kWh`,
            sub:
              kpis.delta_vs_previous_percent != null
                ? `${kpis.delta_vs_previous_percent > 0 ? '+' : ''}${kpis.delta_vs_previous_percent}% vs previous bill`
                : 'Linear daily-average projection',
            icon: TrendingUp,
            accent: 'from-cyan-500 to-violet-500',
          },
          {
            label: `Estimated Bill (${kpis.calculation_label})`,
            value: `₹${kpis.estimated_bill_inr.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
            sub:
              kpis.previous_bill_amount_inr != null
                ? `Prev bill: ₹${kpis.previous_bill_amount_inr.toFixed(0)} (${kpis.previous_bill_units} kWh)`
                : 'TNERC reference tariff',
            icon: IndianRupee,
            accent: 'from-violet-500 to-blue-500',
          },
          {
            label: 'Daily Average',
            value: `${kpis.daily_average_units.toFixed(2)} kWh/day`,
            sub: `Sanctioned load: ${data.consumer.sanctioned_load_kw} kW`,
            icon: Calendar,
            accent: 'from-emerald-500 to-cyan-500',
          },
        ].map((card, i) => {
          const Icon = card.icon
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="glass-card rounded-2xl p-5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</span>
                <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${card.accent} flex items-center justify-center text-white shadow-sm`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <div className="text-2xl font-display font-bold tracking-tight">{card.value}</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{card.sub}</p>
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* Budget Progress & Alerts Banner */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="font-display font-semibold text-base">Bi-Monthly Budget Tracking</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Projected spend: ₹{budget.projected_spend_inr.toFixed(0)} of ₹{budget.budget_amount_inr.toFixed(0)} budget ({budget.projected_budget_percent}%)
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold w-fit ${
              budget.status === 'overspending'
                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30'
                : budget.status === 'warning'
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
            }`}
          >
            {budget.status === 'overspending' ? 'Overspending Risk' : budget.status === 'warning' ? 'Threshold Warning' : 'On Track'}
          </span>
        </div>
        <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              budget.status === 'overspending'
                ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                : budget.status === 'warning'
                ? 'bg-gradient-to-r from-blue-500 to-amber-500'
                : 'bg-gradient-to-r from-blue-600 via-cyan-400 to-emerald-400'
            }`}
            style={{ width: `${budgetBarWidth}%` }}
          />
        </div>
        {budget.alerts.length > 0 && (
          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
            {budget.alerts.map((a, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-xs"
              >
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">{a.title}: </span>
                  <span className="text-slate-600 dark:text-slate-300">{a.message}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-semibold text-base">Daily Consumption Trend</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Recent daily kWh readings in active cycle</p>
            </div>
          </div>
          {usage_chart.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              No usage records yet. Log your first reading below.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={usage_chart}>
                  <defs>
                    <linearGradient id="usageGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => String(v).slice(5)} />
                  <YAxis tick={{ fontSize: 11 }} unit=" kWh" width={55} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#070B18',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="units" stroke="#38BDF8" strokeWidth={2.5} fill="url(#usageGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-5">
          <h3 className="font-display font-semibold text-base mb-1">Previous Bills Comparison</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Bi-monthly kWh vs ₹ amount</p>
          {bill_comparison_chart.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              No historical bills recorded yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bill_comparison_chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} width={42} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#070B18',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="units" name="Units (kWh)" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* AI Insights + Quick Log Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 glass-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <h3 className="font-display font-semibold text-base">AI & Tariff Insights</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {insights.map((item) => (
              <div key={item.id} className="rounded-xl bg-slate-100/70 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 p-3.5">
                <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-500/15 text-blue-600 dark:text-cyan-300 mb-2">
                  {item.badge}
                </span>
                <h4 className="font-semibold text-sm mb-1">{item.title}</h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleQuickUsage} className="glass-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-blue-500" />
            <h3 className="font-display font-semibold text-base">Log Daily Usage</h3>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Date</label>
            <input
              type="date"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              required
              className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Units Consumed (kWh)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              placeholder="e.g. 8.5"
              value={unitsInput}
              onChange={(e) => setUnitsInput(e.target.value)}
              required
              className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Note (optional)</label>
            <input
              type="text"
              placeholder="e.g. AC used 6 hrs"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          {err && <p className="text-xs text-rose-500">{err}</p>}
          {msg && <p className="text-xs text-emerald-500">{msg}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-glow hover:opacity-95 disabled:opacity-50 transition"
          >
            {submitting ? 'Saving...' : 'Save Usage Entry'}
          </button>
        </form>
      </div>
    </div>
  )
}
