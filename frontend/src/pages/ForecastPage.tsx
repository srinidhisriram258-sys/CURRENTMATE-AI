import React, { useEffect, useState } from 'react'
import { Activity, AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react'
import { api } from '../api/client'
import type { ForecastResponse } from '../types'

export const ForecastPage: React.FC = () => {
  const [forecast, setForecast] = useState<ForecastResponse | null>(null)
  const [overrideUnits, setOverrideUnits] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const runForecast = async (customUnits?: number) => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.runForecast(
        customUnits !== undefined ? { current_cycle_units: customUnits } : {}
      )
      setForecast(res)
    } catch (e: any) {
      setError(e.message || 'Failed to compute forecast')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    runForecast()
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (overrideUnits.trim() === '') {
      runForecast()
      return
    }
    const val = parseFloat(overrideUnits)
    if (isNaN(val) || val < 0) {
      setError('Please enter a valid non-negative kWh value.')
      return
    }
    runForecast(val)
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight">AI Usage Forecast</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Transparent daily-average forecasting algorithm — every step and assumption is shown clearly without invented accuracy claims.
        </p>
      </div>

      {/* Simulation Controls */}
      <form onSubmit={handleSubmit} className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row items-stretch sm:items-end gap-4">
        <div className="flex-1">
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            Override Units Consumed So Far (Optional, kWh)
          </label>
          <input
            type="number"
            step="0.1"
            min="0"
            placeholder="Leave blank to use recorded SQLite usage entries"
            value={overrideUnits}
            onChange={(e) => setOverrideUnits(e.target.value)}
            className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-glow hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Calculating...' : 'Run Forecast'}</span>
        </button>
      </form>

      {error && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 p-4 text-sm text-rose-500 flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {forecast && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Daily Average</p>
              <p className="text-2xl font-display font-bold mt-1">{forecast.daily_average_units.toFixed(2)} kWh/day</p>
              <p className="text-xs text-slate-500 mt-1">{forecast.days_elapsed} of {forecast.total_cycle_days} days elapsed</p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Units So Far</p>
              <p className="text-2xl font-display font-bold mt-1">{forecast.units_so_far.toFixed(1)} kWh</p>
              <p className="text-xs text-slate-500 mt-1">{forecast.days_remaining} days remaining in cycle</p>
            </div>
            <div className="glass-card rounded-2xl p-5 border-cyan-500/30">
              <p className="text-xs text-slate-500 dark:text-slate-400">Predicted Cycle Total</p>
              <p className="text-2xl font-display font-bold mt-1 gradient-text">{forecast.predicted_cycle_units.toFixed(1)} kWh</p>
              <p className="text-xs text-slate-500 mt-1">
                {forecast.previous_cycle_units != null && forecast.delta_vs_previous_percent != null
                  ? `Prev bill: ${forecast.previous_cycle_units} kWh (${forecast.delta_vs_previous_percent > 0 ? '+' : ''}${forecast.delta_vs_previous_percent}%)`
                  : forecast.previous_cycle_units != null
                  ? `Prev bill: ${forecast.previous_cycle_units} kWh`
                  : 'No previous bill comparison'}
              </p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-slate-400">Projected Bill</p>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-300">
                  {forecast.estimated_bill.calculation_label}
                </span>
              </div>
              <p className="text-2xl font-display font-bold mt-1">
                ₹{forecast.estimated_bill.total_estimated_bill_inr.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-slate-500 mt-1">Subsidy: ₹{forecast.estimated_bill.government_subsidy_inr.toFixed(2)}</p>
            </div>
          </div>

          {forecast.estimated_bill.cliff_warning && (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 text-sm text-amber-700 dark:text-amber-300">
              <strong>500-Unit Subsidy Cliff Alert:</strong> {forecast.estimated_bill.cliff_warning}
            </div>
          )}

          <div className="glass-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-cyan-400" />
              <h3 className="font-display font-semibold text-lg">How This Prediction Was Calculated</h3>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{forecast.explanation}</p>
            <div className="space-y-2 pt-2">
              {forecast.methodology_steps.map((step, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-sm bg-slate-100/70 dark:bg-white/5 rounded-xl px-3.5 py-2.5">
                  <CheckCircle2 className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
                  <span className="font-mono text-xs sm:text-sm">{step}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">{forecast.disclaimer}</p>
          </div>
        </>
      )}
    </div>
  )
}
