import { useAuth } from '../contexts/AuthContext';

const DashboardHome = () => {
  const { user } = useAuth();

  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold">Welcome, {user?.name || 'User'}!</h1>
      <p className="mt-2 text-slate-600">You are signed in as <span className="font-semibold">{user?.role}</span>.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl bg-white p-5 shadow">
          <h2 className="text-lg font-semibold">Quick Stats</h2>
          <p className="mt-2 text-slate-500">Use API endpoints and role permissions to display metrics here.</p>
        </div>
        <div className="rounded-xl bg-white p-5 shadow">
          <h2 className="text-lg font-semibold">Tasks</h2>
          <p className="mt-2 text-slate-500">Create tasks based on role-specific workflows.</p>
        </div>
        <div className="rounded-xl bg-white p-5 shadow">
          <h2 className="text-lg font-semibold">Notifications</h2>
          <p className="mt-2 text-slate-500">Real-time updates coming soon.</p>
        </div>
      </div>
    </div>
  );
};

export default DashboardHome;
