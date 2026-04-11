import { useState } from 'react';
import { getClients, createClient, updateClient, deleteClient } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Table from '../components/Table';
import Modal from '../components/Modal';

const ClientsPage = () => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(5);
  const [nameFilter, setNameFilter] = useState('');
  const { data, loading, error, refetch } = useFetch(() => getClients(page, limit, nameFilter), [page, limit, nameFilter]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<any>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', address: '' });

  const handleOpenModal = (client?: any) => {
    if (client) {
      setEditingClient(client);
      setFormData(client);
    } else {
      setEditingClient(null);
      setFormData({ name: '', email: '', phone: '', address: '' });
    }
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    setFormLoading(true);
    try {
      if (editingClient) {
        await updateClient(editingClient.id, formData);
      } else {
        await createClient(formData);
      }
      refetch();
      setModalOpen(false);
    } catch {
      alert('Failed to save client');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm('Are you sure?')) {
      try {
        await deleteClient(id);
        refetch();
      } catch {
        alert('Failed to delete client');
      }
    }
  };

  return (
    <div className="p-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Clients Management</h1>
        <button
          onClick={() => handleOpenModal()}
          className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
        >
          Add Client
        </button>
      </div>

      {error && <div className="mb-4 text-red-600">{error}</div>}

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
              placeholder="Search by client"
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
        data={data?.clients || []}
        columns={[
          { key: 'name', label: 'Name' },
          { key: 'email', label: 'Email' },
          { key: 'address', label: 'Address' },
          { key: 'phone', label: 'Phone' },
        ]}
        onEdit={handleOpenModal}
        onDelete={handleDelete}
        loading={loading}
      />

      <div className="mt-4 flex items-center justify-center gap-2">
        <span className="text-sm">
          Page {data?.pagination?.page || 1} of {data?.pagination?.pages || 1}
        </span>
        <button
          onClick={() => setPage(Math.max(1, page - 1))}
          disabled={page === 1}
          className="rounded border px-3 py-1 disabled:opacity-50"
        >
          Previous
        </button>
        <button
          onClick={() => setPage(page + 1)}
          disabled={page >= (data?.pagination?.pages || 1)}
          className="rounded border px-3 py-1 disabled:opacity-50"
        >
          Next
        </button>
      </div>

      <Modal
        open={modalOpen}
        title={editingClient ? 'Edit Client' : 'Add Client'}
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
          />
        </label>
        <label className="mb-4 block">
          <span className="text-sm font-medium">Phone</span>
          <input
            type="tel"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            className="mt-1 w-full rounded border px-2 py-1"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Address</span>
          <input
            type="text"
            value={formData.address}
            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            className="mt-1 w-full rounded border px-2 py-1"
          />
        </label>
      </Modal>
    </div>
  );
};

export default ClientsPage;

