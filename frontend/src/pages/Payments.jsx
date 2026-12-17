import { useEffect, useState } from 'react'
import api from '../services/api'
import StatusBadge from '../components/StatusBadge'
import { Search } from 'lucide-react'

const fmt = (n) => '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function Payments() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('')
  const [method, setMethod] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get('/payments', { params: { status: status || undefined, method: method || undefined, page: 1, page_size: 100 } })
      setItems(res.data.items)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [status, method])

  const updateStatus = async (p, newStatus) => {
    try { await api.put(`/payments/${p.id}`, { payment_status: newStatus }); load() }
    catch (e) { alert(e.response?.data?.detail || 'Update failed') }
  }

  const totalPaid = items.filter(p => p.payment_status === 'Paid').reduce((s,p) => s + Number(p.amount), 0)

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Payments</h1>
        <p className="text-sm text-slate-500">Track payment transactions and statuses</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-4"><div className="text-sm text-slate-500">Transactions</div><div className="text-2xl font-bold text-slate-900 mt-1">{items.length}</div></div>
        <div className="card p-4"><div className="text-sm text-slate-500">Paid Amount (listed)</div><div className="text-2xl font-bold text-emerald-600 mt-1">{fmt(totalPaid)}</div></div>
        <div className="card p-4"><div className="text-sm text-slate-500">Pending</div><div className="text-2xl font-bold text-amber-600 mt-1">{items.filter(p=>p.payment_status==='Pending').length}</div></div>
      </div>

      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <select className="input w-auto" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {['Pending','Paid','Failed','Refunded'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="input w-auto" value={method} onChange={e => setMethod(e.target.value)}>
          <option value="">All methods</option>
          {['Cash','Bank Transfer','E-Wallet','Credit/Debit Card'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Payment ID</th>
                <th className="text-left px-4 py-3 font-medium">Order ID</th>
                <th className="text-left px-4 py-3 font-medium">Method</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Amount</th>
                <th className="text-left px-4 py-3 font-medium">Paid At</th>
                <th className="text-right px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="7" className="px-4 py-8 text-center text-slate-400">Loading...</td></tr>}
              {!loading && items.map(p => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-medium text-slate-800">#{p.id}</td>
                  <td className="px-4 py-3 text-slate-600">#{p.order_id}</td>
                  <td className="px-4 py-3 text-slate-600">{p.payment_method}</td>
                  <td className="px-4 py-3"><StatusBadge value={p.payment_status} /></td>
                  <td className="px-4 py-3 text-right font-medium">{fmt(p.amount)}</td>
                  <td className="px-4 py-3 text-slate-600">{p.paid_at ? new Date(p.paid_at).toLocaleString() : '-'}</td>
                  <td className="px-4 py-3 text-right">
                    <select className="text-xs border border-slate-200 rounded px-2 py-1 bg-white" value={p.payment_status} onChange={e => updateStatus(p, e.target.value)}>
                      {['Pending','Paid','Failed','Refunded'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
              {!loading && items.length === 0 && <tr><td colSpan="7" className="px-4 py-10 text-center text-slate-400">No payments found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
