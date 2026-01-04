"use client"

import { useDashboardStats } from "@/hooks/use-admin"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { DollarSign, FileText, Users, TrendingUp, ArrowUpRight, ArrowDownRight, Building2, Sparkles } from "lucide-react"
import { CardDescription } from "@/components/ui/card"
import { useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { useRouter } from "next/navigation"
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from "recharts"

const COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
]

export default function AdminDashboard() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const { data: stats, isLoading } = useDashboardStats()

  useEffect(() => {
    if (!loading && user?.role !== "admin") {
      router.push("/invoices")
    }
  }, [user, loading, router])

  if (loading || user?.role !== "admin") return null

  if (isLoading) {
    return (
      <div className="flex flex-col justify-center items-center h-[60vh] gap-3">
        <div className="relative">
          <div className="h-12 w-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin"></div>
        </div>
        <p className="text-sm font-medium text-muted-foreground animate-pulse">Loading dashboard...</p>
      </div>
    )
  }

  const kpis = [
    {
      title: "Total Expenses",
      value: `${stats?.totalExpenses?.toLocaleString() || "0"} TND`,
      icon: DollarSign,
      description: "Current Month",
      trend: "+12.5%",
      trendUp: true,
      gradient: "from-chart-1/20 to-chart-1/5",
    },
    {
      title: "Total Invoices",
      value: stats?.invoiceCount || "0",
      icon: FileText,
      description: "Pending processing",
      trend: "+8.2%",
      trendUp: true,
      gradient: "from-chart-2/20 to-chart-2/5",
    },
    {
      title: "Suppliers",
      value: stats?.supplierCount || "0",
      icon: Users,
      description: "Active suppliers",
      trend: "+3.1%",
      trendUp: true,
      gradient: "from-chart-3/20 to-chart-3/5",
    },
    {
      title: "Forecast",
      value: `${stats?.forecast?.toLocaleString() || "0"} TND`,
      icon: TrendingUp,
      description: "Next month prediction",
      trend: "Est.",
      trendUp: true,
      gradient: "from-chart-4/20 to-chart-4/5",
    },
  ]

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight text-balance">Dashboard</h1>
        <p className="text-base text-muted-foreground text-pretty">
          Real-time overview of company expenses and invoice analytics
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, i) => (
          <Card
            key={i}
            className="group relative overflow-hidden border-border/50 bg-gradient-to-br from-card to-card/80 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 hover:-translate-y-0.5"
          >
            <div className={`absolute inset-0 bg-gradient-to-br ${kpi.gradient} opacity-50`}></div>
            <CardHeader className="relative flex flex-row items-start justify-between pb-3">
              <CardTitle className="text-sm font-semibold text-muted-foreground">{kpi.title}</CardTitle>
              <div className="p-2 rounded-xl bg-primary/10 group-hover:bg-primary/15 transition-colors">
                <kpi.icon className="h-4 w-4 text-primary" />
              </div>
            </CardHeader>
            <CardContent className="relative space-y-2">
              <div className="text-3xl font-bold tracking-tight">{kpi.value}</div>
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">{kpi.description}</p>
                <div
                  className={`flex items-center gap-1 text-xs font-medium ${kpi.trendUp ? "text-success" : "text-destructive"
                    }`}
                >
                  {kpi.trendUp ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                  <span>{kpi.trend}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 gap-6">
        <Card className="border-border/50 shadow-md hover:shadow-xl transition-shadow duration-300">
          <CardHeader className="pb-2">
            <CardTitle className="text-xl font-bold flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" /> Expense Trends
            </CardTitle>
            <CardDescription>Monthly spending overview for the last 12 months</CardDescription>
          </CardHeader>
          <CardContent className="h-[350px] w-full pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats?.monthlyExpenses || []}>
                <defs>
                  <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  tickFormatter={(value) => `${value}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--background)',
                    borderColor: 'var(--border)',
                    borderRadius: '12px',
                    fontSize: '12px'
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="var(--primary)"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorTotal)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-border/50 shadow-md hover:shadow-xl transition-shadow duration-300">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <div className="space-y-1">
              <CardTitle className="text-xl font-bold">Latest Invoices</CardTitle>
              <p className="text-sm text-muted-foreground">Recent billing activity</p>
            </div>
            <Link href="/invoices/all">
              <Button variant="ghost" size="sm" className="text-primary hover:text-primary hover:bg-primary/10">
                View All
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="relative w-full overflow-auto">
              <table className="w-full caption-bottom text-sm text-left">
                <thead className="[&_tr]:border-b border-border/50">
                  <tr className="transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                    <th className="h-10 px-2 font-medium text-muted-foreground">Provider</th>
                    <th className="h-10 px-2 font-medium text-muted-foreground">Reference</th>
                    <th className="h-10 px-2 font-medium text-muted-foreground text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="[&_tr:last-child]:border-0">
                  {stats?.recentInvoices?.map((invoice: any) => (
                    <tr key={invoice._id} className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted border-border/50">
                      <td className="p-2 align-middle font-medium">{invoice.supplier?.name}</td>
                      <td className="p-2 align-middle text-muted-foreground">{invoice.supplierReference}</td>
                      <td className="p-2 align-middle text-right font-semibold">
                        {invoice.amount.toLocaleString()} <span className="text-[10px] text-muted-foreground">TND</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-md hover:shadow-xl transition-shadow duration-300">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <div className="space-y-1">
              <CardTitle className="text-xl font-bold">Latest Suppliers</CardTitle>
              <p className="text-sm text-muted-foreground">Newly registered vendors</p>
            </div>
            <Link href="/suppliers">
              <Button variant="ghost" size="sm" className="text-primary hover:text-primary hover:bg-primary/10">
                View All
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="relative w-full overflow-auto">
              <table className="w-full caption-bottom text-sm text-left">
                <thead className="[&_tr]:border-b border-border/50">
                  <tr className="transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                    <th className="h-10 px-2 font-medium text-muted-foreground">Name</th>
                    <th className="h-10 px-2 font-medium text-muted-foreground">Fiscal ID</th>
                    <th className="h-10 px-2 font-medium text-muted-foreground text-right">Invoices</th>
                  </tr>
                </thead>
                <tbody className="[&_tr:last-child]:border-0">
                  {stats?.recentSuppliers?.map((supplier: any) => (
                    <tr key={supplier._id} className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted border-border/50">
                      <td className="p-2 align-middle font-medium">{supplier.name}</td>
                      <td className="p-2 align-middle text-muted-foreground">{supplier.matriculeFiscale}</td>
                      <td className="p-2 align-middle text-right font-semibold">{supplier.invoiceCount || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
