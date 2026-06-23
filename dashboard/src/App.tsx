import { Navigate, Route, Routes } from 'react-router-dom';
import { useState } from 'react';
import { AuthProvider } from './contexts/AuthContext';
import { NotificationsProvider } from './contexts/NotificationsContext';
import { SubscriptionProvider } from './contexts/SubscriptionContext';
import Sidebar from './components/Sidebar';
import NotificationBell from './components/NotificationBell';
import SubscriptionBanner from './components/SubscriptionBanner';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardHome from './pages/DashboardHome';
import UsersPage from './pages/UsersPage';
import ClientsPage from './pages/ClientsPage';
import CommandesPage from './pages/CommandesPage';
import DepensesPage from './pages/DepensesPage';
import VentesPage from './pages/VentesPage';
import LoginPage from './pages/Login';
import ProduitsPage from './pages/ProduitsPage';
import CompaniesPage from './pages/CompaniesPage';
import AuditPage from './pages/AuditPage';
import DailySummaryPage from './pages/DailySummaryPage';
import ProfilePage from './pages/ProfilePage';
import SubscriptionsPage from './pages/SubscriptionsPage';
import CreditPage from './pages/CreditPage';
import ForecastPage from './pages/ForecastPage';

const App = () => (
  <AuthProvider>
    <div className="min-h-screen">
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute allowedRoles={['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR']} />}>
          <Route path="/*" element={<ProtectedLayout />} />
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </div>
  </AuthProvider>
);

const ProtectedLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <SubscriptionProvider>
    <NotificationsProvider>
    <div className="flex min-h-screen bg-slate-100">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex flex-col flex-1 min-w-0">

        {/* ── Mobile top navbar ── */}
        <header className="md:hidden flex items-center gap-3 px-4 py-3 bg-white border-b border-slate-100 shadow-sm sticky top-0 z-20">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
            aria-label="Open menu"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="6"  x2="21" y2="6"/>
              <line x1="3" y1="12" x2="21" y2="12"/>
              <line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>

          {/* Brand mark */}
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                 style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white"
                   strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="1" y="3" width="15" height="13" rx="2"/>
                <path d="M16 8h4l3 5v3h-7V8z"/>
                <circle cx="5.5" cy="18.5" r="2.5"/>
                <circle cx="18.5" cy="18.5" r="2.5"/>
              </svg>
            </div>
            <span className="text-sm font-bold text-slate-800 tracking-tight">Dawarji</span>
          </div>

          <div className="ml-auto">
            <NotificationBell />
          </div>
        </header>

        <SubscriptionBanner />

        {/* ── Page content ── */}
        <main className="flex-1">
          <Routes>
            <Route path="dashboard" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN','COMPANY_MANAGER','REPARTITEUR']} />}>
              <Route index element={<DashboardHome />} />
            </Route>
            <Route path="users" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN','COMPANY_MANAGER','REPARTITEUR']} />}>
              <Route index element={<UsersPage />} />
            </Route>
            <Route path="companies" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']} />}>
              <Route index element={<CompaniesPage />} />
            </Route>
            <Route path="clients" element={<ProtectedRoute allowedRoles={['COMPANY_MANAGER','REPARTITEUR']} />}>
              <Route index element={<ClientsPage />} />
            </Route>
            <Route path="commandes" element={<ProtectedRoute allowedRoles={['COMPANY_MANAGER','REPARTITEUR']} />}>
              <Route index element={<CommandesPage />} />
            </Route>
            <Route path="produits" element={<ProtectedRoute allowedRoles={['COMPANY_MANAGER','REPARTITEUR']} />}>
              <Route index element={<ProduitsPage />} />
            </Route>
            <Route path="depenses" element={<ProtectedRoute allowedRoles={['COMPANY_MANAGER','REPARTITEUR']} />}>
              <Route index element={<DepensesPage />} />
            </Route>
            <Route path="ventes" element={<ProtectedRoute allowedRoles={['COMPANY_MANAGER','REPARTITEUR']} />}>
              <Route index element={<VentesPage />} />
            </Route>
            <Route path="audit" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN','COMPANY_MANAGER']} />}>
              <Route index element={<AuditPage />} />
            </Route>
            <Route path="daily-summary" element={<ProtectedRoute allowedRoles={['COMPANY_MANAGER','REPARTITEUR','SUPER_ADMIN']} />}>
              <Route index element={<DailySummaryPage />} />
            </Route>
            <Route path="profile" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN','COMPANY_MANAGER','REPARTITEUR']} />}>
              <Route index element={<ProfilePage />} />
            </Route>
            <Route path="subscriptions" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']} />}>
              <Route index element={<SubscriptionsPage />} />
            </Route>
            <Route path="credit" element={<ProtectedRoute allowedRoles={['COMPANY_MANAGER','REPARTITEUR']} />}>
              <Route index element={<CreditPage />} />
            </Route>
            <Route path="forecast" element={<ProtectedRoute allowedRoles={['COMPANY_MANAGER']} />}>
              <Route index element={<ForecastPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>

      </div>
    </div>
    </NotificationsProvider>
    </SubscriptionProvider>
  );
};

export default App;