import { useEffect, useState } from 'react'
import api from '../services/api'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, Legend } from 'recharts'

const COLORS = ['#2f7df6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']
const fmt = (n) => '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function Analytics() {
  const [period, setPeriod] = useState('year')
  const [overview, setOverview] = useState(null)
  const [revenue, setRevenue] = useState([])
  const [topProducts, setTopProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true); setError('')
    try {
      const [o, r, t] = await Promise.all([
        api.get('/analytics/overview', { params: { period } }),
        api.get('/analytics/revenue', { params: { period } }),
        api.get('/analytics/top-products', { params: { period, limit: 10 } }),
      ])
      setOverview(o.data); setRevenue(r.data.items || []); setTopProducts(t.data.items || [])
    } catch (e) { setError(e.response?.data?.detail || 'Failed to load analytics. Ensure ETL has been run.') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [period])

  if (loading) return <div className="text-slate-500">Loading analytics...</div>
  if (error) return <div className="card p-6 bg-red-50 text-red-700 border-red-100">{error}</div>

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Revenue Analytics</h1>
          <p className="text-sm text-slate-500">Data warehouse-driven sales and revenue insights (Star Schema)</p>
        </div>
        <select className="input w-auto" value={period} onChange={e => setPeriod(e.target.value)}>
          <option value="today">Today</option>
          <option value="week">This Week</option>
          <option value="month">This Month</option>
          <option value="quarter">This Quarter</option>
          <option value="year">This Year</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="card p-4"><div className="text-sm text-slate-500">Net Revenue</div><div className="text-2xl font-bold text-slate-900 mt-1">{fmt(overview.kpis.total_revenue)}</div></div>
        <div className="card p-4"><div className="text-sm text-slate-500">Orders</div><div className="text-2xl font-bold text-slate-900 mt-1">{overview.kpis.total_orders}</div></div>
        <div className="card p-4"><div className="text-sm text-slate-500">Avg. Order Value</div><div className="text-2xl font-bold text-slate-900 mt-1">{fmt(overview.kpis.avg_order_value)}</div></div>
        <div className="card p-4"><div className="text-sm text-slate-500">Items Sold</div><div className="text-2xl font-bold text-slate-900 mt-1">{overview.kpis.total_items_sold}</div></div>
      </div>

      <div className="card p-5">
        <h2 className="font-semibold text-slate-800 mb-1">Revenue & Profit Trend</h2>
        <p className="text-xs text-slate-500 mb-4">Gross, net, and profit over time (from fact_sales)</p>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={revenue}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" tick={{fontSize: 12}} tickFormatter={(v)=>v.slice(5)} />
              <YAxis tick={{fontSize: 12}} tickFormatter={(v)=>`₱${(v/1000).toFixed(0)}k`} />
              <Tooltip formatter={(v)=>fmt(v)} />
              <Legend />
              <Line type="monotone" dataKey="gross_sales" stroke="#94a3b8" name="Gross Sales" dot={false} />
              <Line type="monotone" dataKey="net_sales" stroke="#2f7df6" strokeWidth={2.5} name="Net Sales" dot={false} />
              <Line type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2} name="Profit" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold text-slate-800 mb-4">Payment Distribution</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={overview.payment_distribution} dataKey="revenue" nameKey="method" outerRadius={95} label={(e) => e.method}>
                  {overview.payment_distribution.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v)=>fmt(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-5">
          <h2 className="font-semibold text-slate-800 mb-4">Top Products by Revenue</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProducts.slice(0,6)} layout="vertical" margin={{left:20}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{fontSize:12}} tickFormatter={(v)=>`₱${(v/1000).toFixed(0)}k`} />
                <YAxis type="category" dataKey="product_name" tick={{fontSize:11}} width={110} />
                <Tooltip formatter={(v)=>fmt(v)} />
                <Bar dataKey="revenue" fill="#2f7df6" radius={[0,4,4,0]} name="Revenue" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="font-semibold text-slate-800 mb-4">Product Performance Detail</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600"><tr>
              <th className="text-left px-3 py-2">Product</th><th className="text-left px-3 py-2">Category</th>
              <th className="text-right px-3 py-2">Qty Sold</th><th className="text-right px-3 py-2">Revenue</th><th className="text-right px-3 py-2">Profit</th>
            </tr></thead>
            <tbody>
              {topProducts.map((p, i) => (
                <tr key={i} className="border-t border-slate-100">
                  <td className="px-3 py-2 text-slate-800">{p.product_name}</td>
                  <td className="px-3 py-2 text-slate-600">{p.category}</td>
                  <td className="px-3 py-2 text-right">{p.quantity_sold}</td>
                  <td className="px-3 py-2 text-right font-medium">{fmt(p.revenue)}</td>
                  <td className="px-3 py-2 text-right text-emerald-700">{fmt(p.profit)}</td>
                </tr>
              ))}
              {topProducts.length === 0 && <tr><td colSpan="5" className="px-3 py-8 text-center text-slate-400">No data. Run ETL to populate warehouse.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
