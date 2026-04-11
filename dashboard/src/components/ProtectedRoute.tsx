import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import type { UserRole } from '../types';

interface ProtectedProps {
  allowedRoles: UserRole[];
}

const ProtectedRoute = ({ allowedRoles }: ProtectedProps) => {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <div className="p-8">
        <h1 className="text-2xl font-semibold">Access Denied</h1>
        <p className="mt-2 text-slate-600">Your account does not have the required permissions.</p>
      </div>
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;
