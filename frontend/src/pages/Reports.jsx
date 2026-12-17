import { useEffect, useState } from 'react'
import api from '../services/api'
import { Download, Printer } from 'lucide-react'

const fmt = (n) => '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function downloadCSV(filename, rows) {
  if (!rows.length) return
  const headers = Object.keys(rows[0])
  const csv = [headers.join(','), ...rows.map(r => headers.map(h => `"${String(r[h] ?? '').replace(/"/g,'""')}"`).join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url)
}

export default function Reports() {
  const [tab, setTab] = useState('sales')
  const [groupBy, setGroupBy] = useState('month')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [data, setData] = useState({ items: [], summary: {} })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true); setError('')
    try {
      const params = {}
      if (startDate) params.start_date = startDate
      if (endDate) params.end_date = endDate
      if (tab === 'sales') params.group_by = groupBy
      const res = await api.get(`/reports/${tab}`, { params })
      setData(res.data)
    } catch (e) { setError(e.response?.data?.detail || 'Failed to load report. Ensure ETL has been run.') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [tab, groupBy])

  const tabs = [{id:'sales',label:'Sales Report'},{id:'revenue',label:'Revenue Report'},{id:'products',label:'Product Sales'}]

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
          <p className="text-sm text-slate-500">Generate and export revenue and sales reports</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={() => downloadCSV(`${tab}-report.csv`, data.items || [])}><Download size={16}/> Export CSV</button>
          <button className="btn-secondary" onClick={() => window.print()}><Printer size={16}/> Print</button>
        </div>
      </div>

      <div className="card p-2 flex gap-1 flex-wrap">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab===t.id ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{t.label}</button>
        ))}
      </div>

      <div className="card p-4 flex flex-col sm:flex-row gap-3 items-end">
        {tab === 'sales' && (
          <div>
            <label className="label">Group By</label>
            <select className="input w-auto" value={groupBy} onChange={e=>setGroupBy(e.target.value)}>
              <option value="day">Daily</option><option value="week">Weekly</option><option value="month">Monthly</option><option value="quarter">Quarterly</option><option value="year">Yearly</option>
            </select>
          </div>
        )}
        <div><label className="label">Start Date</label><input type="date" className="input" value={startDate} onChange={e=>setStartDate(e.target.value)} /></div>
        <div><label className="label">End Date</label><input type="date" className="input" value={endDate} onChange={e=>setEndDate(e.target.value)} /></div>
        <button className="btn-primary" onClick={load}>Apply Filter</button>
      </div>

      {error && <div className="card p-4 bg-red-50 text-red-700 border-red-100 text-sm">{error}</div>}

      {data.summary && Object.keys(data.summary).length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
          {Object.entries(data.summary).map(([k,v]) => (
            <div key={k} className="card p-3">
              <div className="text-xs text-slate-500 uppercase tracking-wide">{k.replace(/_/g,' ')}</div>
              <div className="text-lg font-semibold text-slate-800 mt-1">{typeof v === 'number' && k.includes('revenue') || k.includes('sales') || k.includes('profit') || k.includes('discount') || k.includes('amount') ? fmt(v) : Number(v).toLocaleString()}</div>
            </div>
          ))}
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? <div className="p-8 text-center text-slate-400">Loading report...</div> : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {(data.items?.[0] ? Object.keys(data.items[0]) : []).map(h => (
                    <th key={h} className="text-left px-4 py-3 font-medium capitalize">{h.replace(/_/g,' ')}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(data.items || []).map((row, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    {Object.entries(row).map(([k,v], j) => (
                      <td key={j} className="px-4 py-2.5 text-slate-700">
                        {typeof v === 'number' && (k.includes('sales')||k.includes('revenue')||k.includes('profit')||k.includes('discount')||k.includes('amount')||k.includes('net')||k.includes('gross')) ? fmt(v) : String(v)}
                      </td>
                    ))}
                  </tr>
                ))}
                {(!data.items || data.items.length === 0) && <tr><td className="px-4 py-10 text-center text-slate-400" colSpan="10">No report data. Run the ETL to populate the warehouse.</td></tr>}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
