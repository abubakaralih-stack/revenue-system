import { useEffect, useState } from 'react'
import api from '../services/api'
import StatCard from '../components/StatCard'
import StatusBadge from '../components/StatusBadge'
import { DollarSign, ShoppingCart, Users, Package, TrendingUp, Calendar } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, Legend } from 'recharts'

const COLORS = ['#2f7df6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']

const fmt = (n) => '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmtShort = (n) => '₱' + Number(n || 0).toLocaleString('en-PH')

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [period, setPeriod] = useState('month')
  const [recentOrders, setRecentOrders] = useState([])

  const load = async () => {
    setLoading(true); setError('')
    try {
      const [res, ordersRes] = await Promise.all([
        api.get('/analytics/overview', { params: { period } }),
        api.get('/orders', { params: { page: 1, page_size: 8 } }),
      ])
      setData(res.data)
      setRecentOrders(ordersRes.data.items || [])
    } catch (e) {
      setError(e.response?.data?.detail || 'Failed to load dashboard data. Make sure the backend is running and ETL has been executed.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [period])

  if (loading) return <div className="text-slate-500">Loading dashboard...</div>
  if (error) return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
      <div className="card p-6 text-red-700 bg-red-50 border-red-100">{error}</div>
      <button className="btn-primary" onClick={load}>Retry</button>
    </div>
  )

  const k = data.kpis

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Revenue Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">Overview of business performance and sales analytics</p>
        </div>
        <div className="flex items-center gap-2">
          <Calendar size={16} className="text-slate-400" />
          <select className="input w-auto" value={period} onChange={e => setPeriod(e.target.value)}>
            <option value="today">Today</option>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
            <option value="quarter">This Quarter</option>
            <option value="year">This Year</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard title="Total Revenue" value={fmt(k.total_revenue)} subtitle={`${data.start_date} to ${data.end_date}`} icon={DollarSign} color="bg-emerald-50 text-emerald-600" />
        <StatCard title="Total Orders" value={k.total_orders.toLocaleString()} subtitle="Orders in selected period" icon={ShoppingCart} color="bg-blue-50 text-blue-600" />
        <StatCard title="Total Customers" value={k.total_customers.toLocaleString()} subtitle="Unique customers" icon={Users} color="bg-violet-50 text-violet-600" />
        <StatCard title="Total Products" value={k.total_products.toLocaleString()} subtitle="Active products in catalog" icon={Package} color="bg-amber-50 text-amber-600" />
        <StatCard title="Avg. Order Value" value={fmt(k.avg_order_value)} subtitle="Per order (net)" icon={TrendingUp} color="bg-cyan-50 text-cyan-600" />
        <StatCard title="Items Sold" value={k.total_items_sold.toLocaleString()} subtitle="Units sold in period" icon={Package} color="bg-rose-50 text-rose-600" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="card p-5 xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-slate-800">Revenue Trend</h2>
              <p className="text-xs text-slate-500">Daily net sales for selected period</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.daily_sales}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{fontSize: 12}} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{fontSize: 12}} tickFormatter={(v) => `₱${(v/1000).toFixed(0)}k`} />
                <Tooltip formatter={(v) => fmt(v)} />
                <Line type="monotone" dataKey="revenue" stroke="#2f7df6" strokeWidth={2.5} dot={false} name="Revenue" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="font-semibold text-slate-800">Order Status</h2>
          <p className="text-xs text-slate-500 mb-4">Distribution of all orders</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.order_status_distribution} dataKey="count" nameKey="status" innerRadius={55} outerRadius={90} paddingAngle={3}>
                  {data.order_status_distribution.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold text-slate-800">Monthly Revenue</h2>
          <p className="text-xs text-slate-500 mb-4">Last 12 months</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthly_revenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month_name" tick={{fontSize: 11}} tickFormatter={(v) => v.slice(0,3)} />
                <YAxis tick={{fontSize: 12}} tickFormatter={(v) => `₱${(v/1000).toFixed(0)}k`} />
                <Tooltip formatter={(v) => fmt(v)} />
                <Bar dataKey="revenue" fill="#2f7df6" radius={[4,4,0,0]} name="Revenue" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="font-semibold text-slate-800">Revenue by Category</h2>
          <p className="text-xs text-slate-500 mb-4">Selected period</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.revenue_by_category} layout="vertical" margin={{left: 20}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{fontSize: 12}} tickFormatter={(v) => `₱${(v/1000).toFixed(0)}k`} />
                <YAxis type="category" dataKey="category" tick={{fontSize: 12}} width={90} />
                <Tooltip formatter={(v) => fmt(v)} />
                <Bar dataKey="revenue" fill="#10b981" radius={[0,4,4,0]} name="Revenue" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold text-slate-800 mb-4">Top-Selling Products</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-100">
                  <th className="py-2 pr-3 font-medium">Product</th>
                  <th className="py-2 pr-3 font-medium">Qty</th>
                  <th className="py-2 font-medium text-right">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {data.top_products.map((p, i) => (
                  <tr key={i} className="border-b border-slate-50 last:border-0">
                    <td className="py-2.5 pr-3 text-slate-700">{p.product_name}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{p.quantity}</td>
                    <td className="py-2.5 text-right font-medium text-slate-800">{fmt(p.revenue)}</td>
                  </tr>
                ))}
                {data.top_products.length === 0 && <tr><td colSpan="3" className="py-6 text-center text-slate-400">No sales data yet. Run ETL after creating orders.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="font-semibold text-slate-800 mb-4">Recent Orders</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-100">
                  <th className="py-2 pr-3 font-medium">Order #</th>
                  <th className="py-2 pr-3 font-medium">Customer</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o.id} className="border-b border-slate-50 last:border-0">
                    <td className="py-2.5 pr-3 text-slate-700 font-medium">{o.order_number}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{o.customer?.full_name}</td>
                    <td className="py-2.5 pr-3"><StatusBadge value={o.status} /></td>
                    <td className="py-2.5 text-right font-medium text-slate-800">{fmt(o.total_amount)}</td>
                  </tr>
                ))}
                {recentOrders.length === 0 && <tr><td colSpan="4" className="py-6 text-center text-slate-400">No orders yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
