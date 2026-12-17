import { useAuth } from '../hooks/useAuth'

export default function Settings() {
  const { user } = useAuth()
  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">System and account information</p>
      </div>

      <div className="card p-6">
        <h2 className="font-semibold text-slate-800 mb-4">Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div><div className="text-slate-500">Name</div><div className="font-medium text-slate-800 mt-1">{user?.full_name}</div></div>
          <div><div className="text-slate-500">Email</div><div className="font-medium text-slate-800 mt-1">{user?.email}</div></div>
          <div><div className="text-slate-500">Role</div><div className="font-medium text-slate-800 mt-1">{user?.role}</div></div>
          <div><div className="text-slate-500">Status</div><div className="font-medium text-emerald-700 mt-1">Active</div></div>
        </div>
      </div>

      <div className="card p-6">
        <h2 className="font-semibold text-slate-800 mb-4">System Configuration</h2>
        <div className="space-y-3 text-sm text-slate-600">
          <div className="flex justify-between py-2 border-b border-slate-100"><span>Backend API</span><span className="font-medium text-slate-800">http://localhost:8000/api</span></div>
          <div className="flex justify-between py-2 border-b border-slate-100"><span>API Documentation</span><a className="font-medium text-brand-600 hover:underline" href="http://localhost:8000/docs" target="_blank" rel="noreferrer">Swagger UI</a></div>
          <div className="flex justify-between py-2 border-b border-slate-100"><span>Database</span><span className="font-medium text-slate-800">PostgreSQL (operational + warehouse star schema)</span></div>
          <div className="flex justify-between py-2 border-b border-slate-100"><span>Analytics Source</span><span className="font-medium text-slate-800">warehouse.fact_sales (Star Schema)</span></div>
          <div className="flex justify-between py-2"><span>ETL Refresh</span><span className="font-medium text-slate-800">Run <code className="bg-slate-100 px-1.5 py-0.5 rounded">python -m etl.run_etl</code></span></div>
        </div>
      </div>

      <div className="card p-6">
        <h2 className="font-semibold text-slate-800 mb-2">About</h2>
        <p className="text-sm text-slate-600">E-Commerce Revenue System (ERP) - an academic IT project demonstrating full-stack development, REST API design, PostgreSQL data modeling, Star Schema data warehousing, ETL processing, and revenue analytics visualization.</p>
      </div>
    </div>
  )
}
