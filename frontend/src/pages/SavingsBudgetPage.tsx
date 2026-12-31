import React, { useEffect, useState } from 'react'
import { AlertTriangle, Bell, CheckCircle2, Lightbulb, Wallet } from 'lucide-react'
import { api } from '../api/client'
import type { BudgetStatus, SavingsResponse } from '../types'

interface SavingsBudgetPageProps {
  onBudgetUpdated: () => void
}

export const SavingsBudgetPage: React.FC<SavingsBudgetPageProps> = ({ onBudgetUpdated }) => {
  const [savings, setSavings] = useState<SavingsResponse | null>(null)
  const [budget, setBudget] = useState<BudgetStatus | null>(null)
  const [budgetAmt, setBudgetAmt] = useState('1750')
  const [unitThresh, setUnitThresh] = useState('480')
  const [alertPct, setAlertPct] = useState('80')
  const [alertsEnabled, setAlertsEnabled] = useState(true)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const loadData = async () => {
    setLoading(true)
    try {
      const [s, b] = await Promise.all([api.getSavings(), api.getBudget()])
      setSavings(s)
      setBudget(b)
      setBudgetAmt(String(b.budget_amount_inr))
      setUnitThresh(String(b.unit_threshold))
      setAlertPct(String(b.alert_at_percent))
      setAlertsEnabled(b.alerts_enabled)
    } catch (e: any) {
      setErr(e.message || 'Failed to load savings & budget')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr(null)
    setMsg(null)
    setSaving(true)
    try {
      const updated = await api.upsertBudget({
        cycle_label: 'Current Bimonthly Cycle',
        budget_amount_inr: parseFloat(budgetAmt),
        unit_threshold: parseFloat(unitThresh),
        alert_at_percent: parseFloat(alertPct),
        alerts_enabled: alertsEnabled,
      })
      setBudget(updated)
      setMsg('Budget & alert thresholds updated.')
      onBudgetUpdated()
    } catch (e: any) {
      setErr(e.message || 'Failed to save budget')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading AI Savings & Budget...</div>
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight">AI Savings Advisor & Budget Alerts</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Actionable Tamil Nadu tariff optimization, high-consumption detection, and overspending alerts.
        </p>
      </div>

      {err && <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 p-3 text-sm text-rose-500">{err}</div>}
      {msg && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-sm text-emerald-500">{msg}</div>}

      {/* Budget Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form onSubmit={handleSaveBudget} className="glass-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Wallet className="w-5 h-5 text-cyan-400" />
            <h3 className="font-display font-semibold text-base">Configure Budget Alerts</h3>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Bi-Monthly Budget (₹)</label>
            <input
              type="number"
              min="100"
              step="50"
              value={budgetAmt}
              onChange={(e) => setBudgetAmt(e.target.value)}
              required
              className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Unit Threshold Alert (kWh)</label>
            <input
              type="number"
              min="50"
              step="10"
              value={unitThresh}
              onChange={(e) => setUnitThresh(e.target.value)}
              required
              className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Warn at % of Budget</label>
            <input
              type="number"
              min="10"
              max="100"
              value={alertPct}
              onChange={(e) => setAlertPct(e.target.value)}
              required
              className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={alertsEnabled}
              onChange={(e) => setAlertsEnabled(e.target.checked)}
              className="rounded border-slate-400"
            />
            <span>Enable overspending & threshold alerts</span>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-glow hover:opacity-95 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Update Budget'}
          </button>
        </form>

        {budget && (
          <div className="lg:col-span-2 glass-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-blue-500" />
                <h3 className="font-display font-semibold text-base">Live Budget & Threshold Status</h3>
              </div>
              <span className="text-xs font-mono text-slate-500">
                Projected: ₹{budget.projected_spend_inr.toFixed(0)} / ₹{budget.budget_amount_inr.toFixed(0)}
              </span>
            </div>
            <div className="w-full h-3.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  budget.status === 'overspending'
                    ? 'bg-rose-500'
                    : budget.status === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-cyan-500'
                }`}
                style={{ width: `${Math.min(100, budget.projected_budget_percent)}%` }}
              />
            </div>
            {budget.alerts.length === 0 ? (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-sm text-emerald-600 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>You are currently within your budget and unit threshold.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {budget.alerts.map((a, i) => (
                  <div key={i} className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 flex items-start gap-2.5 text-sm">
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">{a.title}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{a.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* AI Savings Advisor */}
      {savings && (
        <div className="space-y-4">
          <div className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shrink-0">
                <Lightbulb className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-semibold text-lg">
                  {savings.high_consumption_detected ? 'High Consumption Pattern Detected' : 'Optimization Opportunities'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Projected: {savings.projected_cycle_units.toFixed(0)} kWh
                  {savings.previous_cycle_units != null ? ` vs Previous: ${savings.previous_cycle_units} kWh` : ''} · Daily avg:{' '}
                  {savings.current_daily_avg_units.toFixed(2)} kWh/day
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-slate-500">Total Potential Bi-Monthly Savings</p>
              <p className="text-2xl font-display font-bold text-emerald-500">
                ₹{savings.total_potential_bimonthly_savings_inr.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-slate-500">~{savings.total_potential_units_saved} kWh / cycle</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savings.recommendations.map((rec) => (
              <div key={rec.id} className="glass-card rounded-2xl p-5 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-600 dark:text-cyan-300">
                      {rec.category}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        rec.priority === 'high'
                          ? 'bg-rose-500/15 text-rose-500'
                          : rec.priority === 'medium'
                          ? 'bg-amber-500/15 text-amber-500'
                          : 'bg-emerald-500/15 text-emerald-500'
                      }`}
                    >
                      {rec.priority} priority
                    </span>
                  </div>
                  <h4 className="font-display font-semibold text-base">{rec.title}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{rec.description}</p>
                  <ul className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc list-inside">
                    {rec.action_steps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-xs">
                  <span>Est. {rec.estimated_monthly_units_saved} kWh/mo saved</span>
                  <span className="font-bold text-emerald-500">Save ~₹{rec.estimated_bimonthly_savings_inr}/cycle</span>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500">{savings.disclaimer}</p>
        </div>
      )}
    </div>
  )
}
