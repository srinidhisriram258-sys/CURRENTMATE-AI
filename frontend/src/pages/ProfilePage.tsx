import React, { useEffect, useState } from 'react'
import { KeyRound, LogOut, Shield, Server, UserCheck } from 'lucide-react'
import { api, getStoredToken, setStoredToken } from '../api/client'
import type { ConsumerProfile } from '../types'

interface ProfilePageProps {
  onProfileUpdated: () => void
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ onProfileUpdated }) => {
  const [profile, setProfile] = useState<ConsumerProfile | null>(null)
  const [providers, setProviders] = useState<Array<Record<string, any>>>([])
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [identifier, setIdentifier] = useState('demo@currentmate.in')
  const [password, setPassword] = useState('DemoUser@2026')
  const [regForm, setRegForm] = useState({
    name: '',
    service_connection_number: '',
    mobile_number: '',
    email: '',
    password: '',
    category: 'LT-IA-DOMESTIC',
    sanctioned_load_kw: '2.0',
    location: 'Chennai, Tamil Nadu',
    district: 'Chennai',
    billing_cycle_days: '60',
  })
  const [hasToken, setHasToken] = useState(Boolean(getStoredToken()))
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const loadAll = async () => {
    try {
      const [p, prov] = await Promise.all([api.getProfile(), api.getTnpdclStatus()])
      setProfile(p)
      setProviders(prov.providers || [])
    } catch (e: any) {
      setErr(e.message || 'Failed to load profile')
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return
    setErr(null)
    setMsg(null)
    try {
      const updated = await api.updateProfile({
        name: profile.name,
        mobile_number: profile.mobile_number,
        category: profile.category,
        sanctioned_load_kw: profile.sanctioned_load_kw,
        location: profile.location,
        district: profile.district,
        billing_cycle_days: profile.billing_cycle_days,
      })
      setProfile(updated)
      setMsg('Consumer profile updated.')
      onProfileUpdated()
    } catch (e: any) {
      setErr(e.message || 'Failed to update profile')
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr(null)
    setMsg(null)
    try {
      const res = await api.login(identifier, password)
      setStoredToken(res.access_token)
      setHasToken(true)
      setProfile(res.consumer)
      setMsg(`Signed in securely as ${res.consumer.name}.`)
      onProfileUpdated()
    } catch (e: any) {
      setErr(e.message || 'Login failed')
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr(null)
    setMsg(null)
    try {
      const res = await api.register({
        ...regForm,
        sanctioned_load_kw: parseFloat(regForm.sanctioned_load_kw),
        billing_cycle_days: parseInt(regForm.billing_cycle_days, 10),
      })
      setStoredToken(res.access_token)
      setHasToken(true)
      setProfile(res.consumer)
      setMsg('Account created and signed in securely.')
      onProfileUpdated()
    } catch (e: any) {
      setErr(e.message || 'Registration failed')
    }
  }

  const handleLogout = () => {
    setStoredToken(null)
    setHasToken(false)
    setMsg('Signed out. Reverted to demo evaluation session.')
    loadAll()
    onProfileUpdated()
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight">Consumer Profile & TNPDCL Architecture</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Manage your Tamil Nadu consumer details, secure password authentication, and data provider status.
        </p>
      </div>

      {err && <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 p-3 text-sm text-rose-500">{err}</div>}
      {msg && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-sm text-emerald-500">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Consumer Profile Form */}
        {profile && (
          <form onSubmit={handleSaveProfile} className="glass-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-cyan-400" />
                <h3 className="font-display font-semibold text-base">Consumer Profile</h3>
              </div>
              {profile.is_demo && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-amber-500">
                  DEMO ACCOUNT
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Consumer Name</label>
                <input
                  type="text"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  required
                  className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Service Connection Number</label>
                <input
                  type="text"
                  value={profile.service_connection_number}
                  disabled
                  className="w-full rounded-xl bg-slate-200/70 dark:bg-white/5 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm font-mono opacity-80"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Registered Mobile</label>
                <input
                  type="text"
                  value={profile.mobile_number}
                  onChange={(e) => setProfile({ ...profile, mobile_number: e.target.value })}
                  required
                  className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Category</label>
                <select
                  value={profile.category}
                  onChange={(e) => setProfile({ ...profile, category: e.target.value })}
                  className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
                >
                  <option value="LT-IA-DOMESTIC">LT-IA-DOMESTIC</option>
                  <option value="LT-V-COMMERCIAL">LT-V-COMMERCIAL</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Location</label>
                <input
                  type="text"
                  value={profile.location}
                  onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                  required
                  className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Billing Cycle (Days)</label>
                <input
                  type="number"
                  min="30"
                  max="62"
                  value={profile.billing_cycle_days}
                  onChange={(e) => setProfile({ ...profile, billing_cycle_days: parseInt(e.target.value, 10) || 60 })}
                  className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-glow hover:opacity-95"
            >
              Save Profile Changes
            </button>
          </form>
        )}

        {/* Secure Auth Card */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-violet-400" />
              <h3 className="font-display font-semibold text-base">Secure Authentication</h3>
            </div>
            {hasToken && (
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-500 hover:underline"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Accounts are protected with PBKDF2-SHA256 password hashing and HMAC-SHA256 bearer tokens. Service connection numbers alone are never accepted for login.
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`flex-1 py-2 rounded-xl text-xs font-semibold ${
                authMode === 'login' ? 'bg-blue-600 text-white' : 'bg-slate-200 dark:bg-white/5'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('register')}
              className={`flex-1 py-2 rounded-xl text-xs font-semibold ${
                authMode === 'register' ? 'bg-blue-600 text-white' : 'bg-slate-200 dark:bg-white/5'
              }`}
            >
              Create Account
            </button>
          </div>

          {authMode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Email or Mobile</label>
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                  className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl text-sm font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90"
              >
                Sign In with Password
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Full Name"
                value={regForm.name}
                onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                required
                className="rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Service Conn. No"
                value={regForm.service_connection_number}
                onChange={(e) => setRegForm({ ...regForm, service_connection_number: e.target.value })}
                required
                className="rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Mobile Number"
                value={regForm.mobile_number}
                onChange={(e) => setRegForm({ ...regForm, mobile_number: e.target.value })}
                required
                className="rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
              />
              <input
                type="email"
                placeholder="Email"
                value={regForm.email}
                onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                required
                className="rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
              />
              <input
                type="password"
                placeholder="Password (min 6 chars)"
                value={regForm.password}
                onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                required
                minLength={6}
                className="sm:col-span-2 rounded-xl bg-slate-100 dark:bg-royal-800 border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="sm:col-span-2 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-blue-600 to-violet-600 text-white"
              >
                Register Consumer Account
              </button>
            </form>
          )}
        </div>
      </div>

      {/* TNPDCL Provider Architecture */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Server className="w-5 h-5 text-cyan-400" />
          <h3 className="font-display font-semibold text-base">TNPDCL Data Provider Architecture</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {providers.map((p) => (
            <div key={p.provider_id} className="rounded-xl bg-slate-100/70 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">{p.name}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                    p.status === 'active'
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : 'bg-slate-500/15 text-slate-500 dark:text-slate-300'
                  }`}
                >
                  {p.status}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{p.description || p.compliance_note}</p>
              {p.provider_id === 'tnpdcl_authorized_api' && (
                <div className="flex items-center gap-1.5 text-[11px] text-cyan-600 dark:text-cyan-300 pt-1">
                  <Shield className="w-3.5 h-3.5" />
                  <span>No portal scraping · No CAPTCHA bypass · Authorized API ready</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
