import React, { useEffect, useState } from 'react'
import { AlertTriangle, Calculator, Info } from 'lucide-react'
import { api } from '../api/client'
import type { BillEstimateResponse } from '../types'

export const CalculatorPage: React.FC = () => {
  const [units, setUnits] = useState('460')
  const [category, setCategory] = useState<'LT-IA-DOMESTIC' | 'LT-V-COMMERCIAL'>('LT-IA-DOMESTIC')
  const [loadKw, setLoadKw] = useState('3.0')
  const [cycleDays, setCycleDays] = useState('60')
  const [result, setResult] = useState<BillEstimateResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const calculate = async () => {
    const u = parseFloat(units)
    const kw = parseFloat(loadKw)
    const d = parseInt(cycleDays, 10)
    if (isNaN(u) || u < 0 || isNaN(kw) || kw <= 0 || isNaN(d) || d < 30) {
      setError('Enter valid units (>=0), sanctioned load (>0 kW), and cycle days (30-62).')
      return
    }
    setError(null)
    setLoading(true)
    try {
      const res = await api.estimateBill({
        units: u,
        category,
        sanctioned_load_kw: kw,
        billing_cycle_days: d,
      })
      setResult(res)
    } catch (e: any) {
      setError(e.message || 'Calculation failed')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    calculate()
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    calculate()
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
            DEMO ESTIMATE
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-600 dark:text-cyan-300 border border-blue-500/30">
            TNERC Reference Slabs
          </span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight">Tamil Nadu Tariff Bill Calculator</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Supports Domestic (LT-IA) with Tamil Nadu Government Subsidy and Commercial (LT-V) bi-monthly calculations.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="glass-card rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Tariff Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as any)}
            className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            <option value="LT-IA-DOMESTIC">LT-IA Domestic</option>
            <option value="LT-V-COMMERCIAL">LT-V Commercial</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Bi-Monthly Units (kWh)</label>
          <input
            type="number"
            step="1"
            min="0"
            value={units}
            onChange={(e) => setUnits(e.target.value)}
            required
            className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Sanctioned Load (kW)</label>
          <input
            type="number"
            step="0.5"
            min="0.5"
            value={loadKw}
            onChange={(e) => setLoadKw(e.target.value)}
            required
            className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Billing Cycle (Days)</label>
          <input
            type="number"
            min="30"
            max="62"
            value={cycleDays}
            onChange={(e) => setCycleDays(e.target.value)}
            required
            className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="py-2.5 px-4 rounded-xl text-sm font-semibold bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-glow hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2"
        >
          <Calculator className="w-4 h-4" />
          <span>{loading ? 'Calculating...' : 'Calculate'}</span>
        </button>
      </form>

      {error && <p className="text-sm text-rose-500">{error}</p>}

      {result && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-blue-500/10 border border-blue-500/30 p-4 flex items-start gap-3 text-xs sm:text-sm">
            <Info className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
            <div>
              <span>{result.disclaimer}</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400 mt-1">
                Tariff Version: <span className="font-mono">{result.tariff_version}</span> — {result.tariff_title}
              </span>
              {result.tax_source && (
                <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Electricity Tax ({result.tax_rate_percent ?? 0}%): {result.tax_source} · Effective: {result.tax_effective_date}
                </span>
              )}
            </div>
          </div>

          {result.cliff_warning && (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-start gap-3 text-sm text-amber-700 dark:text-amber-300">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{result.cliff_warning}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="glass-card rounded-2xl p-4">
              <p className="text-xs text-slate-500">Gross Energy</p>
              <p className="text-xl font-display font-bold mt-1">₹{result.energy_charges_gross_inr.toFixed(2)}</p>
            </div>
            <div className="glass-card rounded-2xl p-4">
              <p className="text-xs text-slate-500">TN Govt Subsidy</p>
              <p className="text-xl font-display font-bold mt-1 text-emerald-500">-₹{result.government_subsidy_inr.toFixed(2)}</p>
            </div>
            <div className="glass-card rounded-2xl p-4">
              <p className="text-xs text-slate-500">Fixed Charges</p>
              <p className="text-xl font-display font-bold mt-1">₹{result.fixed_charges_inr.toFixed(2)}</p>
            </div>
            <div className="glass-card rounded-2xl p-4">
              <p className="text-xs text-slate-500">Electricity Tax</p>
              <p className="text-xl font-display font-bold mt-1">₹{result.electricity_tax_inr.toFixed(2)}</p>
            </div>
            <div className="glass-card rounded-2xl p-4 border-cyan-500/40">
              <p className="text-xs text-slate-500">Estimated Total ({result.calculation_label})</p>
              <p className="text-2xl font-display font-bold mt-1 gradient-text">
                ₹{result.total_estimated_bill_inr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Avg: ₹{result.effective_rate_per_unit_inr.toFixed(2)}/unit</p>
            </div>
          </div>

          {/* Slab Breakdown Table */}
          <div className="glass-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/80 dark:border-white/10">
              <h3 className="font-display font-semibold text-base">Slab-by-Slab Breakdown</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-100/80 dark:bg-white/5 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Slab</th>
                    <th className="px-4 py-3 text-right">Units</th>
                    <th className="px-4 py-3 text-right">Approved Rate</th>
                    <th className="px-4 py-3 text-right">Subsidy/Unit</th>
                    <th className="px-4 py-3 text-right">Payable Rate</th>
                    <th className="px-4 py-3 text-right">Net Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {result.slab_breakdown.map((row) => (
                    <tr key={row.slab_label} className="hover:bg-slate-100/40 dark:hover:bg-white/5">
                      <td className="px-4 py-3 font-medium">{row.slab_label}</td>
                      <td className="px-4 py-3 text-right font-mono">{row.units_in_slab}</td>
                      <td className="px-4 py-3 text-right font-mono">₹{row.approved_rate_inr.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-500">-₹{row.subsidy_rate_inr.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right font-mono">₹{row.payable_rate_inr.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold">₹{row.net_amount_inr.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
