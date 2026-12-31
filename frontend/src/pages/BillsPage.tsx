import React, { useEffect, useState } from 'react'
import { CheckCircle2, FileText, Plus, ShieldCheck, Upload } from 'lucide-react'
import { api } from '../api/client'
import type { BillItem } from '../types'

interface BillsPageProps {
  onBillsChanged: () => void
}

export const BillsPage: React.FC<BillsPageProps> = ({ onBillsChanged }) => {
  const [bills, setBills] = useState<BillItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  // Manual bill form
  const [billNo, setBillNo] = useState('')
  const [startDate, setStartDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 60)
    return d.toISOString().slice(0, 10)
  })
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [prevReading, setPrevReading] = useState('')
  const [currReading, setCurrReading] = useState('')
  const [units, setUnits] = useState('')
  const [amount, setAmount] = useState('')

  // Upload & OCR verification
  const [uploading, setUploading] = useState(false)
  const [pendingVerify, setPendingVerify] = useState<BillItem | null>(null)

  const loadBills = async () => {
    setLoading(true)
    try {
      const list = await api.listBills()
      setBills(list)
    } catch (e: any) {
      setError(e.message || 'Failed to load bills')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadBills()
  }, [])

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setMessage(null)
    const prev = parseFloat(prevReading)
    const curr = parseFloat(currReading)
    if (isNaN(prev) || isNaN(curr) || curr < prev) {
      setError('Current meter reading must be greater than or equal to previous reading.')
      return
    }
    try {
      await api.createManualBill({
        bill_number: billNo.trim() || undefined,
        billing_period_start: startDate,
        billing_period_end: endDate,
        previous_meter_reading: prev,
        current_meter_reading: curr,
        units_consumed: units ? parseFloat(units) : undefined,
        bill_amount: amount ? parseFloat(amount) : undefined,
      })
      setBillNo('')
      setPrevReading('')
      setCurrReading('')
      setUnits('')
      setAmount('')
      setMessage('Manual bill saved to SQLite.')
      await loadBills()
      onBillsChanged()
    } catch (e: any) {
      setError(e.message || 'Failed to save manual bill')
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    setMessage(null)
    setUploading(true)
    try {
      const res = await api.uploadBill(file)
      setPendingVerify(res.bill)
      setMessage(res.message)
      await loadBills()
      onBillsChanged()
    } catch (err: any) {
      setError(err.message || 'Bill upload failed')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleVerifySave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pendingVerify) return
    setError(null)
    try {
      await api.verifyBill(pendingVerify.id, {
        bill_number: pendingVerify.bill_number,
        previous_meter_reading: pendingVerify.previous_meter_reading,
        current_meter_reading: pendingVerify.current_meter_reading,
        units_consumed: pendingVerify.units_consumed,
        bill_amount: pendingVerify.bill_amount,
        is_verified: true,
      })
      setPendingVerify(null)
      setMessage('Extracted bill fields verified and saved.')
      await loadBills()
      onBillsChanged()
    } catch (err: any) {
      setError(err.message || 'Verification failed')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight">Bills & OCR Verification</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Upload PDF, JPG, or PNG electricity bills, verify extracted fields, or record bills manually.
        </p>
      </div>

      {error && <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 p-3.5 text-sm text-rose-500">{error}</div>}
      {message && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3.5 text-sm text-emerald-500">{message}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Upload Card */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Upload className="w-5 h-5 text-cyan-400" />
            <h3 className="font-display font-semibold text-base">Upload Bill (PDF, JPG, PNG)</h3>
          </div>
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 dark:border-white/15 rounded-2xl p-8 cursor-pointer hover:border-cyan-400 transition text-center">
            <FileText className="w-10 h-10 text-cyan-400 mb-2" />
            <span className="text-sm font-medium">
              {uploading ? 'Uploading & parsing bill...' : 'Click to choose a PDF, JPG, or PNG bill'}
            </span>
            <span className="text-xs text-slate-500 mt-1">Max 10 MB · Lightweight local parser</span>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>

          {pendingVerify && (
            <form onSubmit={handleVerifySave} className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 space-y-3">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-300 text-sm font-semibold">
                <ShieldCheck className="w-4 h-4" />
                <span>Verify Extracted Bill Information</span>
              </div>
              {pendingVerify.ocr_confidence_note && (
                <p className="text-xs text-slate-600 dark:text-slate-300">{pendingVerify.ocr_confidence_note}</p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Bill Number</label>
                  <input
                    type="text"
                    value={pendingVerify.bill_number || ''}
                    onChange={(e) => setPendingVerify({ ...pendingVerify, bill_number: e.target.value })}
                    className="w-full rounded-lg bg-white dark:bg-royal-900 border border-slate-300 dark:border-white/10 px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Units (kWh)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={pendingVerify.units_consumed}
                    onChange={(e) => setPendingVerify({ ...pendingVerify, units_consumed: parseFloat(e.target.value) || 0 })}
                    className="w-full rounded-lg bg-white dark:bg-royal-900 border border-slate-300 dark:border-white/10 px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Previous Reading</label>
                  <input
                    type="number"
                    step="0.1"
                    value={pendingVerify.previous_meter_reading}
                    onChange={(e) =>
                      setPendingVerify({ ...pendingVerify, previous_meter_reading: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full rounded-lg bg-white dark:bg-royal-900 border border-slate-300 dark:border-white/10 px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Current Reading</label>
                  <input
                    type="number"
                    step="0.1"
                    value={pendingVerify.current_meter_reading}
                    onChange={(e) =>
                      setPendingVerify({ ...pendingVerify, current_meter_reading: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full rounded-lg bg-white dark:bg-royal-900 border border-slate-300 dark:border-white/10 px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] text-slate-500 mb-1">Bill Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={pendingVerify.bill_amount}
                    onChange={(e) => setPendingVerify({ ...pendingVerify, bill_amount: parseFloat(e.target.value) || 0 })}
                    className="w-full rounded-lg bg-white dark:bg-royal-900 border border-slate-300 dark:border-white/10 px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-xl text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition"
              >
                Confirm & Verify Bill
              </button>
            </form>
          )}
        </div>

        {/* Manual Bill Entry */}
        <form onSubmit={handleManualSubmit} className="glass-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-blue-500" />
            <h3 className="font-display font-semibold text-base">Manual Bill Entry</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-500 mb-1">Bill Number (Optional)</label>
              <input
                type="text"
                placeholder="e.g. TNPDCL-2026-04"
                value={billNo}
                onChange={(e) => setBillNo(e.target.value)}
                className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Period Start</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Period End</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Previous Meter Reading</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={prevReading}
                onChange={(e) => setPrevReading(e.target.value)}
                required
                className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Current Meter Reading</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={currReading}
                onChange={(e) => setCurrReading(e.target.value)}
                required
                className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Units (Auto if blank)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={units}
                onChange={(e) => setUnits(e.target.value)}
                placeholder="Auto-calculated"
                className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Bill Amount ₹ (Auto if blank)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Uses tariff engine"
                className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-glow hover:opacity-95 transition"
          >
            Save Manual Bill
          </button>
        </form>
      </div>

      {/* Bills Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between">
          <h3 className="font-display font-semibold text-base">Recorded & Uploaded Bills</h3>
          <span className="text-xs text-slate-500">{bills.length} total</span>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading bills...</div>
        ) : bills.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No bills recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100/80 dark:bg-white/5 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Bill No</th>
                  <th className="px-4 py-3">Billing Period</th>
                  <th className="px-4 py-3 text-right">Readings</th>
                  <th className="px-4 py-3 text-right">Units</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Source & Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                {bills.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-100/40 dark:hover:bg-white/5">
                    <td className="px-4 py-3 font-mono text-xs">{b.bill_number || `#${b.id}`}</td>
                    <td className="px-4 py-3 text-xs">
                      {b.billing_period_start} → {b.billing_period_end}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs">
                      {b.previous_meter_reading} → {b.current_meter_reading}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">{b.units_consumed} kWh</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">₹{b.bill_amount.toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-200 dark:bg-white/10">
                          {b.source_type}
                        </span>
                        {b.is_verified ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/15 text-emerald-500">
                            <CheckCircle2 className="w-3 h-3" /> Verified
                          </span>
                        ) : (
                          <button
                            onClick={() => setPendingVerify(b)}
                            className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/20 text-amber-500 hover:bg-amber-500/30"
                          >
                            Verify Now
                          </button>
                        )}
                        {b.is_demo && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-amber-500">
                            DEMO
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
