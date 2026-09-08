import { useEffect, useRef, useState } from 'react';
import { getClients, createClient, updateClient, deleteClient } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Table from '../components/Table';
import Modal from '../components/Modal';
import Toast from '../components/Toast';
import Pagination from '../components/Pagination';
import MapPicker from '../components/MapPicker';
import { diff } from '../utils/diff';
import { useTranslation } from '../i18n/LanguageProvider';
import { EMAIL_RE, errorFieldCls } from '../utils/validation';
import FieldError from '../components/FieldError';


const inputCls = `w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50
  text-sm text-slate-800 outline-none transition
  focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 focus:bg-white
  placeholder:text-slate-400`;

const labelCls = 'block text-xs font-medium text-slate-500 mb-1.5';


const Avatar = ({ name }: { name: string }) => {
  const initials = name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const colors = ['bg-indigo-100 text-indigo-600','bg-violet-100 text-violet-600',
                  'bg-pink-100 text-pink-600','bg-amber-100 text-amber-600',
                  'bg-emerald-100 text-emerald-600'];
  const color = colors[name.charCodeAt(0) % colors.length];
  return (
    <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 ${color}`}>
      {initials}
    </div>
  );
};


const ClientsPage = () => {
  const { t } = useTranslation();
  const [page, setPage]             = useState(1);
  const [limit, setLimit]           = useState(10);
  const [search, setSearch]         = useState('');
  const [modalOpen, setModalOpen]   = useState(false);
  const [editingClient, setEditing] = useState<any>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<any>(null);
  const [unpaidCredit, setUnpaidCredit] = useState<number | null>(null);
  type FormData = {
    name: string; email: string; phone: string; address: string;
    latitude: number | null; longitude: number | null;
  };
  const emptyForm: FormData = { name: '', email: '', phone: '', address: '', latitude: null, longitude: null };
  const [formData, setFormData]     = useState<FormData>(emptyForm);
  const [errors, setErrors]         = useState<Record<string, string>>({});

  const originalFormData            = useRef<FormData>(emptyForm);
  const [geocoding, setGeocoding]   = useState(false);

  const lastGeocodedAddress         = useRef<string>('');
  const [toast, setToast]           = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const { data, loading, error, refetch } = useFetch(
    () => getClients(page, limit, search),
    [page, limit, search]
  );

  const clients    = data?.clients    || [];
  const pagination = data?.pagination || { page: 1, pages: 1, total: 0 };

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const openAdd = () => {
    setEditing(null);
    setFormData(emptyForm);
    originalFormData.current = emptyForm;
    lastGeocodedAddress.current = '';
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (client: any) => {
    setEditing(client);
    const data: FormData = {
      name     : client.name,
      email    : client.email   || '',
      phone    : client.phone   || '',
      address  : client.address || '',
      latitude : client.latitude  ?? null,
      longitude: client.longitude ?? null,
    };
    setFormData(data);
    originalFormData.current = data;
    // Treat the saved address as already geocoded so we don't overwrite the user's
    // possibly hand-tuned pin just because they opened the modal.
    lastGeocodedAddress.current = client.address || '';
    setErrors({});
    setModalOpen(true);
  };


  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!formData.name.trim())                                 e.name  = t('validation.required');
    if (formData.email.trim() && !EMAIL_RE.test(formData.email.trim()))
                                                               e.email = t('validation.emailInvalid');
    if (formData.latitude != null && (formData.latitude  < -90  || formData.latitude  > 90))
                                                               e.latitude  = t('validation.latRange');
    if (formData.longitude != null && (formData.longitude < -180 || formData.longitude > 180))
                                                               e.longitude = t('validation.lngRange');
    setErrors(e);
    return Object.keys(e).length === 0;
  };


  useEffect(() => {
    if (!modalOpen) return;
    const addr = formData.address.trim();
    if (!addr || addr === lastGeocodedAddress.current) return;

    const t = setTimeout(async () => {
      setGeocoding(true);
      try {
        const r = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(addr)}`,
          { headers: { 'Accept-Language': 'fr,en' } },
        );
        if (r.ok) {
          const arr = await r.json();
          if (arr.length > 0) {
            const lat = parseFloat(arr[0].lat);
            const lng = parseFloat(arr[0].lon);
            setFormData(prev => ({ ...prev, latitude: lat, longitude: lng }));
            lastGeocodedAddress.current = addr;
          }
        }
      } catch { /* network errors are non-fatal */ }
      finally { setGeocoding(false); }
    }, 700);

    return () => clearTimeout(t);
  }, [formData.address, modalOpen]);

  const handleSubmit = async () => {
    if (!validate()) return;
    setFormLoading(true);
    try {
      if (editingClient) {
        const changes = diff(originalFormData.current, formData);
        if (Object.keys(changes).length === 0) {
          showToast(t('common.noChanges'));
          setModalOpen(false);
          return;
        }
        await updateClient(editingClient.id, changes);
        showToast(t('clients.updated'));
      } else {
        await createClient(formData);
        showToast(t('clients.addedMsg'));
      }
      refetch();
      setModalOpen(false);
    } catch (err: any) {
      showToast(err?.response?.data?.message || t('clients.saveFailed'), 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await deleteClient(deleteConfirm.id);
      showToast(t('clients.deleted'));
      setPage(1);
      refetch();
    } catch (err: any) {
      if (err?.response?.status === 409 && typeof err?.response?.data?.outstanding === 'number') {
        setUnpaidCredit(err.response.data.outstanding);
      } else {
        showToast(err?.response?.data?.message || t('clients.deleteFailed'), 'error');
      }
    } finally {
      setDeleteConfirm(null);
    }
  };

  // String-only fields (name/email/phone/address) — lat/lng are bound via the map picker.
  type StringKey = 'name' | 'email' | 'phone' | 'address';
  const field = (key: StringKey) => ({
    value: formData[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setFormData({ ...formData, [key]: e.target.value });
      if (errors[key]) setErrors({ ...errors, [key]: '' });
    },
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-full">

      {/* ── Toast ── */}
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800">{t('clients.title')}</h1>

        </div>
        <button onClick={openAdd}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white
                           hover:opacity-90 active:scale-[0.98] transition-all self-start sm:self-auto"
                style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.3)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          {t('clients.add')}
        </button>
      </div>

      {/* ── Filters ── */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" width="15" height="15"
               viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input type="text" placeholder={t('clients.searchPlaceholder')} value={search}
                 onChange={e => { setSearch(e.target.value); setPage(1); }}
                 className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                            text-slate-700 placeholder:text-slate-400 outline-none transition
                            focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
        </div>
        {search && (
          <button onClick={() => { setSearch(''); setPage(1); }}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200
                             text-sm text-slate-500 hover:bg-slate-50 transition-colors self-start">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
            {t('common.clear')}
          </button>
        )}
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* ── Table ── */}
      <Table
        data={clients}
        loading={loading}
        onEdit={openEdit}
        onDelete={(id) => setDeleteConfirm(clients.find((c: any) => c.id === id))}
        columns={[
          {
            key: 'name', label: t('clients.colClient'),
            render: (c: any) => (
              <div className="flex items-center gap-3">
                <Avatar name={c.name} />
                <div>
                  <p className="font-medium text-slate-800 text-sm">{c.name}</p>
                  {c.email && <p className="text-xs text-slate-400">{c.email}</p>}
                </div>
              </div>
            ),
          },
          {
            key: 'phone', label: t('common.phone'),
            render: (c: any) => (
              <span className="text-slate-600">{c.phone || <span className="text-slate-300">—</span>}</span>
            ),
          },
          {
            key: 'address', label: t('common.address'),
            render: (c: any) => (
              <span className="text-slate-600">{c.address || <span className="text-slate-300">—</span>}</span>
            ),
          },
          {
            key: 'createdAt', label: t('common.added'),
            render: (c: any) => (
              <span className="text-xs text-slate-400">
                {c.createdAt ? new Date(c.createdAt).toLocaleDateString('fr-TN') : '—'}
              </span>
            ),
          },
        ]}
      />

      {/* ── Pagination ── */}
      <Pagination
        page={pagination.page}
        pages={pagination.pages}
        total={pagination.total}
        limit={limit}
        onChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
      />

      {/* ── Add / Edit Modal ── */}
      <Modal open={modalOpen} title={editingClient ? t('clients.editTitle') : t('clients.addTitle')}
             onClose={() => setModalOpen(false)} onSubmit={handleSubmit}
             loading={formLoading} submitLabel={editingClient ? t('common.update') : t('clients.add')}>
        <div>
          <label className={labelCls}>{t('clients.nameLabel')}</label>
          <input type="text" className={`${inputCls} ${errors.name ? errorFieldCls : ''}`} placeholder={t('clients.namePlaceholder')} {...field('name')} />
          <FieldError text={errors.name} />
        </div>
        <div>
          <label className={labelCls}>{t('common.email')}</label>
          <input type="email" className={`${inputCls} ${errors.email ? errorFieldCls : ''}`} placeholder={t('clients.emailPlaceholder')} {...field('email')} />
          <FieldError text={errors.email} />
        </div>
        <div>
          <label className={labelCls}>{t('common.phone')}</label>
          <input type="tel" className={inputCls} placeholder={t('clients.phonePlaceholder')} {...field('phone')} />
        </div>
        <div>
          <label className={labelCls}>{t('common.address')}</label>
          <input type="text" className={inputCls} placeholder={t('clients.addressPlaceholder')} {...field('address')} />
        </div>

        {/* Map picker — only show if we have something to anchor on, or after the user types an address */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className={`${labelCls} mb-0`}>{t('clients.pinLabel')}</label>
            <div className="flex items-center gap-2">
              {geocoding && (
                <span className="flex items-center gap-1 text-[11px] font-medium text-indigo-500">
                  <svg className="animate-spin" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <path d="M21 12a9 9 0 11-6.219-8.56"/>
                  </svg>
                  {t('clients.resolving')}
                </span>
              )}
              {formData.latitude != null && formData.longitude != null && (
                <button
                  type="button"
                  onClick={() => {
                    setFormData(prev => ({ ...prev, latitude: null, longitude: null }));
                    // Stop the useEffect from re-geocoding the same address back in.
                    lastGeocodedAddress.current = formData.address;
                  }}
                  className="flex items-center gap-1 text-[11px] font-semibold text-red-500
                             hover:text-red-600 hover:underline transition-colors"
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                  {t('clients.removePin')}
                </button>
              )}
            </div>
          </div>
          <MapPicker
            lat={formData.latitude}
            lng={formData.longitude}
            onChange={(lat, lng) => setFormData(prev => ({ ...prev, latitude: lat, longitude: lng }))}
          />
          <p className="text-[11px] text-slate-400 mt-1.5">
            {formData.latitude != null && formData.longitude != null ? (
              <>
                <span className="font-mono text-slate-500">
                  {formData.latitude.toFixed(5)}, {formData.longitude.toFixed(5)}
                </span>
                <span className="ml-2">{t('clients.fineTune')}</span>
              </>
            ) : (
              <>{t('clients.pinHint')}</>
            )}
          </p>
          <FieldError text={errors.latitude || errors.longitude} />
        </div>
      </Modal>

      {/* ── Delete confirm Modal ── */}
      <Modal open={!!deleteConfirm} title={t('clients.deleteTitle')}
             onClose={() => setDeleteConfirm(null)} onSubmit={handleDelete}
             submitLabel={t('common.delete')}>
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center flex-shrink-0">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
              <path d="M10 11v6M14 11v6M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
            </svg>
          </div>
          <div>
            <p className="text-sm font-medium text-slate-800">
              {t('common.deletePrefix')}<span className="text-indigo-600">{deleteConfirm?.name}</span>{t('common.deleteSuffix')}
            </p>
            <p className="text-sm text-slate-400 mt-1">{t('common.cannotUndo')}</p>
          </div>
        </div>
      </Modal>

      <Modal open={unpaidCredit !== null} title={t('clients.unpaidCreditTitle')}
             onClose={() => setUnpaidCredit(null)} hideFooter>
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center flex-shrink-0">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.3 3.9 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>
              <path d="M12 9v4M12 17h.01"/>
            </svg>
          </div>
          <div>
            <p className="text-sm font-medium text-slate-800">{t('clients.unpaidCreditMessage')}</p>
            <p className="mt-2 text-xl font-bold text-amber-600">
              {unpaidCredit?.toFixed(3)} DT
            </p>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default ClientsPage;