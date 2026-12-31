import { useEffect, useState } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { api } from './api/client'
import { Layout, type NavTab } from './components/Layout'
import { BillsPage } from './pages/BillsPage'
import { CalculatorPage } from './pages/CalculatorPage'
import { DashboardPage } from './pages/DashboardPage'
import { ForecastPage } from './pages/ForecastPage'
import { ProfilePage } from './pages/ProfilePage'
import { SavingsBudgetPage } from './pages/SavingsBudgetPage'
import type { DashboardData } from './types'

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard')
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }, [theme])

  const fetchDashboard = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.getDashboard()
      setDashboard(data)
    } catch (e: any) {
      setError(e.message || 'Unable to connect to CURRENTMATE AI backend.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboard()
  }, [])

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      theme={theme}
      onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      isDemoData={dashboard?.is_demo_data}
      consumerName={dashboard?.consumer?.name}
    >
      {activeTab === 'dashboard' && (
        <>
          {loading && !dashboard ? (
            <div className="glass-card rounded-2xl p-12 flex flex-col items-center justify-center gap-3">
              <RefreshCw className="w-6 h-6 animate-spin text-cyan-400" />
              <p className="text-sm text-slate-500">Loading CURRENTMATE AI dashboard...</p>
            </div>
          ) : error && !dashboard ? (
            <div className="glass-card rounded-2xl p-8 flex flex-col items-center text-center gap-3">
              <AlertCircle className="w-8 h-8 text-rose-500" />
              <h3 className="font-display font-semibold text-lg">Backend Connection Error</h3>
              <p className="text-sm text-slate-500 max-w-md">{error}</p>
              <button
                onClick={fetchDashboard}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-blue-600 text-white"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            dashboard && (
              <DashboardPage
                data={dashboard}
                onRefresh={fetchDashboard}
                onNavigateCalculator={() => setActiveTab('calculator')}
                onNavigateBills={() => setActiveTab('bills')}
              />
            )
          )}
        </>
      )}

      {activeTab === 'forecast' && <ForecastPage />}
      {activeTab === 'calculator' && <CalculatorPage />}
      {activeTab === 'bills' && <BillsPage onBillsChanged={fetchDashboard} />}
      {activeTab === 'savings' && <SavingsBudgetPage onBudgetUpdated={fetchDashboard} />}
      {activeTab === 'profile' && <ProfilePage onProfileUpdated={fetchDashboard} />}
    </Layout>
  )
}
