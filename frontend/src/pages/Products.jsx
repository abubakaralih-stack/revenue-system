import { useEffect, useState } from 'react'
import api from '../services/api'
import { Plus, Pencil, Trash2, Search, X } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

const empty = { name: '', description: '', sku: '', unit_price: '', stock_quantity: 0, image_url: '', category_id: '' }

export default function Products() {
  const { isAdmin } = useAuth()
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [show, setShow] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const [pRes, cRes] = await Promise.all([api.get('/products', { params: { q, page: 1, page_size: 100 } }), api.get('/categories')])
      setItems(pRes.data.items); setCategories(cRes.data)
    } catch (e) { setError(e.response?.data?.detail || 'Failed to load products') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const openNew = () => { setEditing(null); setForm({ ...empty, category_id: categories[0]?.id || '' }); setShow(true); setError('') }
  const openEdit = (p) => { setEditing(p); setForm({ name: p.name, description: p.description || '', sku: p.sku, unit_price: p.unit_price, stock_quantity: p.stock_quantity, image_url: p.image_url || '', category_id: p.category_id }); setShow(true); setError('') }

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try {
      const payload = { ...form, unit_price: Number(form.unit_price), stock_quantity: Number(form.stock_quantity), category_id: Number(form.category_id) }
      if (editing) await api.put(`/products/${editing.id}`, payload)
      else await api.post('/products', payload)
      setShow(false); load()
    } catch (e) { setError(e.response?.data?.detail || 'Save failed') }
    finally { setSaving(false) }
  }

  const remove = async (p) => {
    if (!confirm(`Delete product "${p.name}"?`)) return
    try { await api.delete(`/products/${p.id}`); load() } catch (e) { alert(e.response?.data?.detail || 'Delete failed') }
  }

  const filtered = items.filter(p => !q || p.name.toLowerCase().includes(q.toLowerCase()) || p.sku.toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Products</h1>
          <p className="text-sm text-slate-500">Manage product catalog and inventory</p>
        </div>
        {isAdmin && <button className="btn-primary" onClick={openNew}><Plus size={16}/> Add Product</button>}
      </div>

      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input className="input pl-9" placeholder="Search products by name or SKU..." value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <div className="text-sm text-slate-500 flex items-center">{filtered.length} products</div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Product</th>
                <th className="text-left px-4 py-3 font-medium">SKU</th>
                <th className="text-left px-4 py-3 font-medium">Category</th>
                <th className="text-right px-4 py-3 font-medium">Price</th>
                <th className="text-right px-4 py-3 font-medium">Stock</th>
                {isAdmin && <th className="text-right px-4 py-3 font-medium">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="6" className="px-4 py-8 text-center text-slate-400">Loading...</td></tr>}
              {!loading && filtered.map(p => (
                <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{p.name}</div>
                    <div className="text-xs text-slate-400 truncate max-w-xs">{p.description}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{p.sku}</td>
                  <td className="px-4 py-3 text-slate-600">{p.category?.name}</td>
                  <td className="px-4 py-3 text-right text-slate-800">₱{Number(p.unit_price).toLocaleString('en-PH', {minimumFractionDigits:2})}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={`font-medium ${p.stock_quantity < 10 ? 'text-red-600' : 'text-slate-700'}`}>{p.stock_quantity}</span>
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button onClick={() => openEdit(p)} className="p-1.5 rounded hover:bg-slate-100 text-slate-600"><Pencil size={16}/></button>
                        <button onClick={() => remove(p)} className="p-1.5 rounded hover:bg-red-50 text-red-600"><Trash2 size={16}/></button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {!loading && filtered.length === 0 && <tr><td colSpan="6" className="px-4 py-10 text-center text-slate-400">No products found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {show && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setShow(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-auto" onClick={e => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-semibold text-slate-800">{editing ? 'Edit Product' : 'Add Product'}</h3>
              <button onClick={() => setShow(false)} className="text-slate-400 hover:text-slate-600"><X size={18}/></button>
            </div>
            <form onSubmit={save} className="p-5 space-y-4">
              {error && <div className="p-3 rounded bg-red-50 text-red-700 text-sm">{error}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><label className="label">Product Name</label><input className="input" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required /></div>
                <div><label className="label">SKU</label><input className="input" value={form.sku} onChange={e=>setForm({...form,sku:e.target.value})} required /></div>
                <div><label className="label">Category</label>
                  <select className="input" value={form.category_id} onChange={e=>setForm({...form,category_id:e.target.value})} required>
                    <option value="">Select category</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div><label className="label">Unit Price (₱)</label><input type="number" step="0.01" min="0.01" className="input" value={form.unit_price} onChange={e=>setForm({...form,unit_price:e.target.value})} required /></div>
                <div><label className="label">Stock Quantity</label><input type="number" min="0" className="input" value={form.stock_quantity} onChange={e=>setForm({...form,stock_quantity:e.target.value})} required /></div>
                <div><label className="label">Image URL (optional)</label><input className="input" value={form.image_url} onChange={e=>setForm({...form,image_url:e.target.value})} placeholder="https://..." /></div>
              </div>
              <div><label className="label">Description</label><textarea className="input" rows="3" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} /></div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" className="btn-secondary" onClick={() => setShow(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Product'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
