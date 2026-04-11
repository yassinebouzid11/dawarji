import { useState } from 'react';
import api, { getUsers, createUser, updateUser, deleteUser } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Table from '../components/Table';
import Modal from '../components/Modal';
import { useAuth } from '../contexts/AuthContext';

const UsersPage = () => {
  const { user } = useAuth();
  const { data, loading, error, refetch } = useFetch(getUsers);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(5);
  const [nameFilter, setNameFilter] = useState('');

  const roleMap: Record<string, string[]> = {
    SUPER_ADMIN: ['ADMIN'],
    ADMIN: ['REPARTITEUR', 'TRANSPORTEUR'],
    REPARTITEUR: ['TRANSPORTEUR'],
  };

  const allowedRoles = user ? roleMap[user.role] || [] : [];
  const defaultRole = allowedRoles[0] || 'TRANSPORTEUR';

  const [formData, setFormData] = useState({ name: '', email: '', password: '', role: defaultRole });

  const users = data?.users || [];

  // Filter by name
  const filteredUsers = users.filter((u: any) =>
    u.name.toLowerCase().includes(nameFilter.toLowerCase())
  );

  // Pagination
  const totalItems = filteredUsers.length;
  const totalPages = Math.ceil(totalItems / limit);

  const paginatedUsers = filteredUsers.slice(
    (page - 1) * limit,
    page * limit
  );

  const handleOpenModal = (user?: any) => {
    if (user) {
      setEditingUser(user);
      setFormData({ ...user, password: '' });
    } else {
      setEditingUser(null);
      setFormData({ name: '', email: '', password: '', role: defaultRole });
    }
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    setFormLoading(true);
    try {
      if (editingUser) {
        await updateUser(editingUser.id, formData);
      } else {
        await createUser(formData);
      }
      refetch();
      setModalOpen(false);
    } catch {
      alert('Failed to save user');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm('Are you sure?')) {
      try {
        await deleteUser(id);
        refetch();
      } catch {
        alert('Failed to delete user');
      }
    }
  };
console.log('Users data:', data);
  return (
    <div className="p-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Users Management</h1>
        {allowedRoles.length > 0 && (
          <button
            onClick={() => handleOpenModal()}
            className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
          >
            Add User
          </button>
        )}
      </div>

      {error && <div className="mb-4 text-red-600">{error}</div>}

      {!user || allowedRoles.length === 0 ? (
        <div className="rounded bg-yellow-100 p-4 text-yellow-800">
          You do not have permissions to view or create users.
        </div>
      ) : (
        <>
        <div className="mb-4 flex items-center rounded border border-gray-200 bg-gray-50 p-4">
          <div className="flex w-full justify-between items-center gap-4">
            
            <label className="flex items-center gap-2">
              <span className="text-sm font-medium">Items per page:</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(parseInt(e.target.value));
                  setPage(1);
                }}
                className="rounded border px-2 py-1"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={15}>15</option>
                <option value={20}>20</option>
              </select>
            </label>

            <label className="flex items-center gap-2">
              <span className="text-sm font-medium">Name:</span>
              <input
                type="text"
                value={nameFilter}
                onChange={(e) => {
                  setNameFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by user"
                className="rounded border px-2 py-1"
              />
              <button
                type="button"
                onClick={() => {
                  setNameFilter('');
                  setPage(1);
                }}
                className="rounded bg-slate-200 px-3 py-2 text-sm hover:bg-slate-300"
              >
                Clear
              </button>
            </label>

          </div>
        </div>
        <Table
          data={paginatedUsers}
          columns={[
            { key: 'id', label: 'ID' },
            { key: 'name', label: 'Name' },
            { key: 'email', label: 'Email' },
            { key: 'role', label: 'Role' },
          ]}
          onEdit={handleOpenModal}
          onDelete={handleDelete}
          loading={loading}
          />
          <div className="mt-4 flex items-center justify-center gap-2">
            <span className="text-sm">
              Page {page} of {totalPages || 1}
            </span>

            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="rounded border px-3 py-1 disabled:opacity-50"
            >
              Previous
            </button>

            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className="rounded border px-3 py-1 disabled:opacity-50"
            >
              Next
            </button>
          </div>
          </>
      )}

      <Modal
        open={modalOpen}
        title={editingUser ? 'Edit User' : 'Add User'}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        loading={formLoading}
      >
        <label className="mb-4 block">
          <span className="text-sm font-medium">Name</span>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="mt-1 w-full rounded border px-2 py-1"
            required
          />
        </label>
        <label className="mb-4 block">
          <span className="text-sm font-medium">Email</span>
          <input
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className="mt-1 w-full rounded border px-2 py-1"
            required
          />
        </label>
        {!editingUser && (
          <label className="mb-4 block">
            <span className="text-sm font-medium">Password</span>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="mt-1 w-full rounded border px-2 py-1"
              required
            />
          </label>
        )}
        <label className="block">
          <span className="text-sm font-medium">Role</span>
          <select
            value={formData.role}
            onChange={(e) => setFormData({ ...formData, role: e.target.value })}
            className="mt-1 w-full rounded border px-2 py-1"
            disabled={allowedRoles.length === 0}
          >
            {allowedRoles.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </label>
      </Modal>
    </div>
  );
};

export default UsersPage;


