'use client';

import { useState, useEffect, useCallback } from 'react';
import PanelShell, { PanelAccount } from '@/components/PanelShell';
import { INDIAN_STATES, stateName } from '@/lib/indianStates';
import { gatewayDisplayName } from '@/lib/gateway';

const BLUE    = '#1C1512';
const BLUE_LT = '#FEF6D8';
const BLUE_MD = '#F3DC8C';
const PAGE_SIZE = 100;

async function adminLogout() {
  await fetch('/api/admin/logout', { method: 'POST' });
  window.location.href = '/bakchod_ad/login';
}

type StatusFilter = 'all' | 'success' | 'pending' | 'failed';
type AdminTab = 'payments' | 'subscriptions' | 'marketing' | 'adMappings' | 'mediaBuyers' | 'invoices';
type MarketingTab = 'overview' | 'campaigns';

/* ── Types ─────────────────────────────────────────────── */
const STATE_SOURCE_LABEL: Record<string, string> = { ip: 'IP', mobile: 'Mobile', default: 'Default', user: 'Customer ne chuna' };

interface PaymentRow {
  payment_id: number;
  invoice_no: string | null;
  bill_state: string | null;
  state_source: string | null;
  gateway: string | null;
  user_id: number;
  user_number: string;
  user_payment: number;
  payment_status: 'success' | 'pending' | 'failed';
  date_time: string;
  txn_id: string;
  campaign_slug: string | null;
  media_buyer_name: string | null;
  pixel_id: string | null;
  ad_account_id: string | null;
  meta_campaign_id: string | null;
  meta_campaign_name: string | null;
  meta_adset_id: string | null; meta_adset_name: string | null; meta_ad_id: string | null; meta_ad_name: string | null; attribution_via: string | null; ad_mapping_id: number | null;
}

interface Stats {
  total_payments: string;
  total_successful: string;
  total_pending: string;
  total_failed: string;
  total_users: string;
  total_revenue: string;
}

interface Client {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  is_active: boolean;
  has_password: boolean;
  created_at: string;
}

interface Pixel {
  id: number;
  slug: string;
  label: string;
  pixel_id: string;
  access_token: string;
  ad_account_id: string | null;
  is_default: boolean;
  client_id: number | null;
  client_name: string | null;
}

interface MarketingOverview {
  total_purchases: string;
  capi_sent: string;
  capi_issues: string;
  organic: string;
}

interface PixelStat {
  id: number;
  slug: string;
  label: string;
  pixel_id: string;
  ad_account_id: string | null;
  is_default: boolean;
  client_id: number | null;
  client_name: string | null;
  purchases: string;
  capi_sent: string;
  capi_issues: string;
}

interface MetaCampaignStat {
  meta_campaign_id: string;
  meta_campaign_name: string | null;
  campaign_slug: string | null;
  pixel_label: string | null;
  pixel_id: string | null;
  ad_account_id: string | null;
  client_name: string | null;
  purchases: string;
  capi_sent: string;
  capi_issues: string;
}

