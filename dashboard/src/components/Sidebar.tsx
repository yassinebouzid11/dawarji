import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const Sidebar = () => {
  const { user, logout } = useAuth();

  const items = [
    { path: '/dashboard', label: 'Home', roles: ['SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'] },
    { path: '/users', label: 'Users', roles: ['SUPER_ADMIN', 'ADMIN','REPARTITEUR'] },
    { path: '/clients', label: 'Clients', roles: ['SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'] },
    { path: '/commandes', label: 'Commandes', roles: ['SUPER_ADMIN','ADMIN', 'REPARTITEUR'] },
    { path: '/produits', label: 'Stock', roles: ['SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'] },
    { path: '/depenses', label: 'Depenses', roles: ['SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'] },
  ];

  if (!user) return null;

  return (
    <aside className="w-64 min-h-screen bg-white border-r border-slate-200 p-4">
      <div className="mb-8">
        <p className="text-sm text-slate-500">Logged in as</p>
        <p className="font-semibold text-lg">{user.name}</p>
        <p className="text-xs uppercase text-slate-500">{user.role}</p>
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
