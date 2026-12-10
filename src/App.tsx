import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthProvider'
import { LoginPage } from './auth/LoginPage'
import { Layout } from './components/Layout'
import { ErrorText, Loading } from './components/ui'
import { Splash } from './components/Splash'
import { CreateFarmPage } from './farm/CreateFarmPage'
import { FarmChooser } from './farm/FarmChooser'
import { useFarm } from './farm/FarmProvider'
import { RecordFormPage } from './features/crops/RecordFormPage'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { LandDetailPage } from './features/land/LandDetailPage'
import { LandPage } from './features/land/LandPage'
import { MapImportPage } from './features/land/MapImportPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { TasksPage } from './features/tasks/TasksPage'
import { TaskDayPage } from './features/tasks/TaskDayPage'
import { WeatherPage } from './features/weather/WeatherPage'
import { GroupPage } from './features/livestock/GroupPage'
import { LivestockFormPage } from './features/livestock/LivestockForms'
import { LivestockPage } from './features/livestock/LivestockPage'
import { MenuPage } from './features/menu/MenuPage'
import { GrazingPage } from './features/grazing/GrazingPage'
import { PayrollPage } from './features/payroll/PayrollPage'
import { PayRunPage } from './features/payroll/PayRunPage'
import { BankPage } from './features/bank/BankPage'
import { QuickReceiptPage } from './features/receipts/QuickReceiptPage'
import { InventoryPage } from './features/inventory/InventoryPage'
import { ItemPage } from './features/inventory/ItemPage'
import { StockTakePage } from './features/inventory/StockTakePage'
import { TotalsPage } from './features/inventory/TotalsPage'
import { VehiclePage, VehiclesPage } from './features/vehicles/VehiclesPage'
import { PinsPage } from './features/map/PinsPage'
import { PlantCheckPage } from './features/plants/PlantCheckPage'
import { PlantChecksPage } from './features/plants/PlantChecks'
import { WaterPage } from './features/water/WaterPage'
import { ExportPage } from './features/export/ExportPage'
import { TaxPage } from './features/tax/TaxPage'
import { HelpGuidePage, HelpPage } from './features/help/HelpPage'
import { TeamPage } from './features/team/TeamPage'
import { StaffPage } from './features/team/StaffPage'
import { ChatList, ChatThread } from './features/team/ChatPage'

