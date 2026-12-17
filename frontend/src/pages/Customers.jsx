import { useEffect, useState } from 'react'
import api from '../services/api'
import { Plus, Pencil, Trash2, Search, X, Eye } from 'lucide-react'

const empty = { full_name: '', email: '', phone: '', address: '', city: '' }

export default function Customers() {
  const [items, setItems] = useState([])
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [show, setShow] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [history, setHistory] = useState(null)

  const load = async () => {
    setLoading(true)
    try { const res = await api.get('/customers', { params: { q, page: 1, page_size: 100 } }); setItems(res.data.items) }
    catch (e) { setError(e.response?.data?.detail || 'Failed to load customers') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const openNew = () => { setEditing(null); setForm(empty); setShow(true); setError('') }
  const openEdit = (c) => { setEditing(c); setForm({ full_name: c.full_name, email: c.email, phone: c.phone || '', address: c.address || '', city: c.city || '' }); setShow(true); setError('') }

  const save = async (e) => {
    e.preventDefault(); setError('')
    try {
      if (editing) await api.put(`/customers/${editing.id}`, form)
      else await api.post('/customers', form)
      setShow(false); load()
    } catch (e) { setError(e.response?.data?.detail || 'Save failed') }
  }

  const remove = async (c) => {
    if (!confirm(`Delete customer "${c.full_name}"?`)) return
    try { await api.delete(`/customers/${c.id}`); load() } catch (e) { alert(e.response?.data?.detail || 'Delete failed') }
  }

  const viewHistory = async (c) => {
    try { const res = await api.get(`/customers/${c.id}/orders`); setHistory({ customer: c, orders: res.data }) }
    catch (e) { alert('Failed to load history') }
  }

  const filtered = items.filter(c => !q || c.full_name.toLowerCase().includes(q.toLowerCase()) || c.email.toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customers</h1>
          <p className="text-sm text-slate-500">Manage customer records and purchase history</p>
        </div>
        <button className="btn-primary" onClick={openNew}><Plus size={16}/> Add Customer</button>
      </div>

      <div className="card p-4 flex gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input className="input pl-9" placeholder="Search by name, email, phone..." value={q} onChange={e => setQ(e.target.value)} />
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Name</th>
                <th className="text-left px-4 py-3 font-medium">Email</th>
                <th className="text-left px-4 py-3 font-medium">Phone</th>
                <th className="text-left px-4 py-3 font-medium">City</th>
                <th className="text-right px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="5" className="px-4 py-8 text-center text-slate-400">Loading...</td></tr>}
              {!loading && filtered.map(c => (
                <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-medium text-slate-800">{c.full_name}</td>
                  <td className="px-4 py-3 text-slate-600">{c.email}</td>
                  <td className="px-4 py-3 text-slate-600">{c.phone || '-'}</td>
                  <td className="px-4 py-3 text-slate-600">{c.city || '-'}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <button onClick={() => viewHistory(c)} className="p-1.5 rounded hover:bg-slate-100 text-slate-600" title="Purchase history"><Eye size={16}/></button>
                      <button onClick={() => openEdit(c)} className="p-1.5 rounded hover:bg-slate-100 text-slate-600"><Pencil size={16}/></button>
                      <button onClick={() => remove(c)} className="p-1.5 rounded hover:bg-red-50 text-red-600"><Trash2 size={16}/></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && <tr><td colSpan="5" className="px-4 py-10 text-center text-slate-400">No customers found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {show && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setShow(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-semibold text-slate-800">{editing ? 'Edit Customer' : 'Add Customer'}</h3>
              <button onClick={() => setShow(false)} className="text-slate-400"><X size={18}/></button>
            </div>
            <form onSubmit={save} className="p-5 space-y-4">
              {error && <div className="p-3 rounded bg-red-50 text-red-700 text-sm">{error}</div>}
              <div><label className="label">Full Name</label><input className="input" value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})} required /></div>
              <div><label className="label">Email</label><input type="email" className="input" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} /></div>
                <div><label className="label">City</label><input className="input" value={form.city} onChange={e=>setForm({...form,city:e.target.value})} /></div>
              </div>
              <div><label className="label">Address</label><input className="input" value={form.address} onChange={e=>setForm({...form,address:e.target.value})} /></div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" className="btn-secondary" onClick={() => setShow(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Save Customer</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {history && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setHistory(null)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-slate-800">Purchase History</h3>
                <p className="text-xs text-slate-500">{history.customer.full_name}</p>
              </div>
              <button onClick={() => setHistory(null)} className="text-slate-400"><X size={18}/></button>
            </div>
            <div className="p-5 max-h-96 overflow-auto">
              {history.orders.length === 0 ? <p className="text-slate-400 text-sm">No orders found.</p> : (
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-slate-500 border-b"><th className="py-2">Order</th><th className="py-2">Status</th><th className="py-2 text-right">Total</th></tr></thead>
                  <tbody>
                    {history.orders.map(o => (
                      <tr key={o.id} className="border-b border-slate-50">
                        <td className="py-2">{o.order_number}</td><td className="py-2">{o.status}</td>
                        <td className="py-2 text-right">₱{Number(o.total_amount).toLocaleString('en-PH',{minimumFractionDigits:2})}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
