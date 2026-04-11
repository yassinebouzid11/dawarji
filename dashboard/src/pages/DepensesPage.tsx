import { useState } from 'react';
import { getDepenses, createDepense, updateDepense, deleteDepense } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Table from '../components/Table';
import Modal from '../components/Modal';

const DepensesPage = () => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(5);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const { data, loading, error, refetch } = useFetch(() => getDepenses(page, limit, startDate, endDate, nameFilter), [page, limit, startDate, endDate, nameFilter]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDepense, setEditingDepense] = useState<any>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formData, setFormData] = useState({ description: '', localisation: '', amount: 0});

  const handleOpenModal = (depense?: any) => {
    if (depense) {
      setEditingDepense(depense);
      setFormData({
        description: depense.description,
        localisation: depense.localisation,
        amount: depense.amount,
      });
    } else {
      setEditingDepense(null);
      setFormData({ description: '', localisation: '', amount: 0 });
    }
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    setFormLoading(true);
    try {
      if (editingDepense) {
        console.log('Submitting update for depense:', formData);
        await updateDepense(editingDepense.id, formData);
      } else {
        await createDepense(formData); 
      }
      refetch();
      setModalOpen(false);
    } catch {
      alert('Failed to save depense');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm('Are you sure?')) {
      try {
        await deleteDepense(id);
        refetch();
      } catch {
        alert('Failed to delete depense');
      }
    }
  };
  console.log('DepensesPage render - data:', data);
  return (
    <div className="p-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Depenses</h1>
        <button
          onClick={() => handleOpenModal()}
          className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
        >
          Add Depense
        </button>
      </div>

      {error && <div className="mb-4 text-red-600">{error}</div>}

      <div className="mb-4 flex flex-col gap-4 rounded border border-gray-200 bg-gray-50 p-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <label className="flex items-center gap-2">
            <span className="text-sm font-medium">Items per page:</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(parseInt(e.target.value, 10));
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
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className="rounded bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700"
          >
            {showFilters ? 'Hide Filters' : 'Show Filters'}
          </button>
        </div>
        {showFilters && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="flex items-center gap-2">
              <span className="text-sm font-medium">From:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="rounded border px-2 py-1"
              />
            </label>
            <label className="flex items-center gap-2">
              <span className="text-sm font-medium">To:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="rounded border px-2 py-1"
              />
            </label>
            <label className="flex items-center gap-2">
              <span className="text-sm font-medium">Dépenseur:</span>
              <input
                type="text"
                value={nameFilter}
                onChange={(e) => {
                  setNameFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by name"
                className="rounded border px-2 py-1"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setNameFilter('');
                setPage(1);
              }}
              className="rounded bg-slate-200 px-3 py-2 text-sm hover:bg-slate-300"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      <Table
        data={data?.depenses || []}
        columns={[
          { key: 'transporteur.name', label: 'Dépenseur' },
          { key: 'description', label: 'Description' },
          { key: 'localisation', label: 'Localisation' },
          { key: 'amount', label: 'Amount' },
          { key: 'date', label: 'Date creation' },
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
        title={editingDepense ? 'Edit Depense' : 'Add Depense'}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        loading={formLoading}
      >
        <label className="mb-4 block">
          <span className="text-sm font-medium">Description</span>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="mt-1 w-full rounded border px-2 py-1"
            required
          />
        </label>
        <label className="mb-4 block">
          <span className="text-sm font-medium">Localisation</span>
          <input
            type="text"
            value={formData.localisation}
            onChange={(e) => setFormData({ ...formData, localisation: e.target.value })}
            className="mt-1 w-full rounded border px-2 py-1"
            required
          />
        </label>
        <label className="mb-4 block">
          <span className="text-sm font-medium">Amount</span>
          <input
            type="number"
            value={formData.amount}
            onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) })}
            className="mt-1 w-full rounded border px-2 py-1"
            required
          />
        </label>
      </Modal>
    </div>
  );
};

export default DepensesPage;

