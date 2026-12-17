const styles = {
  Pending: 'bg-amber-50 text-amber-700 border border-amber-100',
  Processing: 'bg-blue-50 text-blue-700 border border-blue-100',
  Shipped: 'bg-indigo-50 text-indigo-700 border border-indigo-100',
  Delivered: 'bg-emerald-50 text-emerald-700 border border-emerald-100',
  Cancelled: 'bg-red-50 text-red-700 border border-red-100',
  Refunded: 'bg-slate-100 text-slate-700 border border-slate-200',
  Paid: 'bg-emerald-50 text-emerald-700 border border-emerald-100',
  Failed: 'bg-red-50 text-red-700 border border-red-100',
}

export default function StatusBadge({ value }) {
  return <span className={`badge ${styles[value] || 'bg-slate-100 text-slate-700'}`}>{value}</span>
}
