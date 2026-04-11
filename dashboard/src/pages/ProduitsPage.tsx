import { useMemo, useState } from 'react';
import { getProduits, createProduit, updateProduit, deleteProduit } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Table from '../components/Table';
import Modal from '../components/Modal';

const ProduitsPage = () => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(5);
  const [nameFilter, setNameFilter] = useState('');
  const stableFilters = useMemo(() => ({ page, limit, nameFilter }), [page, limit, nameFilter]);
  const { data, loading, error, refetch } = useFetch(() => getProduits(stableFilters.page, stableFilters.limit, stableFilters.nameFilter), [stableFilters]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduit, setEditingProduit] = useState<any>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formData, setFormData] = useState({ productName: '', quantity: 0, unitPrice: 0, description: '' });
 
  const handleOpenModal = (produit?: any) => {
    if (produit) {
      setEditingProduit(produit);
      setFormData({
        productName: produit.productName || '',
        quantity: produit.quantity || 0,
        unitPrice: produit.unitPrice || 0,
        description: produit.description || '',
      });
    } else {
      setEditingProduit(null);
      setFormData({ productName: '', quantity: 0, unitPrice: 0, description: '' });
    }
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    setFormLoading(true);
    try {
      if (editingProduit) {
        await updateProduit(editingProduit.id, formData);
      } else {
        await createProduit(formData);
      }
      refetch();
      setModalOpen(false);
    } catch {
      alert('Failed to save produit');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm('Are you sure?')) {
      try {
        await deleteProduit(id);
        refetch();
      } catch {
        alert('Failed to delete produit');
      }
    }
  };

  return (
    <div className="p-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Produits</h1>
        <button
          onClick={() => handleOpenModal()}
          className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
        >
          Add Produit
        </button>
      </div>

      {error && <div className="mb-4 text-red-600">{error}</div>}

      <div className="mb-4 flex flex-col gap-4 rounded border border-gray-200 bg-gray-50 p-4 md:flex-row md:items-center">
        <div className="flex flex-col w-full justify-between gap-3 sm:flex-row sm:items-center">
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
          <label className="flex items-center gap-2">
            <span className="text-sm font-medium">Name:</span>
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
        data={data?.produits || []}
        columns={[
          { key: 'productName', label: 'Name' },
          { key: 'quantity', label: 'Quantity' },
          { key: 'unitPrice', label: 'Unit Price' },
          { key: 'createdAt', label: 'Date ajout' },
          { key: 'description', label: 'Description' },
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
        title={editingProduit ? 'Edit Produit' : 'Add Produit'}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        loading={formLoading}
      >
        <label className="mb-4 block">
          <span className="text-sm font-medium">Name</span>
          <input
            type="text"
            value={formData.productName}
            onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
            className="mt-1 w-full rounded border px-2 py-1"
            required
          />
        </label>
        <label className="mb-4 block">
          <span className="text-sm font-medium">Quantity</span>
          <input
            type="number"
            value={formData.quantity}
            onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value, 10) || 0 })}
            className="mt-1 w-full rounded border px-2 py-1"
            min={0}
          />
        </label>
        <label className="mb-4 block">
          <span className="text-sm font-medium">Unit Price</span>
          <input
            type="number"
            value={formData.unitPrice}
            onChange={(e) => setFormData({ ...formData, unitPrice: parseFloat(e.target.value) || 0 })}
            className="mt-1 w-full rounded border px-2 py-1"
            min={0}
            step="0.01"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Description</span>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="mt-1 w-full rounded border px-2 py-1"
          />
        </label>
      </Modal>
    </div>
  );
};

export default ProduitsPage;
