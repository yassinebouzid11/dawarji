import { useState } from 'react';
import { getCompanies, createCompany, updateCompany, deleteCompany } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Table from '../components/Table';
import Modal from '../components/Modal';
import { useAuth } from '../contexts/AuthContext';

const CompaniesPage = () => {
  const { user } = useAuth();
  const { data, loading, error, refetch } = useFetch(getCompanies);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<any>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(5);
  const [nameFilter, setNameFilter] = useState('');

  const [formData, setFormData] = useState({ name: '', email: '', phone: '', address: '' });

  const companies = data?.companies || [];

  // Filter by name
  const filteredCompanies = companies.filter((c: any) =>
    c.name.toLowerCase().includes(nameFilter.toLowerCase())
  );

  // Pagination
  const totalItems = filteredCompanies.length;
  const totalPages = Math.ceil(totalItems / limit);

  const paginatedCompanies = filteredCompanies.slice(
    (page - 1) * limit,
    page * limit
  );

  const handleOpenModal = (company?: any) => {
    if (company) {
      setEditingCompany(company);
      setFormData({ name: company.name, email: company.email, phone: company.phone || '', address: company.address || '' });
    } else {
      setEditingCompany(null);
      setFormData({ name: '', email: '', phone: '', address: '' });
    }
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    setFormLoading(true);
    try {
      if (editingCompany) {
        await updateCompany(editingCompany.id, formData);
      } else {
        await createCompany(formData);
      }
      refetch();
      setModalOpen(false);
    } catch {
      alert('Failed to save company');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm('Are you sure you want to delete this company? All associated data will be deleted.')) {
      try {
        await deleteCompany(id);
        refetch();
      } catch {
        alert('Failed to delete company');
      }
    }
  };

  // Check if user is SUPER_ADMIN
  if (user?.role !== 'SUPER_ADMIN') {
    return (
      <div className="p-8">
        <div className="rounded bg-yellow-100 p-4 text-yellow-800">
          You do not have permissions to manage companies.
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Companies Management</h1>
        <button
          onClick={() => handleOpenModal()}
          className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
        >
          Add Company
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
              placeholder="Search by company name"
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
        data={paginatedCompanies}
        columns={[
          { key: 'id', label: 'ID' },
          { key: 'name', label: 'Company Name' },
          { key: 'email', label: 'Email' },
          { key: 'phone', label: 'Phone' },
          { key: 'address', label: 'Address' },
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

      <Modal
        open={modalOpen}
        title={editingCompany ? 'Edit Company' : 'Add Company'}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        loading={formLoading}
      >
        <label className="mb-4 block">
          <span className="text-sm font-medium">Company Name</span>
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
          <textarea
            value={formData.address}
            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            className="mt-1 w-full rounded border px-2 py-1"
            rows={3}
          />
        </label>
      </Modal>
    </div>
  );
};

export default CompaniesPage;
