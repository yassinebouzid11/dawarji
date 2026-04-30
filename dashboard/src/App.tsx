import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import Sidebar from './components/Sidebar';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardHome from './pages/DashboardHome';
import UsersPage from './pages/UsersPage';
import ClientsPage from './pages/ClientsPage';
import CommandesPage from './pages/CommandesPage';
import DepensesPage from './pages/DepensesPage';
import LoginPage from './pages/Login';
import ProduitsPage from './pages/ProduitsPage';
import CompaniesPage from './pages/CompaniesPage';

const App = () => {
  return (
    <AuthProvider>
      <div className="min-h-screen">
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route element={<ProtectedRoute allowedRoles={['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR']} />}>
            <Route path="/*" element={<ProtectedLayout />} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </div>
    </AuthProvider>
  );
};

const ProtectedLayout = () => (
  <div className="flex min-h-screen">
    <Sidebar />
    <main className="flex-1 bg-slate-100">
      <Routes>
        <Route path="dashboard" element={<DashboardHome />} />
        <Route
          path="users"
          element={<ProtectedRoute allowedRoles={['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR']} />}
        >
          <Route index element={<UsersPage />} />
        </Route>
        <Route
          path="companies"
          element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']} />}
        >
          <Route index element={<CompaniesPage />} />
        </Route>
        <Route
          path="clients"
          element={<ProtectedRoute allowedRoles={['COMPANY_MANAGER', 'REPARTITEUR']} />}
        >
          <Route index element={<ClientsPage />} />
        </Route>
        <Route
          path="commandes"
          element={<ProtectedRoute allowedRoles={['COMPANY_MANAGER', 'REPARTITEUR']} />}
        >
          <Route index element={<CommandesPage />} />
        </Route>
        <Route
          path="produits"
          element={<ProtectedRoute allowedRoles={['COMPANY_MANAGER', 'REPARTITEUR']} />}
        >
          <Route index element={<ProduitsPage />} />
        </Route>
        <Route
          path="depenses"
          element={<ProtectedRoute allowedRoles={['COMPANY_MANAGER', 'REPARTITEUR']} />}
        >
          <Route index element={<DepensesPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </main>
  </div>
);

export default App;