/* ── Helpers ───────────────────────────────────────────── */
const STATUS_CFG: Record<string, { bg: string; color: string; border: string; label: string }> = {
  success: { bg: '#F0FDF4', color: '#15803D', border: '#BBF7D0', label: 'Success' },
  pending: { bg: '#FEFCE8', color: '#A16207', border: '#FEF08A', label: 'Pending' },
  failed:  { bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA', label: 'Failed'  },
};

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_CFG[status] ?? { bg: '#F1EDE6', color: '#5A5148', border: '#D5CDC0', label: status };
  return (
    <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide"
      style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
      {s.label}
    </span>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

function todayStr() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

const FILTER_TABS: { key: StatusFilter; label: string; color: string; bg: string; border: string }[] = [
  { key: 'all',     label: 'All',     color: '#5A5148', bg: '#F1EDE6', border: '#D5CDC0' },
  { key: 'success', label: 'Success', color: '#15803D', bg: '#F0FDF4', border: '#86EFAC' },
  { key: 'pending', label: 'Pending', color: '#A16207', bg: '#FEFCE8', border: '#FDE047' },
  { key: 'failed',  label: 'Failed',  color: '#B91C1C', bg: '#FEF2F2', border: '#FCA5A5' },
];

/* ── Shared styles ──────────────────────────────────────── */
const inputCls  = 'w-full px-3 py-2 rounded-[8px] text-[12px] text-stone-800 bg-white border outline-none transition-all focus:ring-2 focus:ring-amber-200';
const inputStyle = { borderColor: '#D5CDC0' };
const labelCls  = 'text-[10px] text-stone-500 font-bold uppercase tracking-widest block mb-1';

const card = {
  background: '#FFFFFF',
  border: '1px solid #E6E0D6',
  borderRadius: 10,
};

/* ── Client Form ────────────────────────────────────────── */
const EMPTY_CLIENT = { name: '', email: '', password: '' };

function ClientForm({ initial = EMPTY_CLIENT, isEdit = false, onSave, onCancel, saving }: {
  initial?: typeof EMPTY_CLIENT;
  isEdit?: boolean;
  onSave: (data: typeof EMPTY_CLIENT) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [form, setForm]         = useState(initial);
  const [showPass, setShowPass] = useState(false);
  const set = (k: keyof typeof EMPTY_CLIENT, v: string) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="rounded-[10px] p-5 mb-4" style={{ ...card, background: '#FAF8F4', border: `1.5px solid ${isEdit ? BLUE_MD : '#E6E0D6'}` }}>
      <p className="text-[13px] font-bold text-stone-800 mb-4">{isEdit ? 'Edit media buyer' : 'Add media buyer'}</p>

      {/* Row 1: name + email (email = login id) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
        <div>
          <label className={labelCls}>Name <span style={{ color: BLUE }}>*</span></label>
          <input value={form.name} onChange={(e) => set('name', e.target.value)}
            placeholder="e.g. Rahul Sharma" autoFocus={!isEdit} autoComplete="off"
            className={inputCls} style={inputStyle} />
        </div>
        <div>
          <label className={labelCls}>
            Email <span className="text-stone-300 font-normal normal-case tracking-normal">(used for portal login)</span>
          </label>
          <input value={form.email} onChange={(e) => set('email', e.target.value)}
            placeholder="rahul@example.com" type="email" autoComplete="off"
            className={inputCls} style={inputStyle} />
        </div>
      </div>

      {/* Row 2: password */}
      <div className="mb-4">
        <label className={labelCls}>
          Password{isEdit && <span className="text-stone-300 font-normal normal-case tracking-normal"> (leave blank to keep existing)</span>}
        </label>
        <div className="relative max-w-xs">
          <input value={form.password} onChange={(e) => set('password', e.target.value)}
            type={showPass ? 'text' : 'password'} autoComplete="new-password"
            placeholder={isEdit ? '••••••••' : 'Set login password'}
            className={inputCls + ' pr-9'} style={inputStyle} />
          <button type="button" onClick={() => setShowPass((v) => !v)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 transition-colors">
            {showPass
              ? <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
              : <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
            }
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button onClick={() => onSave(form)} disabled={saving || !form.name.trim()}
          className="px-4 py-2 rounded-[8px] text-[12px] font-bold text-white transition-all disabled:opacity-40"
          style={{ background: BLUE }}>
          {saving ? 'Saving…' : isEdit ? 'Update' : 'Save'}
        </button>
        <button onClick={onCancel}
          className="px-4 py-2 rounded-[8px] text-[12px] font-semibold text-stone-500 transition-colors hover:bg-stone-100"
          style={{ background: '#F1EDE6', border: '1px solid #E6E0D6' }}>
          Cancel
        </button>
      </div>
    </div>
  );
}

/* ── Pixel Form ─────────────────────────────────────────── */
const EMPTY_FORM = { slug: '', label: '', pixel_id: '', access_token: '', ad_account_id: '', client_id: '' };

function PixelForm({
  initial, onSave, onCancel, saving, clients,
}: {
  initial: typeof EMPTY_FORM;
  onSave: (data: typeof EMPTY_FORM) => void;
  onCancel: () => void;
  saving: boolean;
  clients: Client[];
}) {
  const [form, setForm]       = useState(initial);
  const [showToken, setShowToken] = useState(false);
  const set = (k: keyof typeof EMPTY_FORM, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));
  const canSave = form.slug && form.label && form.pixel_id && form.access_token && form.client_id;

  return (
    <div className="rounded-[10px] p-5 mb-4" style={{ ...card, background: '#FAF8F4' }}>
      <p className="text-[13px] font-bold text-stone-800 mb-4">{initial.slug ? 'Edit pixel' : 'Add pixel'}</p>

      <div className="mb-3">
        <label className={labelCls}>User <span style={{ color: BLUE }}>*</span></label>
        <select value={form.client_id} onChange={(e) => set('client_id', e.target.value)}
          className={inputCls} style={{ ...inputStyle, cursor: 'pointer' }}>
          <option value="" disabled>— select user —</option>
          {clients.map((c) => (
            <option key={c.id} value={String(c.id)}>{c.name}</option>
          ))}
        </select>
        {clients.length === 0 && (
          <p className="text-[10px] mt-1 text-red-500">No users yet — create a user first in the Users tab.</p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
        <div>
          <label className={labelCls}>Slug (used in ?c=)</label>
          <input value={form.slug} onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
            placeholder="e.g. summer-a" autoComplete="new-password" name="px-slug" className={inputCls} style={inputStyle} />
        </div>
        <div>
          <label className={labelCls}>Label</label>
          <input value={form.label} onChange={(e) => set('label', e.target.value)}
            placeholder="e.g. Summer Campaign A" autoComplete="new-password" name="px-label" className={inputCls} style={inputStyle} />
        </div>
        <div>
          <label className={labelCls}>Meta Pixel ID</label>
          <input value={form.pixel_id} onChange={(e) => set('pixel_id', e.target.value.trim())}
            placeholder="15-16 digit pixel id" autoComplete="new-password" name="px-pixel-id" className={inputCls} style={inputStyle} />
        </div>
        <div>
          <label className={labelCls}>CAPI Access Token</label>
          <div className="relative">
            <input value={form.access_token} onChange={(e) => set('access_token', e.target.value.trim())}
              placeholder="System User token" type={showToken ? 'text' : 'password'} autoComplete="new-password" name="px-token"
              className={inputCls + ' pr-9'} style={inputStyle} />
            <button type="button" onClick={() => setShowToken((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 transition-colors">
              {showToken
                ? <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
                : <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
              }
            </button>
          </div>
        </div>
        <div>
          <label className={labelCls}>Ad Account ID <span className="text-stone-300 font-normal normal-case tracking-normal">(optional)</span></label>
          <input value={form.ad_account_id} onChange={(e) => set('ad_account_id', e.target.value.trim())}
            placeholder="act_123456789" autoComplete="new-password" name="px-ad-account" className={inputCls} style={inputStyle} />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button onClick={() => onSave(form)} disabled={saving || !canSave}
          className="px-4 py-2 rounded-[8px] text-[12px] font-bold text-white transition-all disabled:opacity-40"
          style={{ background: BLUE }}>
          {saving ? 'Saving…' : 'Save pixel'}
        </button>
        <button onClick={onCancel}
          className="px-4 py-2 rounded-[8px] text-[12px] font-semibold text-stone-500 hover:bg-stone-100 transition-colors"
          style={{ background: '#F1EDE6', border: '1px solid #E6E0D6' }}>
          Cancel
        </button>
      </div>
    </div>
  );
}

/* ── Breakdown Table ────────────────────────────────────── */
function BreakdownTable({
  title, cols, loading, empty, emptyMsg, children,
}: {
  title: string; cols: string[]; loading: boolean;
  empty: boolean; emptyMsg: string; children: React.ReactNode;
}) {
  return (
    <div className="rounded-[10px] overflow-hidden" style={card}>
      <div className="px-4 py-3" style={{ borderBottom: '1px solid #F1EDE6', background: '#FAF8F4' }}>
        <p className="text-[11px] font-bold uppercase tracking-[.15em] text-stone-400">{title}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr style={{ borderBottom: '1px solid #F1EDE6', background: '#FAF8F4' }}>
              {cols.map((h) => (
                <th key={h} className="px-4 py-2.5 text-[9px] font-bold uppercase tracking-[.16em] text-stone-400">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <tr key={i} style={{ borderBottom: '1px solid #FAF8F4' }}>
                  {cols.map((_, j) => (
                    <td key={j} className="px-4 py-3">
                      <div className="h-3.5 rounded animate-pulse bg-stone-100" style={{ width: j === 0 ? 100 : 40 }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : empty ? (
              <tr><td colSpan={cols.length} className="px-4 py-6 text-center text-[12px] text-stone-400">{emptyMsg}</td></tr>
            ) : children}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── MediaBuyers Panel ──────────────────────────────────── */
function MediaBuyersPanel() {
  const [clients, setClients]         = useState<Client[]>([]);
  const [loading, setLoading]         = useState(true);
  const [showForm, setShowForm]       = useState(false);
  const [editClient, setEditClient]   = useState<Client | null>(null);
  const [saving, setSaving]           = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  const fetchClients = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/admin/clients');
    if (res.status === 401) { adminLogout(); return; }
    const json = await res.json();
    if (json.success) setClients(json.data);
    setLoading(false);
  }, []);

  useEffect(() => { fetchClients(); }, [fetchClients]);

  async function handleSave(form: typeof EMPTY_CLIENT) {
    setSaving(true);
    const res  = await fetch('/api/admin/clients', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const json = await res.json();
    setSaving(false);
    if (json.success) { setShowForm(false); fetchClients(); }
    else { alert(json.message ?? 'Error saving media buyer'); }
  }

  async function handleUpdate(form: typeof EMPTY_CLIENT) {
    if (!editClient) return;
    setSaving(true);
    const res  = await fetch(`/api/admin/clients?id=${editClient.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const json = await res.json();
    setSaving(false);
    if (json.success) { setEditClient(null); fetchClients(); }
    else { alert(json.message ?? 'Error updating media buyer'); }
  }

  async function handleDelete(id: number) {
    const res  = await fetch(`/api/admin/clients?id=${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (json.success) { setDeleteConfirm(null); fetchClients(); }
    else { alert(json.message ?? 'Delete failed'); }
  }

  return (
    <div className="fu">
      <div className="flex items-center justify-between mb-4">
        <p className="text-[12px] text-stone-500">{clients.length} media buyer{clients.length !== 1 ? 's' : ''} registered</p>
        {!showForm && !editClient && (
          <button onClick={() => setShowForm(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-[12px] font-bold text-white shrink-0 transition-all hover:opacity-90"
            style={{ background: BLUE }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            New media buyer
          </button>
        )}
      </div>

      {showForm && (
        <ClientForm onSave={handleSave} onCancel={() => setShowForm(false)} saving={saving} />
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 rounded-[8px] animate-pulse bg-stone-100" />)}
        </div>
      ) : clients.length === 0 && !showForm ? (
        <div className="rounded-[10px] px-6 py-12 text-center" style={card}>
          <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3" style={{ background: BLUE_LT }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={BLUE} strokeWidth={2} strokeLinecap="round">
              <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75M9 11a4 4 0 100-8 4 4 0 000 8z" />
            </svg>
          </div>
          <p className="text-[13px] font-semibold text-stone-500">No media buyers yet</p>
          <p className="text-[11px] text-stone-400 mt-1">Add one to start assigning pixels.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {clients.map((cl) => (
            <div key={cl.id}>
              {/* Edit form — inline under the row */}
              {editClient?.id === cl.id ? (
                <ClientForm
                  initial={{ name: cl.name, email: cl.email ?? '', password: '' }}
                  isEdit
                  onSave={handleUpdate}
                  onCancel={() => setEditClient(null)}
                  saving={saving}
                />
              ) : (
                <div className="flex items-center gap-4 px-4 py-3.5 rounded-[8px] hover:shadow-sm transition-all"
                  style={card}>
                  <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-bold text-[14px] text-white"
                    style={{ background: BLUE, color: '#FACC15' }}>
                    {cl.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[13px] font-bold text-stone-800">{cl.name}</span>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded"
                        style={{ background: cl.is_active ? '#F0FDF4' : '#F1EDE6', color: cl.is_active ? '#15803D' : '#776D62', border: `1px solid ${cl.is_active ? '#BBF7D0' : '#E6E0D6'}` }}>
                        {cl.is_active ? 'Active' : 'Inactive'}
                      </span>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1"
                        style={{ background: cl.has_password ? '#F0FDF4' : '#FEF2F2', color: cl.has_password ? '#15803D' : '#B91C1C', border: `1px solid ${cl.has_password ? '#BBF7D0' : '#FECACA'}` }}>
                        <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
                          <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                        </svg>
                        {cl.has_password ? 'Password set' : 'No password'}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 mt-0.5 flex-wrap">
                      {cl.email && (
                        <span className="flex items-center gap-1 text-[11px] text-stone-400">
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" /></svg>
                          {cl.email}
                        </span>
                      )}
                      <span className="text-[10px] text-stone-300">Added {formatDate(cl.created_at)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {deleteConfirm === cl.id ? (
                      <>
                        <span className="text-[11px] text-stone-500">Delete?</span>
                        <button onClick={() => setDeleteConfirm(null)} className="px-2.5 py-1 rounded-[6px] text-[11px] font-bold text-stone-500" style={{ background: '#F1EDE6', border: '1px solid #E6E0D6' }}>No</button>
                        <button onClick={() => handleDelete(cl.id)} className="px-2.5 py-1 rounded-[6px] text-[11px] font-bold text-white" style={{ background: '#DC2626' }}>Yes</button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => { setEditClient(cl); setShowForm(false); setDeleteConfirm(null); }}
                          className="px-3 py-1.5 rounded-[8px] text-[11px] font-bold transition-colors"
                          style={{ background: BLUE_LT, color: BLUE, border: `1px solid ${BLUE_MD}` }}>
                          Edit
                        </button>
                        <button onClick={() => setDeleteConfirm(cl.id)}
                          className="px-3 py-1.5 rounded-[8px] text-[11px] font-bold transition-colors"
                          style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}>Delete</button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Subscriptions Panel ────────────────────────────────── */
type SubState = 'active' | 'expired' | 'cancelled' | 'all';

interface SubRow {
  id: number;
  user_id: number;
  mobile: string;
  plan_name: string;
  amount: number | null;
  start_date: string;
  end_date: string;
  source: 'payment' | 'admin';
  note: string | null;
  state: 'active' | 'expired' | 'cancelled';
  days_left: number;
}

interface SubStats { active: string; expired: string; active_paid: string; active_granted: string }
interface PlanOpt { id: number; name: string; price: number; duration_days: number }

const SUB_STATE_CFG: Record<SubRow['state'], { bg: string; color: string; border: string; label: string }> = {
  active:    { bg: '#F0FDF4', color: '#15803D', border: '#BBF7D0', label: 'Active' },
  expired:   { bg: '#F1EDE6', color: '#776D62', border: '#D5CDC0', label: 'Expired' },
  cancelled: { bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA', label: 'Replaced / Revoked' },
};

const SUB_FILTERS: { key: SubState; label: string }[] = [
  { key: 'active',    label: 'Active' },
  { key: 'expired',   label: 'Expired' },
  { key: 'cancelled', label: 'Replaced / Revoked' },
  { key: 'all',       label: 'All' },
];

function GrantForm({ plans, onDone, onCancel }: { plans: PlanOpt[]; onDone: () => void; onCancel: () => void }) {
  const [mobile, setMobile] = useState('');
  const [planId, setPlanId] = useState(plans[plans.length - 1]?.id ?? 0);
  const [days, setDays]     = useState(String(plans[plans.length - 1]?.duration_days ?? 30));
  const [note, setNote]     = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');

  const pickPlan = (id: number) => {
    setPlanId(id);
    const p = plans.find((x) => x.id === id);
    if (p) setDays(String(p.duration_days));
  };

  async function submit() {
    setSaving(true);
    setError('');
    const res  = await fetch('/api/admin/subscriptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile, planId, days: Number(days), note }),
    });
    if (res.status === 401) { adminLogout(); return; }
    const json = await res.json();
    setSaving(false);
    if (json.success) onDone();
    else setError(json.message ?? 'Could not grant subscription');
  }

  return (
    <div className="rounded-[10px] p-5 mb-4" style={{ ...card, background: '#FAF8F4', border: `1.5px solid ${BLUE_MD}` }}>
      <p className="text-[13px] font-bold text-stone-800">Grant subscription</p>
      <p className="text-[11px] text-stone-400 mb-4">
        Free access for any mobile number. If they already have an active plan, these days are added on top.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
        <div>
          <label className={labelCls}>Mobile <span style={{ color: BLUE }}>*</span></label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-stone-400">+91</span>
            <input value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="9876543210" inputMode="numeric" autoFocus autoComplete="off"
              className={inputCls + ' pl-10'} style={inputStyle} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Plan</label>
          <select value={planId} onChange={(e) => pickPlan(Number(e.target.value))} className={inputCls} style={inputStyle}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>{p.name} — ₹{p.price} / {p.duration_days}d</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>Days <span className="text-stone-300 font-normal normal-case tracking-normal">(editable)</span></label>
          <input value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric" className={inputCls} style={inputStyle} />
        </div>
      </div>

      <div className="mb-4">
        <label className={labelCls}>Note <span className="text-stone-300 font-normal normal-case tracking-normal">(optional — e.g. reason)</span></label>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Payment deducted but not activated"
          className={inputCls} style={inputStyle} />
      </div>

      {error && <p className="text-[11px] font-semibold text-red-600 mb-3">{error}</p>}

      <div className="flex items-center gap-2">
        <button onClick={submit} disabled={saving || mobile.length !== 10 || !days}
          className="px-4 py-2 rounded-[8px] text-[12px] font-bold text-white transition-all disabled:opacity-40"
          style={{ background: BLUE }}>
          {saving ? 'Granting…' : `Grant ${days || 0} days`}
        </button>
        <button onClick={onCancel}
          className="px-4 py-2 rounded-[8px] text-[12px] font-semibold text-stone-500 transition-colors hover:bg-stone-100"
          style={{ background: '#F1EDE6', border: '1px solid #E6E0D6' }}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function SubscriptionsPanel() {
  const [rows, setRows]         = useState<SubRow[]>([]);
  const [stats, setStats]       = useState<SubStats | null>(null);
  const [plans, setPlans]       = useState<PlanOpt[]>([]);
  const [state, setState]       = useState<SubState>('active');
  const [source, setSource]     = useState('');
  const [search, setSearch]     = useState('');
  const [page, setPage]         = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal]       = useState(0);
  const [loading, setLoading]   = useState(true);
  const [showGrant, setShowGrant] = useState(false);
  const [revokeConfirm, setRevokeConfirm] = useState<number | null>(null);
  const [flash, setFlash]       = useState('');

  const fetchSubs = useCallback(async (st: SubState, src: string, q: string, pg: number) => {
    setLoading(true);
    const params = new URLSearchParams({ state: st, page: String(pg), ...(src && { source: src }), ...(q && { search: q }) });
    const res = await fetch(`/api/admin/subscriptions?${params}`);
    if (res.status === 401) { adminLogout(); return; }
    const json = await res.json();
    if (json.success) {
      setRows(json.data); setStats(json.stats); setPlans(json.plans);
      setTotal(json.total); setTotalPages(json.totalPages);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchSubs(state, source, search, page); }, [state, source, search, page, fetchSubs]);

  async function revoke(id: number) {
    const res  = await fetch(`/api/admin/subscriptions?id=${id}`, { method: 'DELETE' });
    const json = await res.json();
    setRevokeConfirm(null);
    if (json.success) fetchSubs(state, source, search, page);
    else alert(json.message ?? 'Revoke failed');
  }

  const statCards = stats ? [
    { label: 'Active now',     value: stats.active,         color: '#15803D', bg: '#F0FDF4' },
    { label: 'Active · Paid',  value: stats.active_paid,    color: BLUE,      bg: BLUE_LT },
    { label: 'Active · Granted', value: stats.active_granted, color: '#7C3AED', bg: '#F5F3FF' },
    { label: 'Expired',        value: stats.expired,        color: '#776D62', bg: '#FAF8F4' },
  ] : [];

  return (
    <div className="fu">
      <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
        <div />
        {!showGrant && (
          <button onClick={() => { setShowGrant(true); setFlash(''); }} disabled={plans.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-[12px] font-bold text-white shrink-0 transition-all hover:opacity-90 disabled:opacity-40"
            style={{ background: BLUE }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            Grant subscription
          </button>
        )}
      </div>

      {flash && (
        <div className="rounded-[10px] px-4 py-2.5 mb-4 text-[12px] font-semibold" style={{ background: '#F0FDF4', color: '#15803D', border: '1px solid #BBF7D0' }}>
          {flash}
        </div>
      )}

      {showGrant && (
        <GrantForm
          plans={plans}
          onCancel={() => setShowGrant(false)}
          onDone={() => {
            setShowGrant(false);
            setFlash('Subscription granted. User gets access on their next login or page refresh.');
            setState('active'); setSource(''); setSearch(''); setPage(1);
            fetchSubs('active', '', '', 1);
          }}
        />
      )}

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          {statCards.map((c) => (
            <div key={c.label} className="rounded-[10px] px-4 py-3.5" style={{ background: c.bg, border: `1px solid ${c.color}22` }}>
              <p className="text-[9px] font-bold uppercase tracking-[.12em] mb-0.5" style={{ color: c.color + '99' }}>{c.label}</p>
              <p className="k-display text-[28px] leading-none" style={{ color: c.color }}>{c.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-[10px] overflow-hidden" style={{ background: '#FFFFFF', border: '1px solid #E6E0D6', boxShadow: '0 1px 4px rgba(0,0,0,.05)' }}>
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 px-5 py-3.5" style={{ borderBottom: '1px solid #F1EDE6', background: '#FAF8F4' }}>
          <div className="flex items-center gap-1.5 flex-wrap">
            {SUB_FILTERS.map((f) => (
              <button key={f.key} onClick={() => { setState(f.key); setPage(1); }}
                className="px-3 py-1.5 rounded-[8px] text-[11px] font-bold uppercase tracking-wide transition-all"
                style={{
                  background: state === f.key ? BLUE_MD : '#FFFFFF',
                  border: `1.5px solid ${state === f.key ? BLUE : '#E6E0D6'}`,
                  color: state === f.key ? BLUE : '#A39A8E',
                }}>
                {f.label}
              </button>
            ))}
          </div>
          <select value={source} onChange={(e) => { setSource(e.target.value); setPage(1); }}
            className="px-3 py-1.5 rounded-[8px] text-[11px] font-semibold outline-none"
            style={{ background: source ? BLUE_LT : '#FFFFFF', border: `1.5px solid ${source ? BLUE : '#E6E0D6'}`, color: source ? BLUE : '#A39A8E' }}>
            <option value="">Paid + Granted</option>
            <option value="payment">Paid only</option>
            <option value="admin">Granted only</option>
          </select>
          <div className="relative">
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#A39A8E" strokeWidth={2.5} strokeLinecap="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
            <input value={search} onChange={(e) => { setSearch(e.target.value.replace(/\D/g, '')); setPage(1); }}
              placeholder="Search mobile…" inputMode="numeric" autoComplete="off"
              className="pl-7 pr-3 py-1.5 rounded-[8px] text-[11px] font-semibold outline-none focus:ring-2 focus:ring-amber-200"
              style={{ background: search ? BLUE_LT : '#FFFFFF', border: `1.5px solid ${search ? BLUE : '#E6E0D6'}`, color: '#3A322C', width: 140 }} />
          </div>
          <span className="ml-auto text-[11px] text-stone-400 hidden sm:block">{total} results · Page {page}/{totalPages}</span>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[900px]">
            <thead>
              <tr style={{ borderBottom: '1px solid #F1EDE6', background: '#FAF8F4' }}>
                {['Mobile', 'Plan', 'Source', 'Status', 'Started', 'Ends', 'Note', ''].map((h) => (
                  <th key={h} className="px-5 py-3 text-[9px] font-bold uppercase tracking-[.16em] text-stone-400">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #FAF8F4' }}>
                    {[110, 90, 70, 70, 120, 120, 120, 60].map((w, j) => (
                      <td key={j} className="px-5 py-3.5"><div className="h-4 rounded-lg animate-pulse bg-stone-100" style={{ width: w }} /></td>
                    ))}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr><td colSpan={8} className="px-5 py-10 text-center text-[13px] text-stone-400">No subscriptions found</td></tr>
              ) : (
                rows.map((r) => {
                  const st = SUB_STATE_CFG[r.state];
                  return (
                    <tr key={r.id} style={{ borderBottom: '1px solid #FAF8F4' }}>
                      <td className="px-5 py-3.5">
                        <span className="block text-[13px] font-semibold text-stone-800">+91 {r.mobile}</span>
                        <span className="text-[10px] text-stone-400">User #{r.user_id}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="block text-[12px] font-bold text-stone-700">{r.plan_name}</span>
                        {r.amount != null && <span className="text-[10px] text-stone-400">₹{Number(r.amount).toLocaleString('en-IN')}</span>}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold"
                          style={r.source === 'admin'
                            ? { background: '#F5F3FF', color: '#7C3AED', border: '1px solid #DDD6FE' }
                            : { background: BLUE_LT, color: BLUE, border: `1px solid ${BLUE_MD}` }}>
                          {r.source === 'admin' ? 'Granted' : 'Paid'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide"
                          style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}` }}>
                          {st.label}
                        </span>
                        {r.state === 'active' && <span className="block text-[10px] text-stone-400 mt-1">{r.days_left} day{r.days_left === 1 ? '' : 's'} left</span>}
                      </td>
                      <td className="px-5 py-3.5"><span className="text-[11px] text-stone-500">{formatDate(r.start_date)}</span></td>
                      <td className="px-5 py-3.5"><span className="text-[11px] text-stone-500">{formatDate(r.end_date)}</span></td>
                      <td className="px-5 py-3.5 max-w-[200px]"><span className="text-[11px] text-stone-500">{r.note || '—'}</span></td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {r.state === 'active' && (revokeConfirm === r.id ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="text-[11px] text-stone-500">Revoke?</span>
                            <button onClick={() => setRevokeConfirm(null)} className="px-2 py-1 rounded-[6px] text-[11px] font-bold text-stone-500" style={{ background: '#F1EDE6', border: '1px solid #E6E0D6' }}>No</button>
                            <button onClick={() => revoke(r.id)} className="px-2 py-1 rounded-[6px] text-[11px] font-bold text-white" style={{ background: '#DC2626' }}>Yes</button>
                          </span>
                        ) : (
                          <button onClick={() => setRevokeConfirm(r.id)}
                            className="px-3 py-1.5 rounded-[8px] text-[11px] font-bold"
                            style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}>
                            Revoke
                          </button>
                        ))}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3.5" style={{ borderTop: '1px solid #F1EDE6', background: '#FAF8F4' }}>
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1 || loading}
              className="px-3.5 py-2 rounded-[10px] text-[12px] font-bold disabled:opacity-30"
              style={{ background: '#FFFFFF', border: '1.5px solid #E6E0D6', color: '#776D62' }}>← Prev</button>
            <span className="text-[12px] font-semibold text-stone-500">Page {page} of {totalPages}</span>
            <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages || loading}
              className="px-3.5 py-2 rounded-[10px] text-[12px] font-bold disabled:opacity-30"
              style={{ background: '#FFFFFF', border: '1.5px solid #E6E0D6', color: '#776D62' }}>Next →</button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Marketing Panel ────────────────────────────────────── */
function MarketingPanel() {
  const [tab, setTab]       = useState<MarketingTab>('overview');
  const [brkTab, setBrkTab] = useState<'campaign' | 'meta'>('campaign');
  const [fromDate, setFromDate] = useState(todayStr);
  const [toDate, setToDate]     = useState(todayStr);
  const [allTime, setAllTime]   = useState(false);
  const [selectedClient, setSelectedClient] = useState('');
  const [overviewSlugSearch, setOverviewSlugSearch] = useState('');
  const [overview, setOverview] = useState<MarketingOverview | null>(null);
  const [byPixel, setByPixel]             = useState<PixelStat[]>([]);
  const [byMetaCampaign, setByMetaCampaign] = useState<MetaCampaignStat[]>([]);
  const [clients, setClients]   = useState<Client[]>([]);
  const [pixels, setPixels]         = useState<Pixel[]>([]);
  const [adAccountFilter, setAdAccountFilter]     = useState('');
  const [pixelClientFilter, setPixelClientFilter] = useState('');
  const [pixelSlugSearch, setPixelSlugSearch]     = useState('');
  const [pxList, setPxList]                       = useState<Pixel[]>([]);
  const [pxListPage, setPxListPage]               = useState(1);
  const [pxListTotalPages, setPxListTotalPages]   = useState(1);
  const [pxListTotal, setPxListTotal]             = useState(0);
  const [pxListLoading, setPxListLoading]         = useState(false);
  const [loadingStats, setLoadingStats]   = useState(true);
  const [loadingPixels, setLoadingPixels] = useState(true);
  const [showPixelForm, setShowPixelForm] = useState(false);
  const [editPixel, setEditPixel]         = useState<Pixel | null>(null);
  const [saving, setSaving]               = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [copiedSlug, setCopiedSlug]       = useState<string | null>(null);

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : (process.env.NEXT_PUBLIC_APP_URL ?? '');

  const metaUrl = (slug: string) =>
    `${baseUrl}/?c=${slug}&meta_campaign_id={{campaign.id}}&meta_campaign_name={{campaign.name}}&meta_adset_id={{adset.id}}&meta_adset_name={{adset.name}}&meta_ad_id={{ad.id}}&meta_ad_name={{ad.name}}`;

  function copyLink(slug: string) {
    const url = metaUrl(slug);
    navigator.clipboard.writeText(url).then(() => {
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug(null), 2000);
    });
  }

  const fetchClients = useCallback(async () => {
    const res = await fetch('/api/admin/clients');
    if (res.status === 401) { adminLogout(); return; }
    const json = await res.json();
    if (json.success) setClients(json.data);
  }, []);

  const fetchStats = useCallback(async (from: string, to: string, clientId: string, slugSearch: string, adAccount: string) => {
    setLoadingStats(true);
    const params = new URLSearchParams();
    if (from)       params.set('from', from);
    if (to)         params.set('to', to);
    if (clientId)   params.set('client_id', clientId);
    if (slugSearch) params.set('slug_search', slugSearch);
    if (adAccount)  params.set('ad_account_id', adAccount);
    const res = await fetch(`/api/admin/marketing?${params}`);
    if (res.status === 401) { adminLogout(); return; }
    const json = await res.json();
    if (json.success) {
      setOverview(json.overview);
      setByPixel(json.by_pixel);
      setByMetaCampaign(json.by_meta_campaign ?? []);
    }
    setLoadingStats(false);
  }, []);

  const fetchPixels = useCallback(async () => {
    setLoadingPixels(true);
    const res = await fetch('/api/admin/pixels');
    if (res.status === 401) { adminLogout(); return; }
    const json = await res.json();
    if (json.success) setPixels(json.data);
    setLoadingPixels(false);
  }, []);

  const fetchPxList = useCallback(async (search: string, clientId: string, page: number) => {
    setPxListLoading(true);
    const params = new URLSearchParams({ page: String(page), ...(search && { search }), ...(clientId && { client_id: clientId }) });
    const res = await fetch(`/api/admin/pixels?${params}`);
    if (res.status === 401) { adminLogout(); return; }
    const json = await res.json();
    if (json.success) { setPxList(json.data); setPxListTotal(json.total); setPxListTotalPages(json.totalPages); }
    setPxListLoading(false);
  }, []);

  useEffect(() => { fetchClients(); }, [fetchClients]);
  useEffect(() => {
    fetchStats(allTime ? '' : fromDate, allTime ? '' : toDate, selectedClient, overviewSlugSearch, adAccountFilter);
  }, [fromDate, toDate, allTime, selectedClient, overviewSlugSearch, adAccountFilter, fetchStats]);
  useEffect(() => { fetchPixels(); }, [fetchPixels]);
  useEffect(() => { if (tab === 'campaigns') fetchPxList(pixelSlugSearch, pixelClientFilter, pxListPage); }, [tab, pixelSlugSearch, pixelClientFilter, pxListPage, fetchPxList]);

  async function handleSavePixel(form: typeof EMPTY_FORM) {
    setSaving(true);
    const body = {
      slug: form.slug, label: form.label, pixel_id: form.pixel_id,
      access_token: form.access_token, ad_account_id: form.ad_account_id || null,
      is_default: false, client_id: form.client_id,
    };
    console.log('[handleSavePixel] body:', JSON.stringify({ ...body, access_token: '***' }));
    const url    = editPixel ? `/api/admin/pixels/${editPixel.id}` : '/api/admin/pixels';
    const method = editPixel ? 'PUT' : 'POST';
    const res    = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const json   = await res.json();
    console.log('[handleSavePixel] response:', JSON.stringify(json));
    setSaving(false);
    if (json.success) {
      setShowPixelForm(false); setEditPixel(null);
      fetchPixels();
      fetchPxList(pixelSlugSearch, pixelClientFilter, pxListPage);
      fetchStats(allTime ? '' : fromDate, allTime ? '' : toDate, selectedClient, overviewSlugSearch, adAccountFilter);
    } else { alert(json.message ?? 'Error saving pixel'); }
  }

  async function handleDeletePixel(id: number) {
    const res  = await fetch(`/api/admin/pixels/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (json.success) {
      setDeleteConfirm(null); fetchPixels();
      fetchPxList(pixelSlugSearch, pixelClientFilter, pxListPage);
      fetchStats(allTime ? '' : fromDate, allTime ? '' : toDate, selectedClient, overviewSlugSearch, adAccountFilter);
    } else { alert(json.message ?? 'Delete failed'); }
  }

  const statCards = overview
    ? [
        { label: 'Purchases',   value: overview.total_purchases, color: '#15803D', bg: '#F0FDF4', icon: 'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z' },
        { label: 'CAPI Sent',   value: overview.capi_sent,       color: '#1D4ED8', bg: BLUE_LT,   icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
        { label: 'CAPI Issues', value: overview.capi_issues,     color: '#B91C1C', bg: '#FEF2F2', icon: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z' },
        { label: 'Organic (No Pixel)', value: overview.organic,  color: '#5A5148', bg: '#FAF8F4', icon: 'M12 4.5c-4.5 0-8 3.5-8 7.5s3.5 7.5 8 7.5 8-3.5 8-7.5-3.5-7.5-8-7.5zm0 0v15M4 12h16' },
      ]
    : [];

  return (
    <div>
      {/* Sub-tab nav */}
      <div className="flex items-center gap-1 mb-6">
        {(['overview', 'campaigns'] as MarketingTab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className="px-4 py-1.5 rounded-[8px] text-[11px] font-bold tracking-wide transition-all"
            style={{
              background: tab === t ? BLUE_MD : '#F1EDE6',
              border: `1.5px solid ${tab === t ? BLUE : '#E6E0D6'}`,
              color: tab === t ? BLUE : '#776D62',
            }}>
            {t === 'campaigns' ? 'Meta' : 'Overview'}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW TAB ── */}
      {tab === 'overview' && (
        <>
          {/* Filters */}
          <div className="flex items-center gap-2 flex-wrap mb-5">
            <button onClick={() => setAllTime((p) => !p)}
              className="px-3 py-1.5 rounded-[8px] text-[11px] font-bold transition-all"
              style={{
                background: allTime ? '#FEF6D8' : '#F1EDE6',
                border: `1.5px solid ${allTime ? '#D4A800' : '#E6E0D6'}`,
                color: allTime ? '#6B5000' : '#776D62',
              }}>
              All time
            </button>

            {(['from', 'to'] as const).map((side) => (
              <div key={side} className="relative flex items-center" style={{ opacity: allTime ? 0.4 : 1, transition: 'opacity .2s' }}>
                <svg className="absolute left-2.5 pointer-events-none" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#A39A8E" strokeWidth={2} strokeLinecap="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
                <input type="date"
                  value={side === 'from' ? fromDate : toDate}
                  max={side === 'from' ? toDate : undefined}
                  min={side === 'to' ? fromDate : undefined}
                  disabled={allTime}
                  onChange={(e) => side === 'from' ? setFromDate(e.target.value) : setToDate(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-[8px] text-[11px] font-semibold text-stone-600 outline-none focus:ring-2 focus:ring-amber-200"
                  style={{ background: '#FAF8F4', border: '1.5px solid #E6E0D6', cursor: allTime ? 'not-allowed' : 'pointer' }}
                />
                {side === 'from' && <span className="mx-1.5 text-[11px] font-semibold text-stone-400">to</span>}
              </div>
            ))}

            <select value={selectedClient} onChange={(e) => { setSelectedClient(e.target.value); setAdAccountFilter(''); }}
              className="px-3 py-1.5 rounded-[8px] text-[11px] font-semibold outline-none focus:ring-2 focus:ring-amber-200"
              style={{
                background: selectedClient ? BLUE_LT : '#FAF8F4',
                border: `1.5px solid ${selectedClient ? BLUE : '#E6E0D6'}`,
                color: selectedClient ? BLUE : '#776D62',
                cursor: 'pointer',
              }}>
              <option value="">All MediaBuyers</option>
              {clients.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
            </select>

            {/* Ad Account filter — scoped to selected media buyer */}
            {(() => {
              const filteredPixels = selectedClient
                ? pixels.filter((p) => String(p.client_id) === selectedClient)
                : pixels;
              return filteredPixels.some((p) => p.ad_account_id) ? (
                <select value={adAccountFilter} onChange={(e) => setAdAccountFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-[8px] text-[11px] font-semibold outline-none focus:ring-2 focus:ring-amber-200"
                  style={{
                    background: adAccountFilter ? '#FFF7ED' : '#FAF8F4',
                    border: `1.5px solid ${adAccountFilter ? '#F97316' : '#E6E0D6'}`,
                    color: adAccountFilter ? '#C2410C' : '#776D62',
                    cursor: 'pointer',
                  }}>
                  <option value="">All Ad Accounts</option>
                  {[...new Set(filteredPixels.map((p) => p.ad_account_id).filter((a): a is string => !!a))].map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              ) : null;
            })()}

            {/* Slug search */}
            <div className="relative">
              <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
              <input
                value={overviewSlugSearch}
                onChange={(e) => setOverviewSlugSearch(e.target.value)}
                placeholder="Search slug, pixel, act…"
                autoComplete="off"
                className="pl-7 pr-3 py-1.5 rounded-[8px] text-[11px] font-semibold outline-none focus:ring-2 focus:ring-amber-200"
                style={{
                  background: overviewSlugSearch ? BLUE_LT : '#FAF8F4',
                  border: `1.5px solid ${overviewSlugSearch ? BLUE : '#E6E0D6'}`,
                  color: '#3A322C',
                  width: 175,
                }}
              />
            </div>

            {(selectedClient || overviewSlugSearch || adAccountFilter) && (
              <button onClick={() => { setSelectedClient(''); setOverviewSlugSearch(''); setAdAccountFilter(''); }}
                className="px-2.5 py-1.5 rounded-[8px] text-[11px] font-semibold text-stone-500 hover:bg-stone-100 transition-colors"
                style={{ border: '1.5px solid #E6E0D6' }}>
                Clear
              </button>
            )}
          </div>

          {/* Stat cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            {loadingStats
              ? Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="rounded-[10px] px-4 py-4 animate-pulse bg-stone-100" style={{ height: 80 }} />
                ))
              : statCards.map((c) => (
                  <div key={c.label} className="rounded-[10px] px-4 py-4 flex items-center gap-3" style={{ background: c.bg, border: `1px solid ${c.color}22` }}>
                    <div className="w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0" style={{ background: c.color + '18' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={c.color} strokeWidth={2} strokeLinecap="round"><path d={c.icon} /></svg>
                    </div>
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[.15em] mb-0.5" style={{ color: c.color + 'AA' }}>{c.label}</p>
                      <p className="k-display text-[30px] leading-none" style={{ color: c.color }}>{c.value}</p>
                    </div>
                  </div>
                ))}
          </div>

          <div className="flex flex-col gap-4">
            {/* Tab switcher */}
            <div className="flex gap-2">
              {([{ key: 'campaign', label: 'By Campaign' }, { key: 'meta', label: 'By Meta Campaign' }] as const).map((t) => (
                <button key={t.key} onClick={() => setBrkTab(t.key)}
                  className="px-4 py-1.5 rounded-[8px] text-[11px] font-bold transition-all"
                  style={{
                    background: brkTab === t.key ? BLUE : '#FFFFFF',
                    border: `1.5px solid ${brkTab === t.key ? BLUE : '#E6E0D6'}`,
                    color: brkTab === t.key ? '#FFFFFF' : '#776D62',
                    
                  }}>
                  {t.label}
                </button>
              ))}
            </div>

            {brkTab === 'campaign' && (
              <BreakdownTable title="By Campaign" cols={['Campaign', 'MediaBuyer', 'Pixel / Ad Account', 'Purchases', 'CAPI', 'Issues']}
                loading={loadingStats} empty={byPixel.length === 0} emptyMsg="No pixels configured yet.">
                {byPixel.map((row) => (
                  <tr key={row.id} className="hover:bg-amber-50 transition-colors" style={{ borderBottom: '1px solid #FAF8F4' }}>
                    <td className="px-4 py-3">
                      <span className="text-[12px] font-bold text-stone-800 block">{row.label}</span>
                      <span className="text-[10px] text-stone-400 block mt-0.5">?c={row.slug}</span>
                    </td>
                    <td className="px-4 py-3">
                      {row.client_name
                        ? <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: BLUE_LT, color: BLUE, border: `1px solid ${BLUE_MD}` }}>{row.client_name}</span>
                        : <span className="text-[12px] text-stone-300">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[10px] text-stone-400 font-mono block">{row.pixel_id}</span>
                      {row.ad_account_id && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded mt-1 inline-block" style={{ background: '#FFF7ED', color: '#C2410C', border: '1px solid #FED7AA' }}>
                          {row.ad_account_id}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[13px] font-black text-stone-800">{row.purchases}</td>
                    <td className="px-4 py-3 text-[12px] font-bold text-stone-900">{row.capi_sent}</td>
                    <td className="px-4 py-3">
                      {Number(row.capi_issues) > 0
                        ? <span className="text-[12px] font-bold text-red-500">{row.capi_issues}</span>
                        : <span className="text-[12px] text-stone-300">—</span>}
                    </td>
                  </tr>
                ))}
              </BreakdownTable>
            )}

            {brkTab === 'meta' && (
              <BreakdownTable title="By Meta Campaign" cols={['Meta Cmp Name / ID', 'Campaign', 'MediaBuyer', 'Pixel / Ad Account', 'Purchases', 'CAPI', 'Issues']}
                loading={loadingStats} empty={byMetaCampaign.length === 0} emptyMsg="No Meta campaign data yet.">
                {byMetaCampaign.map((row) => (
                  <tr key={row.meta_campaign_id} className="hover:bg-amber-50 transition-colors" style={{ borderBottom: '1px solid #FAF8F4' }}>
                    <td className="px-4 py-3">
                      <span className="text-[12px] font-bold text-stone-800 block">{row.meta_campaign_name ?? '—'}</span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded inline-block mt-0.5 w-fit" style={{ background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE' }}>{row.meta_campaign_id}</span>
                    </td>
                    <td className="px-4 py-3">
                      {row.campaign_slug ? (
                        <>
                          <span className="text-[12px] font-bold text-stone-800 block">{row.pixel_label ?? row.campaign_slug}</span>
                          <span className="text-[10px] text-stone-400 block mt-0.5">?c={row.campaign_slug}</span>
                        </>
                      ) : <span className="text-[12px] text-stone-300">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      {row.client_name
                        ? <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: BLUE_LT, color: BLUE, border: `1px solid ${BLUE_MD}` }}>{row.client_name}</span>
                        : <span className="text-[12px] text-stone-300">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[10px] text-stone-400 font-mono block">{row.pixel_id ?? '—'}</span>
                      {row.ad_account_id && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded mt-1 inline-block" style={{ background: '#FFF7ED', color: '#C2410C', border: '1px solid #FED7AA' }}>
                          {row.ad_account_id}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[13px] font-black text-stone-800">{row.purchases}</td>
                    <td className="px-4 py-3 text-[12px] font-bold text-stone-900">{row.capi_sent}</td>
                    <td className="px-4 py-3">
                      {Number(row.capi_issues) > 0
                        ? <span className="text-[12px] font-bold text-red-500">{row.capi_issues}</span>
                        : <span className="text-[12px] text-stone-300">—</span>}
                    </td>
                  </tr>
                ))}
              </BreakdownTable>
            )}
          </div>
        </>
      )}

      {/* ── PIXELS TAB ── */}
      {tab === 'campaigns' && (
        <div>
          <div className="flex items-center gap-3 mb-4 flex-wrap">
            <select
              value={pixelClientFilter}
              onChange={(e) => { setPixelClientFilter(e.target.value); setPxListPage(1); }}
              className="px-3 py-1.5 rounded-[8px] text-[11px] font-semibold outline-none focus:ring-2 focus:ring-amber-200"
              style={{
                background: pixelClientFilter ? BLUE_LT : '#FFFFFF',
                border: `1.5px solid ${pixelClientFilter ? BLUE : '#E6E0D6'}`,
                color: pixelClientFilter ? BLUE : '#A39A8E',
                cursor: clients.length === 0 ? 'not-allowed' : 'pointer',
              }}
              disabled={clients.length === 0}
            >
              <option value="">{clients.length === 0 ? 'No MediaBuyers' : 'All MediaBuyers'}</option>
              {clients.map((c) => (
                <option key={c.id} value={String(c.id)}>{c.name}</option>
              ))}
            </select>

            {/* Slug search */}
            <div className="relative">
              <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
              <input
                value={pixelSlugSearch}
                onChange={(e) => { setPixelSlugSearch(e.target.value); setPxListPage(1); }}
                placeholder="Search slug, pixel, act…"
                className="pl-7 pr-3 py-1.5 rounded-[8px] text-[11px] font-semibold outline-none focus:ring-2 focus:ring-amber-200"
                style={{
                  background: pixelSlugSearch ? BLUE_LT : '#FFFFFF',
                  border: `1.5px solid ${pixelSlugSearch ? BLUE : '#E6E0D6'}`,
                  color: '#3A322C',
                  width: 175,
                }}
                autoComplete="off"
              />
            </div>

            {(pixelClientFilter || pixelSlugSearch) && (
              <button onClick={() => { setPixelClientFilter(''); setPixelSlugSearch(''); setPxListPage(1); }}
                className="px-2.5 py-1.5 rounded-[8px] text-[11px] font-semibold text-stone-500 hover:bg-stone-100 transition-colors"
                style={{ border: '1.5px solid #E6E0D6' }}>
                Clear
              </button>
            )}

            {!showPixelForm && !editPixel && (
              <button onClick={() => setShowPixelForm(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-[12px] font-bold text-white shrink-0 transition-all hover:opacity-90 ml-auto"
                style={{ background: BLUE }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                New pixel
              </button>
            )}
          </div>

          {showPixelForm && (
            <PixelForm initial={EMPTY_FORM} onSave={handleSavePixel} onCancel={() => setShowPixelForm(false)} saving={saving} clients={clients} />
          )}
          {editPixel && (
            <PixelForm
              initial={{ slug: editPixel.slug, label: editPixel.label, pixel_id: editPixel.pixel_id,
                access_token: editPixel.access_token, ad_account_id: editPixel.ad_account_id ?? '',
                client_id: editPixel.client_id ? String(editPixel.client_id) : '' }}
              onSave={handleSavePixel} onCancel={() => setEditPixel(null)} saving={saving} clients={clients}
            />
          )}

          {pxListLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-16 rounded-[8px] animate-pulse bg-stone-100" />
              ))}
            </div>
          ) : pxList.length === 0 && !showPixelForm ? (
            <p className="text-[13px] text-stone-400 py-6">No pixels configured yet. Add one to start tracking.</p>
          ) : (
            <div className="space-y-2">
              {pxList.map((px) => (
                <div key={px.id} className="flex items-center gap-4 px-4 py-3.5 rounded-[8px] hover:shadow-sm transition-all"
                  style={card}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[13px] font-bold text-stone-800">{px.label}</span>
                      {px.is_default && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: BLUE_MD, color: BLUE }}>DEFAULT</span>
                      )}
                      {px.client_name && (
                        <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded" style={{ background: '#F0FDF4', color: '#15803D', border: '1px solid #BBF7D0' }}>{px.client_name}</span>
                      )}
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded" style={{ background: '#FAF8F4', color: '#776D62', border: '1px solid #E6E0D6' }}>{px.slug}</span>
                    </div>

                    {/* Full campaign link with copy */}
                    <div className="flex items-center gap-2 mt-1.5">
                      <code className="text-[11px] px-2 py-1 rounded-[6px] font-mono truncate max-w-xs sm:max-w-sm md:max-w-md select-all"
                        style={{ background: BLUE_LT, color: BLUE, border: `1px solid ${BLUE_MD}` }}>
                        {baseUrl}/?c={px.slug}&amp;meta_campaign_id={'{{campaign.id}}'}&amp;meta_campaign_name={'{{campaign.name}}'}
                      </code>
                      <button
                        onClick={() => copyLink(px.slug)}
                        title="Copy link"
                        className="flex items-center gap-1 px-2 py-1 rounded-[6px] text-[10px] font-bold shrink-0 transition-all"
                        style={{
                          background: copiedSlug === px.slug ? '#F0FDF4' : BLUE_LT,
                          color: copiedSlug === px.slug ? '#15803D' : BLUE,
                          border: `1px solid ${copiedSlug === px.slug ? '#BBF7D0' : BLUE_MD}`,
                        }}>
                        {copiedSlug === px.slug ? (
                          <>
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><polyline points="20 6 9 17 4 12" /></svg>
                            Copied!
                          </>
                        ) : (
                          <>
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" /></svg>
                            Copy
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <span className="text-[10px] text-stone-400 font-mono px-2 py-0.5 rounded" style={{ background: '#FAF8F4', border: '1px solid #E6E0D6' }}>
                        Pixel: {px.pixel_id}
                      </span>
                      {px.ad_account_id && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded" style={{ background: '#FFF7ED', color: '#C2410C', border: '1px solid #FED7AA' }}>
                          Act: {px.ad_account_id}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {deleteConfirm === px.id ? (
                      <>
                        <span className="text-[11px] text-stone-500">Delete?</span>
                        <button onClick={() => setDeleteConfirm(null)} className="px-2.5 py-1 rounded-[6px] text-[11px] font-bold text-stone-500" style={{ background: '#F1EDE6', border: '1px solid #E6E0D6' }}>No</button>
                        <button onClick={() => handleDeletePixel(px.id)} className="px-2.5 py-1 rounded-[6px] text-[11px] font-bold text-white" style={{ background: '#DC2626' }}>Yes</button>
                      </>
                    ) : (
                      <>
                        <button onClick={() => { setEditPixel(px); setShowPixelForm(false); }}
                          className="px-3 py-1.5 rounded-[8px] text-[11px] font-bold text-stone-600 hover:bg-stone-100 transition-colors"
                          style={{ background: '#F1EDE6', border: '1px solid #E6E0D6' }}>Edit</button>
                        <button onClick={() => setDeleteConfirm(px.id)}
                          className="px-3 py-1.5 rounded-[8px] text-[11px] font-bold transition-colors"
                          style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}>Delete</button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {pxListTotalPages > 1 && (
            <div className="mt-3 flex items-center justify-between px-1">
              <button disabled={pxListPage <= 1} onClick={() => setPxListPage(p => p - 1)}
                className="px-3 py-1.5 rounded-[8px] text-[11px] font-semibold text-stone-500 disabled:opacity-40 hover:bg-stone-100 transition-colors"
                style={{ border: '1.5px solid #E6E0D6' }}>← Prev</button>
              <span className="text-[11px] text-stone-400">Page {pxListPage} / {pxListTotalPages} · {pxListTotal} total</span>
              <button disabled={pxListPage >= pxListTotalPages} onClick={() => setPxListPage(p => p + 1)}
                className="px-3 py-1.5 rounded-[8px] text-[11px] font-semibold text-stone-500 disabled:opacity-40 hover:bg-stone-100 transition-colors"
                style={{ border: '1.5px solid #E6E0D6' }}>Next →</button>
            </div>
          )}
        </div>
      )}

    </div>
  );
}

/* ── Ad Mapping Panel (ads whose URL has no ?c=) ─────────── */
interface AdMapping {
  id: number; ad_id: string | null; adset_id: string | null; campaign_id: string | null; slug: string;
  campaign_name: string | null; adset_name: string | null; ad_name: string | null;
  note: string | null; is_active: boolean; created_at: string;
  pixel_label: string | null; pixel_id: string | null; conversions: number; via_mapping: number;
}
type MappingForm = {
  ad_id: string; adset_id: string; campaign_id: string; ad_name: string; adset_name: string; campaign_name: string;
  slug: string; note: string; is_active: boolean;
};
const EMPTY_MAPPING: MappingForm = { ad_id: '', adset_id: '', campaign_id: '', ad_name: '', adset_name: '', campaign_name: '', slug: '', note: '', is_active: true };
const isMetaIdInput = (v: string) => v === '' || /^\d{5,30}$/.test(v);

// The id a mapping is matched on: its most specific one
function mappingKey(m: { ad_id: string | null; adset_id: string | null }) {
  return m.ad_id ? 'ad' : m.adset_id ? 'adset' : 'campaign';
}

function LevelCell({ id, name, active }: { id: string | null; name: string | null; active: boolean }) {
  if (!id && !name) return <span className="text-[12px] text-stone-300">—</span>;
  return (
    <div className="flex flex-col gap-1">
      {id && (
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded inline-block w-fit select-all whitespace-nowrap"
          style={active
            ? { background: '#ECFDF5', color: '#047857', border: '1px solid #A7F3D0', fontWeight: 700 }
            : { background: '#FAF8F4', color: '#776D62', border: '1px solid #E6E0D6' }}
          title={active ? 'Isi ID se match hota hai' : 'Sirf jaankari — URL mein na ho to payment mein save hoti hai'}>
          {id}
        </span>
      )}
      {name && <span className="text-[11px] font-semibold text-stone-600">{name}</span>}
    </div>
  );
}

function AdMappingsPanel() {
  const [rows, setRows]       = useState<AdMapping[]>([]);
  const [pixels, setPixels]   = useState<{ slug: string; label: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm]       = useState<MappingForm | null>(null);
  const [editId, setEditId]   = useState<number | null>(null);
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState('');
  const [delConfirm, setDelConfirm] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/admin/ad-mappings');
    if (res.status === 401) { adminLogout(); return; }
    const json = await res.json();
    if (json.success) { setRows(json.data); setPixels(json.pixels); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = <K extends keyof MappingForm>(k: K, v: MappingForm[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  async function save() {
    if (!form) return;
    setSaving(true); setError('');
    const res = await fetch(editId ? `/api/admin/ad-mappings/${editId}` : '/api/admin/ad-mappings', {
      method: editId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
    });
    const json = await res.json();
    setSaving(false);
    if (!json.success) { setError(json.message ?? 'Save failed'); return; }
    setForm(null); setEditId(null); load();
  }

  async function toggle(m: AdMapping) {
    await fetch(`/api/admin/ad-mappings/${m.id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...m, is_active: !m.is_active }),
    });
    load();
  }

  async function remove(id: number) {
    await fetch(`/api/admin/ad-mappings/${id}`, { method: 'DELETE' });
    setDelConfirm(null); load();
  }

  const idsValid = !!form && isMetaIdInput(form.ad_id) && isMetaIdInput(form.adset_id) && isMetaIdInput(form.campaign_id);
  const hasId = !!form && !!(form.ad_id || form.adset_id || form.campaign_id);
  const canSave = idsValid && hasId && !!form?.slug;
  const matchOn = form ? (form.ad_id ? 'Ad ID' : form.adset_id ? 'Adset ID' : form.campaign_id ? 'Campaign ID' : '') : '';

  const levelInputs = (idKey: 'ad_id' | 'adset_id' | 'campaign_id', nameKey: 'ad_name' | 'adset_name' | 'campaign_name', label: string, hint: string) => (
    <div className="rounded-[8px] p-3" style={{ background: '#fff', border: '1px solid #EDE8E0' }}>
      <p className="text-[11px] font-bold text-stone-700 mb-2">{label} <span className="font-semibold text-stone-400">· {hint}</span></p>
      <label className={labelCls}>{label} ID</label>
      <input value={form?.[idKey] ?? ''} onChange={(e) => set(idKey, e.target.value.replace(/\D/g, ''))}
        placeholder="optional" inputMode="numeric" className={inputCls + ' font-mono mb-2'} style={inputStyle} />
      <label className={labelCls}>{label} name</label>
      <input value={form?.[nameKey] ?? ''} onChange={(e) => set(nameKey, e.target.value)}
        placeholder="optional" className={inputCls} style={inputStyle} />
    </div>
  );

  return (
    <div className="fu">
      <div className="rounded-[10px] px-4 py-3 mb-4 text-[12px] leading-relaxed text-stone-600" style={{ background: BLUE_LT, border: `1px solid ${BLUE_MD}` }}>
        Jis ad ke URL mein <b>?c=</b> nahi laga, uska pixel yahan se set karo — ad edit karke review mein bhejne ki zaroorat nahi.
        Ek mapping mein <b>Ad</b>, <b>Adset</b> aur <b>Campaign</b> — teeno ki ID aur naam daal sakte ho (kam se kam ek ID).
        <span className="block mt-1 text-stone-500">
          Match <b>sabse specific ID</b> se hota hai (Ad → Adset → Campaign, <span className="font-mono text-[11px] px-1 rounded" style={{ background: '#ECFDF5', color: '#047857' }}>hara</span> wala).
          Baaki IDs aur naam batate hain ki ad kis adset / campaign ka hai — URL mein na hon to wahi lead aur payment mein save honge.
          Bina mapping: campaign ka purana slug → default pixel.
        </span>
      </div>

      <div className="flex justify-end mb-4">
        {!form && (
          <button onClick={() => { setForm({ ...EMPTY_MAPPING, slug: pixels[0]?.slug ?? '' }); setEditId(null); setError(''); }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-[12px] font-bold text-white transition-all hover:opacity-90"
            style={{ background: BLUE }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            Add mapping
          </button>
        )}
      </div>

      {form && (
        <div className="rounded-[10px] p-5 mb-4" style={{ ...card, background: '#FAF8F4' }}>
          <p className="text-[13px] font-bold text-stone-800 mb-4">{editId ? 'Edit mapping' : 'Add mapping'}</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-1">
            {levelInputs('ad_id', 'ad_name', 'Ad', 'utm_content')}
            {levelInputs('adset_id', 'adset_name', 'Adset', 'utm_term')}
            {levelInputs('campaign_id', 'campaign_name', 'Campaign', 'utm_id')}
          </div>
          <p className="text-[11px] mb-3" style={{ color: matchOn ? '#047857' : '#776D62' }}>
            {matchOn ? <>Match hoga: <b>{matchOn}</b> se · baaki ID / naam lead aur payment mein save honge</> : 'Kam se kam ek ID daalo'}
            {form && !idsValid && <span className="text-red-500"> · ID sirf digits (5–30)</span>}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
            <div>
              <label className={labelCls}>Pixel (slug)</label>
              <select value={form.slug} onChange={(e) => set('slug', e.target.value)}
                className={inputCls} style={{ ...inputStyle, cursor: 'pointer' }}>
                <option value="" disabled>— select pixel —</option>
                {pixels.map((p) => <option key={p.slug} value={p.slug}>{p.slug} — {p.label}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Note (optional)</label>
              <input value={form.note} onChange={(e) => set('note', e.target.value)}
                placeholder="e.g. URL mein c= nahi hai" className={inputCls} style={inputStyle} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-[12px] text-stone-600 mb-4 cursor-pointer w-fit">
            <input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} /> Active
          </label>
          {error && <p className="text-[12px] text-red-600 mb-3">{error}</p>}
          <div className="flex items-center gap-2">
            <button onClick={save} disabled={saving || !canSave}
              className="px-4 py-2 rounded-[8px] text-[12px] font-bold text-white transition-all disabled:opacity-40" style={{ background: BLUE }}>
              {saving ? 'Saving…' : 'Save mapping'}
            </button>
            <button onClick={() => { setForm(null); setEditId(null); }}
              className="px-4 py-2 rounded-[8px] text-[12px] font-semibold text-stone-500 hover:bg-stone-100 transition-colors"
              style={{ background: '#F1EDE6', border: '1px solid #E6E0D6' }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="rounded-[10px] overflow-hidden" style={card}>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr style={{ background: '#FAF8F4', borderBottom: '1px solid #EDE8E0' }}>
                {['Ad', 'Adset', 'Campaign', 'Pixel', 'Note', 'Conversions', 'Status', ''].map((h) => (
                  <th key={h} className="px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-stone-400 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="px-5 py-10 text-center text-[13px] text-stone-400">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={8} className="px-5 py-10 text-center text-[13px] text-stone-400">Koi mapping nahi — &quot;Add mapping&quot; se banao</td></tr>
              ) : rows.map((m) => {
                const key = mappingKey(m);
                return (
                  <tr key={m.id} style={{ borderBottom: '1px solid #F3EFE8', opacity: m.is_active ? 1 : 0.5 }}>
                    <td className="px-5 py-3.5"><LevelCell id={m.ad_id} name={m.ad_name} active={key === 'ad'} /></td>
                    <td className="px-5 py-3.5"><LevelCell id={m.adset_id} name={m.adset_name} active={key === 'adset'} /></td>
                    <td className="px-5 py-3.5"><LevelCell id={m.campaign_id} name={m.campaign_name} active={key === 'campaign'} /></td>
                    <td className="px-5 py-3.5">
                      <span className="text-[12px] font-bold text-stone-800">{m.slug}</span>
                      {m.pixel_label && <span className="block text-[10px] text-stone-400">{m.pixel_label}</span>}
                    </td>
                    <td className="px-5 py-3.5 text-[11px] text-stone-500 max-w-[220px]">{m.note ?? <span className="text-stone-300">—</span>}</td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="text-[12px] font-bold text-stone-800" title="Jinka pixel isi mapping ne chuna">{m.via_mapping} <span className="text-[10px] font-semibold text-emerald-700">via mapping</span></span>
                      <span className="block text-[10px] text-stone-400" title="Is ID ke is pixel par kul conversions (URL ?c= wale bhi)">{m.conversions} total</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <button onClick={() => toggle(m)}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap"
                        style={m.is_active ? { background: '#F0FDF4', color: '#15803D', border: '1px solid #BBF7D0' } : { background: '#FAF8F4', color: '#776D62', border: '1px solid #E6E0D6' }}>
                        {m.is_active ? 'Active' : 'Paused'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-right">
                      {delConfirm === m.id ? (
                        <span className="inline-flex items-center gap-2">
                          <button onClick={() => remove(m.id)} className="text-[11px] font-bold text-red-600">Delete?</button>
                          <button onClick={() => setDelConfirm(null)} className="text-[11px] font-semibold text-stone-400">Cancel</button>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-3">
                          <button onClick={() => {
                            setForm({ ad_id: m.ad_id ?? '', adset_id: m.adset_id ?? '', campaign_id: m.campaign_id ?? '',
                              ad_name: m.ad_name ?? '', adset_name: m.adset_name ?? '', campaign_name: m.campaign_name ?? '',
                              slug: m.slug, note: m.note ?? '', is_active: m.is_active });
                            setEditId(m.id); setError('');
                          }} className="text-[11px] font-semibold text-stone-500 hover:text-stone-800">Edit</button>
                          <button onClick={() => setDelConfirm(m.id)} className="text-[11px] font-semibold text-red-400 hover:text-red-600">Delete</button>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}


/* Where the payment's pixel came from */
const VIA_STYLE: Record<string, { label: string; bg: string; color: string; border: string; title: string }> = {
  url:     { label: 'URL ?c=',  bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE', title: 'Ad URL mein ?c= tha' },
  mapping: { label: 'Mapping',  bg: '#ECFDF5', color: '#047857', border: '#A7F3D0', title: 'Ad Mapping se pixel chuna gaya' },
  history: { label: 'Auto',     bg: '#FFFBEB', color: '#B45309', border: '#FDE68A', title: 'Campaign ke purane data se pixel chuna gaya' },
  default: { label: 'Default',  bg: '#FAF8F4', color: '#776D62', border: '#E6E0D6', title: 'Default pixel' },
  manual:  { label: 'Manual',   bg: '#F5F3FF', color: '#7C3AED', border: '#DDD6FE', title: 'Haath se attribute kiya gaya' },
};
function ViaBadge({ via, mappingId }: { via: string | null; mappingId: number | null }) {
  const v = via ? VIA_STYLE[via] : null;
  if (!v) return null;
  return (
    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded inline-block w-fit whitespace-nowrap" title={v.title}
      style={{ background: v.bg, color: v.color, border: `1px solid ${v.border}` }}>
      {v.label}{via === 'mapping' && mappingId ? ` #${mappingId}` : ''}
    </span>
  );
}

/* ── GST Invoice settings ──────────────────────────────── */
type InvType = 'gst' | 'non-gst';
type GstByKey = 'kaamaott' | 'zenzworld';
interface InvSettings { invoiceCus: boolean; invoiceType: InvType; gstBy: GstByKey; siteCode: string }
interface GstCompanyRow {
  key: GstByKey; legal_name: string; trade_name: string | null; gstin: string | null; pan: string | null;
  address: string | null; state_code: string | null; email: string | null; phone: string | null;
  sac: string; gst_rate: number; invoice_prefix: string;
}
const GST_BY_NAME: Record<GstByKey, string> = { kaamaott: 'Kaama OTT', zenzworld: 'Zenz World' };

function SettingRow<T extends string | boolean>({ title, hint, value, options, onSet, busy }: {
  title: string; hint: string; value: T;
  options: { value: T; label: string }[]; onSet: (v: T) => void; busy: boolean;
}) {
  return (
    <div className="px-5 py-4 flex flex-wrap items-center gap-4" style={{ borderBottom: '1px solid #F1EDE6' }}>
      <div className="flex-1 min-w-[220px]">
        <p className="m-0 text-[13px] font-bold text-stone-800">{title}</p>
        <p className="m-0 mt-0.5 text-[11px] text-stone-400">{hint}</p>
      </div>
      <div className="flex items-center gap-2">
        {options.map((o) => (
          <button key={String(o.value)} disabled={busy} onClick={() => onSet(o.value)}
            className="px-3.5 py-1.5 rounded-[8px] text-[11px] font-bold transition-all disabled:opacity-50"
            style={{
              background: value === o.value ? BLUE : '#FFFFFF',
              border: `1.5px solid ${value === o.value ? BLUE : '#E6E0D6'}`,
              color: value === o.value ? '#FFFFFF' : '#776D62',
            }}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function CompanyForm({ company, active, onSaved }: { company: GstCompanyRow; active: boolean; onSaved: (s: InvSettings, c: GstCompanyRow[]) => void }) {
  const toForm = (c: GstCompanyRow) => ({
    legal_name: c.legal_name ?? '', trade_name: c.trade_name ?? '', gstin: c.gstin ?? '', pan: c.pan ?? '',
    address: c.address ?? '', state_code: c.state_code ?? '', email: c.email ?? '', phone: c.phone ?? '',
    sac: c.sac ?? '998433', gst_rate: String(c.gst_rate ?? 18), invoice_prefix: c.invoice_prefix ?? '',
  });
  const [f, setF] = useState(() => toForm(company));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: keyof ReturnType<typeof toForm>) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      const res = await fetch('/api/admin/invoice-settings', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company: company.key, data: { ...f, gst_rate: Number(f.gst_rate) } }),
      });
      if (res.status === 401) { adminLogout(); return; }
      const json = await res.json();
      if (json.success) {
        onSaved(json.settings, json.companies);
        const fresh = (json.companies as GstCompanyRow[]).find((c) => c.key === company.key);
        if (fresh) setF(toForm(fresh));
        setMsg({ ok: true, text: 'Saved' });
      } else setMsg({ ok: false, text: json.message ?? 'Save failed' });
    } catch { setMsg({ ok: false, text: 'Save failed' }); }
    finally { setSaving(false); }
  };

  const fields: { k: keyof ReturnType<typeof toForm>; label: string; ph?: string; mono?: boolean }[] = [
    { k: 'legal_name', label: 'Sold by *', ph: 'Invoice par yahi naam chhapega, jaise Kaama OTT' },
    { k: 'gstin', label: 'GSTIN', ph: '27ABCDE1234F1Z5', mono: true },
    { k: 'pan', label: 'PAN', ph: 'ABCDE1234F', mono: true },
    { k: 'email', label: 'Email', ph: 'billing@…' },
    { k: 'phone', label: 'Phone', ph: '+91…' },
    { k: 'sac', label: 'SAC code', ph: '998433', mono: true },
    { k: 'gst_rate', label: 'GST rate %', ph: '18', mono: true },
    { k: 'invoice_prefix', label: 'Invoice prefix (1–2)', ph: 'KO', mono: true },
  ];

  return (
    <div className="rounded-[10px] overflow-hidden" style={card}>
      <div className="px-5 py-3.5 flex items-center gap-2" style={{ borderBottom: '1px solid #F1EDE6', background: '#FAF8F4' }}>
        <span className="text-[13px] font-bold text-stone-800">{GST_BY_NAME[company.key]}</span>
        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded" style={{ background: '#FFFFFF', color: '#776D62', border: '1px solid #E6E0D6' }}>{company.key}</span>
        {active && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: BLUE_MD, color: BLUE }}>INVOICE ISSE BAN RAHA HAI</span>}
        {!company.gstin && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}>GSTIN MISSING</span>}
      </div>
      <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {fields.map((x) => (
          <div key={x.k}>
            <label className={labelCls}>{x.label}</label>
            <input value={f[x.k]} onChange={set(x.k)} placeholder={x.ph} autoComplete="off"
              className={`${inputCls}${x.mono ? ' font-mono' : ''}`} style={inputStyle} />
          </div>
        ))}
        <div>
          <label className={labelCls}>State (GSTIN wala)</label>
          <select value={f.state_code} onChange={set('state_code')} className={inputCls} style={inputStyle}>
            <option value="">— GSTIN se le lo —</option>
            {INDIAN_STATES.map((s) => <option key={s.code} value={s.code}>{s.code} · {s.name}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls}>Registered address</label>
          <textarea value={f.address} onChange={set('address')} rows={3} placeholder="Building, street, city, PIN"
            className={inputCls} style={inputStyle} />
        </div>
      </div>
      <div className="px-5 pb-5 flex items-center gap-3">
        <button onClick={save} disabled={saving}
          className="px-4 py-2 rounded-[10px] text-[12px] font-bold text-white disabled:opacity-60" style={{ background: BLUE }}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        {msg && <span className="text-[12px] font-semibold" style={{ color: msg.ok ? '#15803D' : '#B91C1C' }}>{msg.text}</span>}
      </div>
    </div>
  );
}

function SiteCodeRow({ value, onSave, busy }: { value: string; onSave: (v: string) => void; busy: boolean }) {
  // Re-mounted (key) when the saved value changes, so the input always starts from it
  const [v, setV] = useState(value);
  const clean = v.trim().toUpperCase();
  return (
    <div className="px-5 py-4 flex flex-wrap items-center gap-4">
      <div className="flex-1 min-w-[220px]">
        <p className="m-0 text-[13px] font-bold text-stone-800">Site code (invoice number mein)</p>
        <p className="m-0 mt-0.5 text-[11px] text-stone-400">
          2 letters, company prefix ke baad aata hai — har site ka alag rakho taaki number kabhi na takraye.
          Example: <span className="font-mono font-bold text-stone-600">KO/{clean || value}/26/000001</span>
        </p>
      </div>
      <div className="flex items-center gap-2">
        <input value={v} onChange={(e) => setV(e.target.value.toUpperCase().slice(0, 2))} maxLength={2}
          className="w-16 px-3 py-1.5 rounded-[8px] text-[12px] font-mono font-bold text-center text-stone-800 bg-white border outline-none focus:ring-2 focus:ring-amber-200"
          style={inputStyle} />
        <button disabled={busy || clean === value || !/^[A-Z0-9]{2}$/.test(clean)} onClick={() => onSave(clean)}
          className="px-3.5 py-1.5 rounded-[8px] text-[11px] font-bold text-white disabled:opacity-40" style={{ background: BLUE }}>
          Save
        </button>
      </div>
    </div>
  );
}

function InvoicePanel() {
  const [settings, setSettings] = useState<InvSettings | null>(null);
  const [companies, setCompanies] = useState<GstCompanyRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    fetch('/api/admin/invoice-settings')
      .then(async (r) => {
        if (r.status === 401) { adminLogout(); return; }
        const json = await r.json();
        if (json.success) { setSettings(json.settings); setCompanies(json.companies); }
        else setErr(json.message ?? 'Load failed');
      })
      .catch(() => setErr('Load failed — database migration chali hai?'));
  }, []);

  const setSetting = async (setting: keyof InvSettings, value: string | boolean) => {
    setBusy(true); setErr('');
    try {
      const res = await fetch('/api/admin/invoice-settings', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ setting, value }),
      });
      if (res.status === 401) { adminLogout(); return; }
      const json = await res.json();
      if (json.success) { setSettings(json.settings); setCompanies(json.companies); }
      else setErr(json.message ?? 'Update failed');
    } catch { setErr('Update failed'); }
    finally { setBusy(false); }
  };

  if (!settings) {
    return err
      ? <p className="text-[13px] text-red-600">{err}</p>
      : <div className="h-40 rounded-[10px] animate-pulse bg-stone-100" />;
  }
  const active = companies.find((c) => c.key === settings.gstBy);

  return (
    <div className="flex flex-col gap-6">
      {settings.invoiceType === 'gst' && active && !active.gstin && (
        <div className="rounded-[10px] px-4 py-3 text-[12px] font-semibold" style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}>
          {GST_BY_NAME[active.key]} ka GSTIN nahi bhara hai — jab tak nahi bharoge, GST invoice nahi banega. Neeche bharo.
        </div>
      )}
      {err && <p className="m-0 text-[12px] font-semibold text-red-600">{err}</p>}

      <div className="rounded-[10px] overflow-hidden" style={card}>
        <SettingRow title="Customer ko invoice dikhe (invoice_cus)"
          hint="Off: customer ko invoice nahi dikhega, sirf admin ko Payments mein. Invoice dono case mein banega."
          value={settings.invoiceCus}
          options={[{ value: true, label: 'On' }, { value: false, label: 'Off' }]}
          onSet={(v) => setSetting('invoiceCus', v)} busy={busy} />
        <SettingRow title="Invoice type"
          hint="GST: tax invoice, GST alag dikhega (price ke andar). Non-GST: sirf total amount."
          value={settings.invoiceType}
          options={[{ value: 'gst' as InvType, label: 'GST' }, { value: 'non-gst' as InvType, label: 'Non-GST' }]}
          onSet={(v) => setSetting('invoiceType', v)} busy={busy} />
        <SettingRow title="Invoice kis company se (gstby)"
          hint="Naye payments ka invoice is company ke naam aur GSTIN se banega."
          value={settings.gstBy}
          options={[{ value: 'kaamaott' as GstByKey, label: 'Kaama OTT' }, { value: 'zenzworld' as GstByKey, label: 'Zenz World' }]}
          onSet={(v) => setSetting('gstBy', v)} busy={busy} />
        <SiteCodeRow key={settings.siteCode} value={settings.siteCode} onSave={(v) => setSetting('siteCode', v)} busy={busy} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {companies.map((c) => (
          <CompanyForm key={c.key} company={c} active={c.key === settings.gstBy}
            onSaved={(s, cs) => { setSettings(s); setCompanies(cs); }} />
        ))}
      </div>
    </div>
  );
}

function InvoiceCell({ row, onIssued }: { row: PaymentRow; onIssued: () => void }) {
  const [busy, setBusy] = useState(false);
  if (row.invoice_no) {
    return (
      <a href={`/api/admin/invoice?paymentId=${row.payment_id}`} target="_blank" rel="noopener"
        className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded whitespace-nowrap no-underline"
        style={{ background: BLUE_LT, color: BLUE, border: `1px solid ${BLUE_MD}` }}>
        {row.invoice_no}
      </a>
    );
  }
  if (row.payment_status !== 'success') return <span className="text-[12px] text-stone-300">—</span>;
  const issue = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/invoice', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentId: row.payment_id }),
      });
      if (res.status === 401) { adminLogout(); return; }
      const json = await res.json();
      if (json.success) onIssued();
      else alert(json.message ?? 'Invoice nahi bana');
    } catch { alert('Invoice nahi bana'); }
    finally { setBusy(false); }
  };
  return (
    <button onClick={issue} disabled={busy}
      className="text-[10px] font-bold px-2 py-1 rounded-[6px] whitespace-nowrap disabled:opacity-50"
      style={{ background: '#FFFFFF', color: '#776D62', border: '1.5px solid #E6E0D6' }}>
      {busy ? '…' : 'Generate'}
    </button>
  );
}

const ADMIN_NAV: { key: AdminTab; label: string; icon: string }[] = [
            { key: 'payments',    label: 'Payments',    icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z' },
            { key: 'subscriptions', label: 'Subscriptions', icon: 'M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z' },
            { key: 'marketing',   label: 'Marketing',   icon: 'M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z' },
            { key: 'adMappings',  label: 'Ad Mapping',  icon: 'M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71' },
            { key: 'mediaBuyers', label: 'Media Buyers', icon: 'M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75' },
            { key: 'invoices',    label: 'GST Invoice', icon: 'M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z' },
];

const ADMIN_TITLES: Record<AdminTab, [string, string]> = {
  payments:      ['Payments', 'Har payment — status, campaign aur source ke saath.'],
  subscriptions: ['Subscriptions', 'Kiske paas access hai, kab tak — aur kisi ko bhi free access do.'],
  marketing:     ['Marketing', 'Pixels, attribution aur conversion analytics.'],
  adMappings:    ['Ad Mapping', 'Bina ?c= wale ads ko Ad / Adset / Campaign ID se sahi pixel par bhejo.'],
  mediaBuyers:   ['Media Buyers', 'Media buyers jo pixels aur campaigns chalate hain.'],
  invoices:      ['GST Invoice', 'Invoice settings aur dono companies ki GST details.'],
};

/* ── Main Admin Dashboard ───────────────────────────────── */
export default function AdminDashboard() {
  const [adminTab, setAdminTab]             = useState<AdminTab>('payments');
  const [rows, setRows]                     = useState<PaymentRow[]>([]);
  const [stats, setStats]                   = useState<Stats | null>(null);
  const [page, setPage]                     = useState(1);
  const [total, setTotal]                   = useState(0);
  const [loading, setLoading]               = useState(true);
  const [logoutConfirm, setLogoutConfirm]   = useState(false);
  const [statusFilter, setStatusFilter]     = useState<StatusFilter>('success');
  const [fromDate, setFromDate]             = useState(todayStr);
  const [toDate, setToDate]                 = useState(todayStr);
  const [allTime, setAllTime]               = useState(false);
  const [mediaBuyerFilter, setMediaBuyerFilter] = useState('');
  const [slugFilter, setSlugFilter]             = useState('');
  const [mobileFilter, setMobileFilter]         = useState('');
  const [filterClients, setFilterClients]       = useState<Client[]>([]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const fetchData = useCallback(async (
    pg: number, status: StatusFilter, from: string, to: string, isAllTime: boolean, clientId: string, slug: string, mobile: string,
  ) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(pg), status,
        ...(!isAllTime && from && { from }),
        ...(!isAllTime && to   && { to   }),
        ...(clientId && { client_id: clientId }),
        ...(slug     && { slug_search: slug }),
        ...(mobile   && { mobile }),
      });
      const res = await fetch(`/api/admin/data?${params}`);
      if (res.status === 401) { adminLogout(); return; }
      const json = await res.json();
      if (json.success) { setRows(json.data); setStats(json.stats); setTotal(json.total); }
    } catch { adminLogout(); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (adminTab === 'payments') fetchData(page, statusFilter, fromDate, toDate, allTime, mediaBuyerFilter, slugFilter, mobileFilter);
  }, [page, statusFilter, fromDate, toDate, allTime, mediaBuyerFilter, slugFilter, mobileFilter, adminTab, fetchData]);

  useEffect(() => {
    fetch('/api/admin/clients')
      .then((r) => r.json())
      .then((json) => { if (json.success) setFilterClients(json.data); })
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    window.location.href = '/bakchod_ad/login';
  };

  const statCards = stats ? [
    { label: 'Total Revenue',  value: `₹${Number(stats.total_revenue).toLocaleString('en-IN')}`, color: '#15803D', bg: '#F0FDF4', icon: 'M6 3h12M6 8h12M6 13l8.5 8M6 13h3c6.667 0 6.667-10 0-10' },
    { label: 'Total Users',    value: stats.total_users,      color: BLUE,      bg: BLUE_LT,   icon: 'M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75' },
    { label: 'Total Payments', value: stats.total_payments,   color: '#5A5148',  bg: '#FAF8F4', icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z' },
    { label: 'Successful',     value: stats.total_successful, color: '#15803D',  bg: '#F0FDF4', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
    { label: 'Pending',        value: stats.total_pending,    color: '#A16207',  bg: '#FEFCE8', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
    { label: 'Failed',         value: stats.total_failed,     color: '#B91C1C',  bg: '#FEF2F2', icon: 'M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z' },
  ] : [];

  return (
    <PanelShell
      role="Admin"
      nav={ADMIN_NAV}
      active={adminTab}
      onNav={setAdminTab}
      title={ADMIN_TITLES[adminTab][0]}
      subtitle={ADMIN_TITLES[adminTab][1]}
      account={<PanelAccount name="Admin" detail="Ullu Play" onLogout={handleLogout} confirm={logoutConfirm} onConfirmChange={setLogoutConfirm} />}
    >
        {/* ── PAYMENTS TAB ── */}
        {adminTab === 'payments' && (
          <>
            {stats && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6 fu">
                {statCards.map((c) => (
                  <div key={c.label} className="rounded-[10px] px-4 py-3.5 flex items-center gap-3" style={{ background: c.bg, border: `1px solid ${c.color}22` }}>
                    <div className="w-8 h-8 rounded-[9px] flex items-center justify-center shrink-0" style={{ background: c.color + '18' }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={c.color} strokeWidth={2} strokeLinecap="round"><path d={c.icon} /></svg>
                    </div>
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[.12em] mb-0.5" style={{ color: c.color + '99' }}>{c.label}</p>
                      <p className="k-display text-[28px] leading-none" style={{ color: c.color }}>{c.value}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-[10px] overflow-hidden fu" style={{ background: '#FFFFFF', border: '1px solid #E6E0D6', animationDelay: '.06s', boxShadow: '0 1px 4px rgba(0,0,0,.05)' }}>
              {/* Filters */}
              <div className="flex flex-wrap items-center gap-3 px-5 py-3.5" style={{ borderBottom: '1px solid #F1EDE6', background: '#FAF8F4' }}>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {FILTER_TABS.map((tab) => {
                    const active = statusFilter === tab.key;
                    return (
                      <button key={tab.key} onClick={() => { setStatusFilter(tab.key); setPage(1); }}
                        className="px-3 py-1.5 rounded-[8px] text-[11px] font-bold uppercase tracking-wide transition-all"
                        style={{
                          background: active ? tab.bg : '#FFFFFF',
                          border: `1.5px solid ${active ? tab.border : '#E6E0D6'}`,
                          color: active ? tab.color : '#A39A8E',
                        }}>
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="hidden sm:block w-px h-5 self-center bg-stone-200" />

                <div className="flex items-center gap-2 flex-wrap">
                  <button onClick={() => { setAllTime((p) => !p); setPage(1); }}
                    className="px-3 py-1.5 rounded-[8px] text-[11px] font-bold uppercase tracking-wide transition-all"
                    style={{
                      background: allTime ? '#FEF6D8' : '#FFFFFF',
                      border: `1.5px solid ${allTime ? '#D4A800' : '#E6E0D6'}`,
                      color: allTime ? '#6B5000' : '#A39A8E',
                    }}>
                    All Time
                  </button>

                  {['from', 'to'].map((side) => (
                    <div key={side} className="relative flex items-center" style={{ opacity: allTime ? 0.35 : 1, transition: 'opacity .2s' }}>
                      <svg className="absolute left-2.5 pointer-events-none" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#A39A8E" strokeWidth={2} strokeLinecap="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
                      </svg>
                      <input type="date"
                        value={side === 'from' ? fromDate : toDate}
                        max={side === 'from' ? toDate : undefined}
                        min={side === 'to' ? fromDate : undefined}
                        disabled={allTime}
                        onChange={(e) => { side === 'from' ? setFromDate(e.target.value) : setToDate(e.target.value); setPage(1); }}
                        className="pl-8 pr-3 py-1.5 rounded-[8px] text-[11px] font-semibold text-stone-600 outline-none"
                        style={{ background: '#FFFFFF', border: '1.5px solid #E6E0D6', cursor: allTime ? 'not-allowed' : 'pointer' }} />
                      {side === 'from' && <span className="mx-1 text-[11px] font-semibold text-stone-400">to</span>}
                    </div>
                  ))}
                </div>

                <>
                  <div className="hidden sm:block w-px h-5 self-center bg-stone-200" />
                  <select
                    value={mediaBuyerFilter}
                    onChange={(e) => { setMediaBuyerFilter(e.target.value); setPage(1); }}
                    className="px-3 py-1.5 rounded-[8px] text-[11px] font-semibold outline-none focus:ring-2 focus:ring-amber-200"
                    style={{
                      background: mediaBuyerFilter ? BLUE_LT : '#FFFFFF',
                      border: `1.5px solid ${mediaBuyerFilter ? BLUE : '#E6E0D6'}`,
                      color: mediaBuyerFilter ? BLUE : '#A39A8E',
                      cursor: filterClients.length === 0 ? 'not-allowed' : 'pointer',
                    }}
                    disabled={filterClients.length === 0}
                  >
                    <option value="">{filterClients.length === 0 ? 'No MediaBuyers' : 'All MediaBuyers'}</option>
                    <option value="organic">Organic (No Pixel)</option>
                    {filterClients.map((c) => (
                      <option key={c.id} value={String(c.id)}>{c.name}</option>
                    ))}
                  </select>
                  <div className="relative">
                    <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#A39A8E" strokeWidth={2.5} strokeLinecap="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                    <input
                      value={slugFilter}
                      onChange={(e) => { setSlugFilter(e.target.value); setPage(1); }}
                      placeholder="Search slug…"
                      autoComplete="off"
                      className="pl-7 pr-3 py-1.5 rounded-[8px] text-[11px] font-semibold outline-none focus:ring-2 focus:ring-amber-200"
                      style={{
                        background: slugFilter ? BLUE_LT : '#FFFFFF',
                        border: `1.5px solid ${slugFilter ? BLUE : '#E6E0D6'}`,
                        color: '#3A322C',
                        width: 130,
                      }}
                    />
                  </div>
                  <div className="relative">
                    <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#A39A8E" strokeWidth={2.5} strokeLinecap="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                    <input
                      value={mobileFilter}
                      onChange={(e) => { setMobileFilter(e.target.value.replace(/\D/g, '').slice(0, 10)); setPage(1); }}
                      placeholder="Search mobile…"
                      inputMode="numeric"
                      autoComplete="off"
                      className="pl-7 pr-3 py-1.5 rounded-[8px] text-[11px] font-semibold outline-none focus:ring-2 focus:ring-amber-200"
                      style={{
                        background: mobileFilter ? BLUE_LT : '#FFFFFF',
                        border: `1.5px solid ${mobileFilter ? BLUE : '#E6E0D6'}`,
                        color: '#3A322C',
                        width: 140,
                      }}
                    />
                  </div>
                </>

                <span className="ml-auto text-[11px] text-stone-400 hidden sm:block">
                  {total} results · Page {page}/{totalPages || 1}
                </span>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left min-w-[900px]">
                  <thead>
                    <tr style={{ borderBottom: '1px solid #F1EDE6', background: '#FAF8F4' }}>
                      {['SN', 'User ID', 'Mobile', 'Amount', 'Status', 'Invoice', 'MediaBuyer', 'Campaign', 'Meta Cmp Name / ID', 'Adset Name / ID', 'Ad Name / ID', 'Date & Time'].map((h) => (
                        <th key={h} className="px-5 py-3 text-[9px] font-bold uppercase tracking-[.16em] text-stone-400">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      Array.from({ length: 8 }).map((_, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid #FAF8F4' }}>
                          {[30, 60, 110, 55, 70, 110, 90, 160, 140, 140, 140, 130].map((w, j) => (
                            <td key={j} className="px-5 py-3.5">
                              <div className="h-4 rounded-lg animate-pulse bg-stone-100" style={{ width: w }} />
                            </td>
                          ))}
                        </tr>
                      ))
                    ) : rows.length === 0 ? (
                      <tr><td colSpan={12} className="px-5 py-10 text-center text-[13px] text-stone-400">No payments found</td></tr>
                    ) : (
                      rows.map((row, i) => (
                        <tr key={`${row.user_id}-${row.txn_id}-${i}`} style={{ borderBottom: '1px solid #FAF8F4', transition: 'background .12s' }}>
                          <td className="px-5 py-3.5"><span className="text-[12px] font-semibold text-stone-300">{(page - 1) * PAGE_SIZE + i + 1}</span></td>
                          <td className="px-5 py-3.5"><span className="text-[12px] font-bold text-stone-400">#{row.user_id}</span></td>
                          <td className="px-5 py-3.5"><span className="text-[13px] font-semibold text-stone-800">+91 {row.user_number}</span></td>
                          <td className="px-5 py-3.5"><span className="text-[13px] font-black" style={{ color: STATUS_CFG[row.payment_status]?.color ?? '#5A5148' }}>₹{Number(row.user_payment).toLocaleString('en-IN')}</span></td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-col gap-1 items-start">
                              <StatusBadge status={row.payment_status} />
                              <span className="text-[9px] font-semibold text-stone-400 whitespace-nowrap">{gatewayDisplayName(row.gateway) ?? '—'}</span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-col gap-1 items-start">
                              <InvoiceCell row={row} onIssued={() => fetchData(page, statusFilter, fromDate, toDate, allTime, mediaBuyerFilter, slugFilter, mobileFilter)} />
                              {row.bill_state && (
                                <span className="text-[9px] text-stone-400 whitespace-nowrap" title="State kahan se liya gaya">
                                  {stateName(row.bill_state)}{row.state_source ? ` · ${STATE_SOURCE_LABEL[row.state_source] ?? row.state_source}` : ''}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            {row.media_buyer_name ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: BLUE_LT, color: BLUE, border: `1px solid ${BLUE_MD}` }}>
                                {row.media_buyer_name}
                              </span>
                            ) : (
                              <span className="text-[12px] text-stone-300">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 max-w-[180px]">
                            {row.campaign_slug ? (
                              <div className="flex flex-col gap-1">
                                <span className="text-[11px] font-mono font-semibold text-stone-700">{row.campaign_slug}</span>
                                <ViaBadge via={row.attribution_via} mappingId={row.ad_mapping_id} />
                                {row.pixel_id && (
                                  <span className="text-[9px] font-mono text-stone-400">Pixel: {row.pixel_id}</span>
                                )}
                                {row.ad_account_id && (
                                  <span className="text-[9px] font-mono px-1.5 py-0.5 rounded inline-block w-fit" style={{ background: '#FFF7ED', color: '#C2410C', border: '1px solid #FED7AA' }}>
                                    {row.ad_account_id}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[12px] text-stone-300">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 max-w-[180px]">
                            {row.meta_campaign_id ? (
                              <div className="flex flex-col gap-1">
                                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded inline-block w-fit" style={{ background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE' }}>
                                  {row.meta_campaign_id}
                                </span>
                                {row.meta_campaign_name && (
                                  <span className="text-[10px] font-semibold text-stone-600">{row.meta_campaign_name}</span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[12px] text-stone-300">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 max-w-[180px]">
                            {row.meta_adset_id || row.meta_adset_name ? (
                              <div className="flex flex-col gap-1">
                                {row.meta_adset_id && (
                                  <span className="text-[9px] font-mono px-1.5 py-0.5 rounded inline-block w-fit select-all" style={{ background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE' }}>
                                    {row.meta_adset_id}
                                  </span>
                                )}
                                {row.meta_adset_name && (
                                  <span className="text-[10px] font-semibold text-stone-600">{row.meta_adset_name}</span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[12px] text-stone-300">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 max-w-[180px]">
                            {row.meta_ad_id || row.meta_ad_name ? (
                              <div className="flex flex-col gap-1">
                                {row.meta_ad_id && (
                                  <span className="text-[9px] font-mono px-1.5 py-0.5 rounded inline-block w-fit select-all" style={{ background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE' }}>
                                    {row.meta_ad_id}
                                  </span>
                                )}
                                {row.meta_ad_name && (
                                  <span className="text-[10px] font-semibold text-stone-600">{row.meta_ad_name}</span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[12px] text-stone-300">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5"><span className="text-[11px] text-stone-400 whitespace-nowrap">{formatDate(row.date_time)}</span></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-5 py-3.5" style={{ borderTop: '1px solid #F1EDE6', background: '#FAF8F4' }}>
                  <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1 || loading}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-[12px] font-bold transition-all disabled:opacity-30"
                    style={{ background: '#FFFFFF', border: '1.5px solid #E6E0D6', color: '#776D62' }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
                    Prev
                  </button>
                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                      let pg: number;
                      if (totalPages <= 7)             pg = i + 1;
                      else if (page <= 4)              pg = i + 1;
                      else if (page >= totalPages - 3) pg = totalPages - 6 + i;
                      else                             pg = page - 3 + i;
                      return (
                        <button key={pg} onClick={() => setPage(pg)}
                          className="w-8 h-8 rounded-[8px] text-[12px] font-bold transition-all"
                          style={{
                            background: pg === page ? BLUE : '#FFFFFF',
                            border: pg === page ? 'none' : '1.5px solid #E6E0D6',
                            color: pg === page ? 'white' : '#776D62',
                            
                          }}>
                          {pg}
                        </button>
                      );
                    })}
                  </div>
                  <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages || loading}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-[12px] font-bold transition-all disabled:opacity-30"
                    style={{ background: '#FFFFFF', border: '1.5px solid #E6E0D6', color: '#776D62' }}>
                    Next
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><path d="M9 18l6-6-6-6" /></svg>
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {/* ── SUBSCRIPTIONS TAB ── */}
        {adminTab === 'subscriptions' && (
          <SubscriptionsPanel />
        )}

        {/* ── MARKETING TAB ── */}
        {adminTab === 'marketing' && (
          <div className="fu">
            <MarketingPanel />
          </div>
        )}

        {/* ── AD MAPPING TAB ── */}
        {adminTab === 'adMappings' && (
          <AdMappingsPanel />
        )}

        {/* ── GST INVOICE TAB ── */}
        {adminTab === 'invoices' && (
          <InvoicePanel />
        )}

        {/* ── MEDIABUYER TAB ── */}
        {adminTab === 'mediaBuyers' && (
          <MediaBuyersPanel />
        )}

    </PanelShell>
  );
}
