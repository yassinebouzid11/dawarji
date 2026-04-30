import { useState } from 'react';
import { getCommandes, createCommande, updateCommande, deleteCommande, getClients, getUsers, getProduits } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Table from '../components/Table';
import Modal from '../components/Modal';

const CommandesPage = () => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(5);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [transporteurFilter, setTransporteurFilter] = useState('');
  const { data: commandesData, loading, error, refetch } = useFetch(() => getCommandes(page, limit, startDate, endDate, clientFilter, transporteurFilter), [page, limit, startDate, endDate, clientFilter, transporteurFilter]);
  const { data: clientsData } = useFetch(getClients);
  const { data: usersData } = useFetch(getUsers);
  const { data: produitsData } = useFetch(() => getProduits(1, 10000));
  const [modalOpen, setModalOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [editingCommande, setEditingCommande] = useState<any>(null);
  const [detailsCommande, setDetailsCommande] = useState<any>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [produitSearches, setProduitSearches] = useState<{ [key: number]: string }>({});
  const [openDropdowns, setOpenDropdowns] = useState<{ [key: number]: boolean }>({});
  const [clientSearch, setClientSearch] = useState('');
  const [transporteurSearch, setTransporteurSearch] = useState('');
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [transporteurDropdownOpen, setTransporteurDropdownOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [formData, setFormData] = useState({ clientId: '', transporteurId: '', produits: [] as { produitId: number; quantity: number }[], description: '', status: 'pending' });

  const clients = clientsData?.clients || [];
  const transporteurs = usersData?.users?.filter((u: any) => u.role === 'TRANSPORTEUR') || [];
  const produits = produitsData?.produits || [];

  const filteredClients = clients.filter((client: any) =>
    client.name.toLowerCase().includes(clientSearch.toLowerCase())
  );
  const filteredTransporteurs = transporteurs.filter((user: any) =>
    user.name.toLowerCase().includes(transporteurSearch.toLowerCase())
  );

  const handleOpenModal = (commande?: any) => {
    if (commande) {
      setEditingCommande(commande);
      setFormData({
        clientId: commande.clientId,
        transporteurId: commande.transporteurId,
        produits: commande.commandeProduits?.map((cp: any) => ({ produitId: cp.produitId, quantity: cp.quantity })) || [],
        description: commande.description || '',
        status: commande.status,
      });
    } else {
      setEditingCommande(null);
      setFormData({ clientId: '', transporteurId: '', produits: [], description: '', status: 'pending' });
    }
    setModalOpen(true); 
  };

  const handleSubmit = async () => {
    setFormLoading(true);
    try {
      const data = {
        clientId: parseInt(formData.clientId),
        transporteurId: parseInt(formData.transporteurId),
        produits: formData.produits,
        description: formData.description,
        status: formData.status,
      };
      if (editingCommande) {
        await updateCommande(editingCommande.id, data);
      } else {
        await createCommande(data);
      }
      refetch();
      setModalOpen(false);
    } catch {
      alert('Failed to save commande');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDetails = (commande: any) => {
    setDetailsCommande(commande);
    setDetailsOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (confirm('Are you sure?')) {
      try {
        await deleteCommande(id);
        refetch();
      } catch {
        alert('Failed to delete commande');
      }
    }
  };

  return (
    <div className="p-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Commandes</h1>
        <button
          onClick={() => handleOpenModal()}
          className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
        >
          Add Commande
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
            className="rounded bg-blue-500 px-3 py-2 text-sm text-white hover:bg-blue-600"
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
              <span className="text-sm font-medium">Client:</span>
              <div className="relative">
                <input
                  type="text"
                  value={clientFilter}
                  onChange={(e) => {
                    setClientFilter(e.target.value);
                    setClientSearch(e.target.value);
                    setClientDropdownOpen(true);
                    setPage(1);
                  }}
                  onFocus={() => setClientDropdownOpen(true)}
                  onBlur={() => setTimeout(() => setClientDropdownOpen(false), 100)}
                  placeholder="Search by client"
                  className="rounded border px-2 py-1"
                />
                {clientDropdownOpen && (
                  <div className="absolute top-full left-0 right-0 z-10 mt-1 max-h-40 overflow-y-auto rounded border bg-white shadow-lg">
                    {filteredClients.length > 0 ? (
                      filteredClients.map((client: any) => (
                        <button
                          key={client.id}
                          type="button"
                          onClick={() => {
                            setClientFilter(client.name);
                            setClientSearch(client.name);
                            setClientDropdownOpen(false);
                            setPage(1);
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-blue-100"
                        >
                          {client.name}
                        </button>
                      ))
                    ) : (
                      <div className="px-3 py-2 text-gray-500">No clients found</div>
                    )}
                  </div>
                )}
              </div>
            </label>
            <label className="flex items-center gap-2">
              <span className="text-sm font-medium">Transporteur:</span>
              <div className="relative">
                <input
                  type="text"
                  value={transporteurFilter}
                  onChange={(e) => {
                    setTransporteurFilter(e.target.value);
                    setTransporteurSearch(e.target.value);
                    setTransporteurDropdownOpen(true);
                    setPage(1);
                  }}
                  onFocus={() => setTransporteurDropdownOpen(true)}
                  onBlur={() => setTimeout(() => setTransporteurDropdownOpen(false), 100)}
                  placeholder="Search by transporteur"
                  className="rounded border px-2 py-1"
                />
                {transporteurDropdownOpen && (
                  <div className="absolute top-full left-0 right-0 z-10 mt-1 max-h-40 overflow-y-auto rounded border bg-white shadow-lg">
                    {filteredTransporteurs.length > 0 ? (
                      filteredTransporteurs.map((user: any) => (
                        <button
                          key={user.id}
                          type="button"
                          onClick={() => {
                            setTransporteurFilter(user.name);
                            setTransporteurSearch(user.name);
                            setTransporteurDropdownOpen(false);
                            setPage(1);
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-blue-100"
                        >
                          {user.name}
                        </button>
                      ))
                    ) : (
                      <div className="px-3 py-2 text-gray-500">No transporteurs found</div>
                    )}
                  </div>
                )}
              </div>
            </label>
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setClientFilter('');
                setTransporteurFilter('');
                setClientSearch('');
                setTransporteurSearch('');
                setClientDropdownOpen(false);
                setTransporteurDropdownOpen(false);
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
        data={commandesData?.commandes || []}
        columns={[
          { key: 'client.name', label: 'Client' },
          { key: 'date', label: 'Date' },
          { key: 'transporteur.name', label: 'Transporteur' },
          { key: 'status', label: 'Status' },
          { key: 'totalPrice', label: 'Total Prix DT' },
          { key: 'description', label: 'Description' },
        ]}
        onDetails={handleDetails}
        onEdit={handleOpenModal}
        onDelete={handleDelete}
        loading={loading}
      />

      <div className="mt-4 flex items-center justify-center gap-2">
        <span className="text-sm">
          Page {commandesData?.pagination?.page || 1} of {commandesData?.pagination?.pages || 1}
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
          disabled={page >= (commandesData?.pagination?.pages || 1)}
          className="rounded border px-3 py-1 disabled:opacity-50"
        >
          Next
        </button>
      </div>

      <Modal
        open={modalOpen}
        title={editingCommande ? 'Edit Commande' : 'Add Commande'}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        loading={formLoading}
      >
        <label className="mb-4 block">
          <span className="text-sm font-medium">Client</span>
          <select
            value={formData.clientId}
            onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
            className="mt-1 w-full rounded border px-2 py-1"
            required
          >
            <option value="">Select Client</option>
            {clients.map((client: any) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </select>
        </label>
        <label className="mb-4 block">
          <span className="text-sm font-medium">Transporteur</span>
          <select
            value={formData.transporteurId}
            onChange={(e) => setFormData({ ...formData, transporteurId: e.target.value })}
            className="mt-1 w-full rounded border px-2 py-1"
            required
          >
            <option value="">Select Transporteur</option>
            {transporteurs.map((user: any) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
        </label>
        <label className="mb-4 block">
          <span className="text-sm font-medium">Produits</span>
          <div className="space-y-2">
            {formData.produits.map((item, index) => {
              const selectedProduit = produits.find((p: any) => p.id === item.produitId);
              const searchQuery = produitSearches[index] || '';
              const filteredProduits = produits.filter((p: any) =>
                p.productName.toLowerCase().includes(searchQuery.toLowerCase())
              );
              const isDropdownOpen = openDropdowns[index];

              return (
                <div key={index} className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      placeholder="Search produit..."
                      value={selectedProduit ? `${selectedProduit.productName} (${selectedProduit.unitPrice} DT)` : searchQuery}
                      onChange={(e) => {
                        setProduitSearches({ ...produitSearches, [index]: e.target.value });
                        setOpenDropdowns({ ...openDropdowns, [index]: true });
                      }}
                      onFocus={() => setOpenDropdowns({ ...openDropdowns, [index]: true })}
                      className="w-full rounded border px-2 py-1"
                      required
                    />
                    {isDropdownOpen && (
                      <div className="absolute top-full left-0 right-0 z-10 mt-1 max-h-40 overflow-y-auto rounded border bg-white shadow-lg">
                        {filteredProduits.length > 0 ? (
                          filteredProduits.map((produit: any) => (
                            <button
                              key={produit.id}
                              type="button"
                              onClick={() => {
                                const newProduits = [...formData.produits];
                                newProduits[index].produitId = produit.id;
                                setFormData({ ...formData, produits: newProduits });
                                setProduitSearches({ ...produitSearches, [index]: '' });
                                setOpenDropdowns({ ...openDropdowns, [index]: false });
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-blue-100"
                            >
                              {produit.productName} ({produit.unitPrice} DT)
                            </button>
                          ))
                        ) : (
                          <div className="px-3 py-2 text-gray-500">No products found</div>
                        )}
                      </div>
                    )}
                  </div>
                  <input
                    type="number"
                    value={item.quantity}
                    onChange={(e) => {
                      const newProduits = [...formData.produits];
                      newProduits[index].quantity = parseInt(e.target.value) || 1;
                      setFormData({ ...formData, produits: newProduits });
                    }}
                    className="w-20 rounded border px-2 py-1"
                    min={1}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const newProduits = formData.produits.filter((_, i) => i !== index);
                      setFormData({ ...formData, produits: newProduits });
                    }}
                    className="rounded bg-red-500 px-2 py-1 text-white hover:bg-red-600"
                  >
                    Remove
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => setFormData({ ...formData, produits: [...formData.produits, { produitId: 0, quantity: 1 }] })}
              className="rounded bg-green-500 px-4 py-2 text-white hover:bg-green-600"
            >
              Add Produit
            </button>
          </div>
        </label>
        <label className="mb-4 block">
          <span className="text-sm font-medium">Description</span>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="mt-1 w-full rounded border px-2 py-1"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Status</span>
          <select
            value={formData.status}
            onChange={(e) => setFormData({ ...formData, status: e.target.value })}
            className="mt-1 w-full rounded border px-2 py-1"
          >
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
      </Modal>
      <Modal
        open={detailsOpen}
        title="Commande Details"
        onClose={() => setDetailsOpen(false)}
        hideFooter
      >
        <div className="space-y-3 text-sm">
          <div>
            <strong>Client:</strong> {detailsCommande?.client?.name || '-'}
          </div>
          <div>
            <strong>Transporteur:</strong> {detailsCommande?.transporteur?.name || '-'}
          </div>
          <div>
            <strong>Status:</strong> {detailsCommande?.status || '-'}
          </div>
          <div>
            <strong>Total Prix en DT:</strong> {detailsCommande?.totalPrice ?? '-'} DT
          </div>
          <div>
            <strong>Description:</strong> {detailsCommande?.description || '-'}
          </div>
          <div>
            <strong>Date creation:</strong> {detailsCommande?.date ? new Date(detailsCommande.date).toLocaleDateString() : '-'}
          </div>
          <div>
            <strong>Produits:</strong>
            <div className="mt-2 space-y-2 rounded border border-slate-200 p-3">
              {detailsCommande?.commandeProduits?.length > 0 ? (
                detailsCommande.commandeProduits.map((item: any) => (
                  <div key={item.id} className="rounded border border-slate-100 bg-slate-50 p-3">
                    <div><strong>Nom:</strong> {item.produit?.productName || '-'}</div>
                    <div><strong>Prix unitaire:</strong> {item.produit?.unitPrice ?? '-'} DT</div>
                    <div><strong>Quantité:</strong> {item.quantity}</div>
                    <div><strong>Total prix:</strong> {((item.produit?.unitPrice ?? 0) * item.quantity).toFixed(3)} DT</div>
                  </div>
                ))
              ) : (
                <div className="text-slate-500">No produits added.</div>
              )}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default CommandesPage;

