import { useEffect, useState } from 'react'
import api from '../services/api'
import StatusBadge from '../components/StatusBadge'
import { Plus, Search, X, Eye } from 'lucide-react'

const fmt = (n) => '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function Orders() {
  const [items, setItems] = useState([])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [show, setShow] = useState(false)
  const [detail, setDetail] = useState(null)
  const [customers, setCustomers] = useState([])
  const [products, setProducts] = useState([])
  const [form, setForm] = useState({ customer_id: '', status: 'Pending', discount_amount: 0, notes: '', payment_method: 'Cash', payment_status: 'Pending', items: [{ product_id: '', quantity: 1 }] })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get('/orders', { params: { q, status: status || undefined, page: 1, page_size: 100 } })
      setItems(res.data.items)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [status])

  const openNew = async () => {
    setError('')
    try {
      const [cRes, pRes] = await Promise.all([api.get('/customers', { params: { page_size: 100 } }), api.get('/products', { params: { page_size: 100 } })])
      setCustomers(cRes.data.items); setProducts(pRes.data.items)
      setForm({ customer_id: cRes.data.items[0]?.id || '', status: 'Pending', discount_amount: 0, notes: '', payment_method: 'Cash', payment_status: 'Pending', items: [{ product_id: pRes.data.items[0]?.id || '', quantity: 1 }] })
      setShow(true)
    } catch (e) { alert('Failed to load form data') }
  }

  const setItem = (idx, key, val) => {
    const next = [...form.items]; next[idx] = { ...next[idx], [key]: val }; setForm({ ...form, items: next })
  }
  const addItem = () => setForm({ ...form, items: [...form.items, { product_id: products[0]?.id || '', quantity: 1 }] })
  const removeItem = (idx) => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })

  const subtotal = form.items.reduce((sum, it) => {
    const p = products.find(x => x.id === Number(it.product_id)); return sum + (p ? Number(p.unit_price) * Number(it.quantity || 0) : 0)
  }, 0)
  const total = Math.max(0, subtotal - Number(form.discount_amount || 0))

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try {
      const payload = {
        customer_id: Number(form.customer_id),
        status: form.status,
        discount_amount: Number(form.discount_amount || 0),
        notes: form.notes || null,
        payment_method: form.payment_method,
        payment_status: form.payment_status,
        items: form.items.map(it => ({ product_id: Number(it.product_id), quantity: Number(it.quantity) }))
      }
      await api.post('/orders', payload)
      setShow(false); load()
    } catch (e) { setError(e.response?.data?.detail || 'Failed to create order') }
    finally { setSaving(false) }
  }

  const updateStatus = async (order, newStatus) => {
    try { await api.put(`/orders/${order.id}`, { status: newStatus }); load(); if (detail?.id === order.id) setDetail({ ...detail, status: newStatus }) }
    catch (e) { alert(e.response?.data?.detail || 'Failed to update status') }
  }

  const filtered = items.filter(o => !q || o.order_number.toLowerCase().includes(q.toLowerCase()) || (o.customer?.full_name || '').toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Orders</h1>
          <p className="text-sm text-slate-500">Track and manage customer orders</p>
        </div>
        <button className="btn-primary" onClick={openNew}><Plus size={16}/> Create Order</button>
      </div>

      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input className="input pl-9" placeholder="Search by order # or customer..." value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <select className="input w-auto" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {['Pending','Processing','Shipped','Delivered','Cancelled','Refunded'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Order #</th>
                <th className="text-left px-4 py-3 font-medium">Customer</th>
                <th className="text-left px-4 py-3 font-medium">Date</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Total</th>
                <th className="text-right px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="6" className="px-4 py-8 text-center text-slate-400">Loading...</td></tr>}
              {!loading && filtered.map(o => (
                <tr key={o.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-medium text-slate-800">{o.order_number}</td>
                  <td className="px-4 py-3 text-slate-600">{o.customer?.full_name}</td>
                  <td className="px-4 py-3 text-slate-600">{new Date(o.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3"><StatusBadge value={o.status} /></td>
                  <td className="px-4 py-3 text-right font-medium">{fmt(o.total_amount)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <select className="text-xs border border-slate-200 rounded px-2 py-1 bg-white" value={o.status} onChange={e => updateStatus(o, e.target.value)}>
                        {['Pending','Processing','Shipped','Delivered','Cancelled','Refunded'].map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <button onClick={() => setDetail(o)} className="p-1.5 rounded hover:bg-slate-100 text-slate-600"><Eye size={16}/></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && <tr><td colSpan="6" className="px-4 py-10 text-center text-slate-400">No orders found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {show && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setShow(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-auto" onClick={e => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-semibold text-slate-800">Create Order</h3>
              <button onClick={() => setShow(false)} className="text-slate-400"><X size={18}/></button>
            </div>
            <form onSubmit={save} className="p-5 space-y-4">
              {error && <div className="p-3 rounded bg-red-50 text-red-700 text-sm">{error}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Customer</label>
                  <select className="input" value={form.customer_id} onChange={e=>setForm({...form,customer_id:e.target.value})} required>
                    <option value="">Select customer</option>
                    {customers.map(c => <option key={c.id} value={c.id}>{c.full_name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Order Status</label>
                  <select className="input" value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>
                    {['Pending','Processing','Shipped','Delivered'].map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Payment Method</label>
                  <select className="input" value={form.payment_method} onChange={e=>setForm({...form,payment_method:e.target.value})}>
                    {['Cash','Bank Transfer','E-Wallet','Credit/Debit Card'].map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Payment Status</label>
                  <select className="input" value={form.payment_status} onChange={e=>setForm({...form,payment_status:e.target.value})}>
                    {['Pending','Paid','Failed'].map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="label mb-0">Order Items</label>
                  <button type="button" className="text-sm text-brand-600 hover:underline" onClick={addItem}>+ Add item</button>
                </div>
                <div className="space-y-2">
                  {form.items.map((it, idx) => {
                    const p = products.find(x => x.id === Number(it.product_id))
                    return (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <select className="input col-span-6" value={it.product_id} onChange={e=>setItem(idx,'product_id',e.target.value)} required>
                          <option value="">Select product</option>
                          {products.map(p => <option key={p.id} value={p.id}>{p.name} (₱{Number(p.unit_price).toLocaleString()})</option>)}
                        </select>
                        <input type="number" min="1" className="input col-span-2" value={it.quantity} onChange={e=>setItem(idx,'quantity',e.target.value)} required />
                        <div className="col-span-3 text-sm text-slate-600 text-right">{p ? fmt(Number(p.unit_price) * Number(it.quantity||0)) : '—'}</div>
                        <button type="button" className="col-span-1 text-red-500 hover:text-red-700 text-sm" onClick={() => removeItem(idx)} disabled={form.items.length===1}>✕</button>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><label className="label">Discount (₱)</label><input type="number" min="0" step="0.01" className="input" value={form.discount_amount} onChange={e=>setForm({...form,discount_amount:e.target.value})} /></div>
                <div><label className="label">Notes</label><input className="input" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} /></div>
              </div>

              <div className="bg-slate-50 rounded-lg p-4 flex items-center justify-between">
                <div className="text-sm text-slate-600">Subtotal: <span className="font-medium text-slate-800">{fmt(subtotal)}</span></div>
                <div className="text-base font-semibold text-slate-900">Total: {fmt(total)}</div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" className="btn-secondary" onClick={() => setShow(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Creating...' : 'Create Order'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detail && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setDetail(null)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-auto" onClick={e => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-slate-800">Order {detail.order_number}</h3>
                <p className="text-xs text-slate-500">{new Date(detail.created_at).toLocaleString()}</p>
              </div>
              <button onClick={() => setDetail(null)} className="text-slate-400"><X size={18}/></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-slate-500">Customer:</span> <span className="font-medium text-slate-800">{detail.customer?.full_name}</span></div>
                <div><span className="text-slate-500">Status:</span> <StatusBadge value={detail.status} /></div>
                <div><span className="text-slate-500">Payment:</span> <span className="text-slate-800">{detail.payment?.payment_method || '-'} ({detail.payment?.payment_status || 'N/A'})</span></div>
                <div><span className="text-slate-500">Notes:</span> <span className="text-slate-800">{detail.notes || '-'}</span></div>
              </div>
              <table className="w-full text-sm">
                <thead><tr className="text-left text-slate-500 border-b"><th className="py-2">Product</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Price</th><th className="py-2 text-right">Line Total</th></tr></thead>
                <tbody>
                  {detail.items?.map(it => (
                    <tr key={it.id} className="border-b border-slate-50">
                      <td className="py-2">{it.product?.name || it.product_id}</td>
                      <td className="py-2 text-right">{it.quantity}</td>
                      <td className="py-2 text-right">{fmt(it.unit_price)}</td>
                      <td className="py-2 text-right font-medium">{fmt(it.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="text-right space-y-1 text-sm">
                <div className="text-slate-600">Subtotal: {fmt(detail.subtotal)}</div>
                <div className="text-slate-600">Discount: {fmt(detail.discount_amount)}</div>
                <div className="text-lg font-semibold text-slate-900">Total: {fmt(detail.total_amount)}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