// Charts are large, so the reports load only when opened.
const OutlookPage = lazy(() => import('./features/outlook/OutlookPage').then((m) => ({ default: m.OutlookPage })))
const TracePage = lazy(() => import('./features/land/TracePage').then((m) => ({ default: m.TracePage })))
const MapAlignPage = lazy(() => import('./features/land/MapAlignPage').then((m) => ({ default: m.MapAlignPage })))
const BudgetPage = lazy(() => import('./features/budget/BudgetPage').then((m) => ({ default: m.BudgetPage })))
const RainPage = lazy(() => import('./features/rain/RainPage').then((m) => ({ default: m.RainPage })))
const ReportsPage = lazy(() => import('./features/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })))
import { CustomerFormPage } from './features/sales/CustomerFormPage'
import { InvoiceFormPage } from './features/sales/InvoiceFormPage'
import { InvoicePage } from './features/sales/InvoicePage'
import { SalesPage } from './features/sales/SalesPage'
import { FeedbackPage } from './features/feedback/FeedbackPage'

// The map library is large, so it loads only when the map is opened.
const MapPage = lazy(() => import('./features/map/MapPage').then((m) => ({ default: m.MapPage })))

export default function App() {
  const { session, loading } = useAuth()
  const { farm, farms, needsChoice, loading: farmLoading, error, refresh, realRole } = useFarm()
  // Welcome screen for about 2 seconds each time the app opens.
  const [welcomed, setWelcomed] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setWelcomed(true), 2000)
    return () => window.clearTimeout(timer)
  }, [])

  if (!welcomed || loading || farmLoading) return <Splash />
  if (!session) return <LoginPage />
  // Don't offer "set up a farm" just because the farm could not be loaded (e.g. no signal).
  if (error && !farm) {
    return (
      <div className="page narrow stack">
        <ErrorText error={error} />
        <button className="btn primary" onClick={refresh}>↻</button>
      </div>
    )
  }
  if (farms.length === 0) return <CreateFarmPage />
  if (needsChoice || !farm) return <BrowserRouter><FarmChooser /></BrowserRouter>
  // A farm made ready for its owners but not set up yet: the first owner to log in sets it up.
  if (!farm.setup_completed_at && realRole === 'owner') return <CreateFarmPage existing={farm} />

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="map" element={<Suspense fallback={<Loading />}><MapPage /></Suspense>} />
          <Route path="land" element={<LandPage />} />
          <Route path="land/import" element={<MapImportPage />} />
          <Route path="land/trace" element={<Suspense fallback={<Loading />}><TracePage /></Suspense>} />
          <Route path="land/align" element={<Suspense fallback={<Loading />}><MapAlignPage /></Suspense>} />
          <Route path="land/:kind/:id" element={<LandDetailPage />} />
          <Route path="land/field/:id/record/:type/:recordId?" element={<RecordFormPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="tasks/:date" element={<TaskDayPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="settings/:section" element={<SettingsPage />} />
          <Route path="weather" element={<WeatherPage />} />
          <Route path="farms" element={<FarmChooser inApp />} />
          <Route path="menu" element={<MenuPage />} />
          <Route path="grazing" element={<GrazingPage />} />
          <Route path="reports" element={<Suspense fallback={<Loading />}><ReportsPage /></Suspense>} />
          <Route path="budget" element={<Suspense fallback={<Loading />}><BudgetPage /></Suspense>} />
          <Route path="outlook" element={<Suspense fallback={<Loading />}><OutlookPage /></Suspense>} />
          <Route path="rain" element={<Suspense fallback={<Loading />}><RainPage /></Suspense>} />
          <Route path="vehicles" element={<VehiclesPage />} />
          <Route path="vehicles/:id" element={<VehiclePage />} />
          <Route path="pins" element={<PinsPage />} />
          <Route path="water" element={<WaterPage />} />
          <Route path="plant-check" element={<PlantCheckPage />} />
          <Route path="plant-check/history" element={<PlantChecksPage />} />
          <Route path="export" element={<ExportPage />} />
          <Route path="tax" element={<TaxPage />} />
          <Route path="help" element={<HelpPage />} />
          <Route path="help/:id" element={<HelpGuidePage />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="team/staff/:id" element={<StaffPage />} />
          <Route path="chat" element={<ChatList />} />
          <Route path="chat/:peer" element={<ChatThread />} />
          <Route path="receipt" element={<QuickReceiptPage />} />
          <Route path="payroll" element={<PayrollPage />} />
          <Route path="payroll/:id" element={<PayRunPage />} />
          <Route path="bank" element={<BankPage />} />
          <Route path="feedback" element={<FeedbackPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="inventory/item/:id" element={<ItemPage />} />
          <Route path="inventory/stock-take" element={<StockTakePage />} />
          <Route path="inventory/totals" element={<TotalsPage />} />
          <Route path="sales" element={<SalesPage />} />
          <Route path="sales/new" element={<InvoiceFormPage />} />
          <Route path="sales/invoice/:id" element={<InvoicePage />} />
          <Route path="sales/invoice/:id/edit" element={<InvoiceFormPage />} />
          <Route path="sales/customer/:id" element={<CustomerFormPage />} />
          <Route path="livestock" element={<LivestockPage />} />
          <Route path="livestock/new" element={<LivestockFormPage kind="new" />} />
          <Route path="livestock/group/:id" element={<GroupPage />} />
          <Route path="livestock/group/:id/:kind/:recordId?" element={<LivestockFormPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
