import { useEffect, useState } from 'react'
import api from '../services/api'
import { Plus, Pencil, Trash2, X } from 'lucide-react'

const empty = { full_name: '', email: '', password: '', role: 'STAFF', is_active: true }

export default function Users() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [show, setShow] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    try { const res = await api.get('/users', { params: { page: 1, page_size: 100 } }); setItems(res.data.items) }
    catch (e) { setError(e.response?.data?.detail || 'Failed to load users') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const openNew = () => { setEditing(null); setForm(empty); setShow(true); setError('') }
  const openEdit = (u) => { setEditing(u); setForm({ full_name: u.full_name, email: u.email, password: '', role: u.role, is_active: u.is_active }); setShow(true); setError('') }

  const save = async (e) => {
    e.preventDefault(); setError('')
    try {
      if (editing) {
        const payload = { ...form }
        if (!payload.password) delete payload.password
        await api.put(`/users/${editing.id}`, payload)
      } else {
        await api.post('/users', form)
      }
      setShow(false); load()
    } catch (e) { setError(e.response?.data?.detail || 'Save failed') }
  }

  const remove = async (u) => {
    if (!confirm(`Delete user "${u.full_name}"?`)) return
    try { await api.delete(`/users/${u.id}`); load() } catch (e) { alert(e.response?.data?.detail || 'Delete failed') }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Users</h1>
          <p className="text-sm text-slate-500">Manage system users and roles (Admin only)</p>
        </div>
        <button className="btn-primary" onClick={openNew}><Plus size={16}/> Add User</button>
      </div>
      {error && !show && <div className="p-3 rounded bg-red-50 text-red-700 text-sm">{error}</div>}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Name</th>
                <th className="text-left px-4 py-3 font-medium">Email</th>
                <th className="text-left px-4 py-3 font-medium">Role</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan="5" className="px-4 py-8 text-center text-slate-400">Loading...</td></tr> : items.map(u => (
                <tr key={u.id} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-medium text-slate-800">{u.full_name}</td>
                  <td className="px-4 py-3 text-slate-600">{u.email}</td>
                  <td className="px-4 py-3"><span className={`badge ${u.role==='ADMIN' ? 'bg-violet-50 text-violet-700 border border-violet-100' : 'bg-slate-100 text-slate-700 border border-slate-200'}`}>{u.role}</span></td>
                  <td className="px-4 py-3"><span className={`badge ${u.is_active ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-red-50 text-red-700 border border-red-100'}`}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <button onClick={() => openEdit(u)} className="p-1.5 rounded hover:bg-slate-100 text-slate-600"><Pencil size={16}/></button>
                      <button onClick={() => remove(u)} className="p-1.5 rounded hover:bg-red-50 text-red-600"><Trash2 size={16}/></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {show && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setShow(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-semibold text-slate-800">{editing ? 'Edit User' : 'Add User'}</h3>
              <button onClick={() => setShow(false)} className="text-slate-400"><X size={18}/></button>
            </div>
            <form onSubmit={save} className="p-5 space-y-4">
              {error && <div className="p-3 rounded bg-red-50 text-red-700 text-sm">{error}</div>}
              <div><label className="label">Full Name</label><input className="input" value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})} required /></div>
              <div><label className="label">Email</label><input type="email" className="input" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required /></div>
              <div><label className="label">Password {editing && <span className="text-slate-400 font-normal">(leave blank to keep)</span>}</label><input type="password" className="input" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} {...(editing ? {} : {required:true})} minLength={6} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="label">Role</label><select className="input" value={form.role} onChange={e=>setForm({...form,role:e.target.value})}><option value="ADMIN">ADMIN</option><option value="STAFF">STAFF</option></select></div>
                <div><label className="label">Status</label><select className="input" value={form.is_active ? 'true':'false'} onChange={e=>setForm({...form,is_active:e.target.value==='true'})}><option value="true">Active</option><option value="false">Inactive</option></select></div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" className="btn-secondary" onClick={() => setShow(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Save User</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
