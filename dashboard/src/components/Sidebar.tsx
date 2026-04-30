import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useEffect, useState } from 'react';
import * as api from '../services/api';

const Sidebar = () => {
  const { user, logout } = useAuth();
  const [companyName, setCompanyName] = useState<string | null>(null);

  useEffect(() => {
    if (user?.companyId) {
      api.getCompanyById(user.companyId).then(res => {
        console.log('Company data:', res.data);
        setCompanyName(res.data.company.name);
      }).catch(err => {
        console.error('Failed to fetch company:', err.response?.status, err.response?.data || err.message);
      });
    }
  }, [user?.companyId]);

  const items = [
    { path: '/dashboard', label: 'Home', roles: ['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'] },
    { path: '/companies', label: 'Companies', roles: ['SUPER_ADMIN'] },
    { path: '/users', label: 'Users', roles: ['SUPER_ADMIN', 'COMPANY_MANAGER','REPARTITEUR'] },
    { path: '/clients', label: 'Clients', roles: ['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'] },
    { path: '/commandes', label: 'Commandes', roles: ['SUPER_ADMIN','COMPANY_MANAGER', 'REPARTITEUR'] },
    { path: '/produits', label: 'Stock', roles: ['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'] },
    { path: '/depenses', label: 'Depenses', roles: ['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'] },
  ];

  if (!user) return null;

  return (
    <aside className="w-64 min-h-screen bg-white border-r border-slate-200 p-4">
      <div className="mb-8">
        <p className="text-sm text-slate-500">Logged in as</p>
        <p className="font-semibold text-lg">{user.name}</p>
        <p className="text-xs uppercase text-slate-500">{user.role}</p>
        {companyName && (
          <p className="text-xs text-slate-600 mt-2">
            <span className="font-medium">Company:</span> {companyName}
          </p>
        )}
      </div>
      <nav className="space-y-2">
        {items
          .filter((item) => item.roles.includes(user.role))
          .map((item) => (
            <Link key={item.path} to={item.path} className="block rounded-lg px-3 py-2 hover:bg-slate-100">
              {item.label}
            </Link>
          ))}
      </nav>
      <button
        onClick={logout}
        className="mt-8 w-full rounded-lg bg-red-600 px-3 py-2 text-white hover:bg-red-700"
      >
        Logout
      </button>
    </aside>
  );
};

export default Sidebar;
