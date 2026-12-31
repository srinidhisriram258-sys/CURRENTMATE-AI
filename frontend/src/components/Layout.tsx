import React, { useState } from 'react'
import {
  Activity,
  Calculator,
  FileText,
  LayoutDashboard,
  Menu,
  Moon,
  Sparkles,
  Sun,
  UserCheck,
  Wallet,
  X,
  Zap,
} from 'lucide-react'

export type NavTab = 'dashboard' | 'forecast' | 'calculator' | 'bills' | 'savings' | 'profile'

interface LayoutProps {
  activeTab: NavTab
  onTabChange: (tab: NavTab) => void
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  isDemoData?: boolean
  consumerName?: string
  children: React.ReactNode
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'forecast', label: 'AI Forecast', icon: Activity },
  { id: 'calculator', label: 'TN Tariff Calc', icon: Calculator },
  { id: 'bills', label: 'Bills & OCR', icon: FileText },
  { id: 'savings', label: 'Savings & Budget', icon: Wallet },
  { id: 'profile', label: 'Profile & TNPDCL', icon: UserCheck },
]

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  isDemoData,
  consumerName,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleNav = (id: NavTab) => {
    onTabChange(id)
    setMobileOpen(false)
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row relative overflow-x-hidden">
      {/* Subtle Ambient Background Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-blue-600/15 dark:bg-blue-600/20 blur-3xl" />
        <div className="absolute top-1/3 -right-32 w-80 h-80 rounded-full bg-cyan-500/10 dark:bg-cyan-400/15 blur-3xl" />
        <div className="absolute -bottom-40 left-1/3 w-96 h-96 rounded-full bg-violet-600/10 dark:bg-violet-600/15 blur-3xl" />
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:shrink-0 glass-panel border-r border-slate-200/80 dark:border-white/10 z-20 p-5 justify-between">
        <div>
          <div className="flex items-center gap-3 px-2 py-2 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 via-cyan-500 to-violet-600 flex items-center justify-center shadow-glow">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-display font-bold text-lg tracking-tight">
                CURRENTMATE <span className="gradient-text">AI</span>
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Tamil Nadu Energy Intel</p>
            </div>
          </div>

          <nav className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-glow'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-slate-200/80 dark:border-white/10">
          {isDemoData && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Demo dataset active. Calculations are labelled DEMO ESTIMATE.</span>
            </div>
          )}

          <div className="flex items-center justify-between px-2 py-1">
            <div className="truncate pr-2">
              <p className="text-xs font-semibold truncate">{consumerName || 'TN Consumer'}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">TNERC Bi-Monthly</p>
            </div>
            <button
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-xl glass-card hover:border-cyan-400/50 transition"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-blue-600" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 glass-panel border-b border-slate-200/80 dark:border-white/10 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 via-cyan-500 to-violet-600 flex items-center justify-center">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="font-display font-bold text-base">
            CURRENTMATE <span className="gradient-text">AI</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="p-2 rounded-lg glass-card"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-blue-600" />}
          </button>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Open menu"
            className="p-2 rounded-lg glass-card"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)}>
          <div
            className="w-72 h-full glass-panel p-5 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="font-display font-bold text-lg">Navigation</span>
                <button onClick={() => setMobileOpen(false)} className="p-1.5 rounded-lg glass-card">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="space-y-1.5">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon
                  const active = activeTab === item.id
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNav(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        active
                          ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/5'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  )
                })}
              </nav>
            </div>
            {isDemoData && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                Demo dataset active. Estimates labelled DEMO ESTIMATE.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 relative z-10 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
        {children}
      </main>
    </div>
  )
}
