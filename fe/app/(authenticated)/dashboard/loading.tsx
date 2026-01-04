export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-10 w-48 bg-accent/50 rounded-xl"></div>
        <div className="h-5 w-96 bg-accent/30 rounded-lg"></div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-32 bg-accent/30 rounded-2xl border border-border/50"></div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 h-96 bg-accent/30 rounded-2xl border border-border/50"></div>
        <div className="lg:col-span-3 h-96 bg-accent/30 rounded-2xl border border-border/50"></div>
      </div>
    </div>
  )
}
