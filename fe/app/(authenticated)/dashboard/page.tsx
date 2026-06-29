"use client"

import { useDashboardStats } from "@/hooks/use-admin"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Banknote, FileText, Users, TrendingUp, ArrowUpRight, ArrowDownRight, Building2, Sparkles } from "lucide-react"
import { CardDescription } from "@/components/ui/card"
import { useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { useRouter } from "next/navigation"
import { useTranslation } from "react-i18next"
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
  const { t } = useTranslation()

  useEffect(() => {
    if (!loading && user?.role !== "admin" && user?.role !== "owner") {
      router.push("/invoices")
    }
  }, [user, loading, router])

  if (loading || (user?.role !== "admin" && user?.role !== "owner")) return null

  if (isLoading) {
    return (
      <div className="flex flex-col justify-center items-center h-[60vh] gap-3">
        <div className="relative">
          <div className="h-12 w-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin"></div>
        </div>
        <p className="text-sm font-medium text-muted-foreground animate-pulse">{t('common.loading')}</p>
      </div>
    )
  }

  const kpis = [
    {
      title: t('dashboard.totalExpenses'),
      value: `${stats?.totalExpenses?.toLocaleString() || "0"} TND`,
      icon: Banknote,
      description: "Current Month", // Need translation for this
      trend: "+12.5%",
      trendUp: true,
      gradient: "from-chart-1/20 to-chart-1/5",
    },
    {
      title: t('dashboard.totalInvoices'),
      value: stats?.invoiceCount || "0",
      icon: FileText,
      description: "Pending processing", // Need translation
      trend: "+8.2%",
      trendUp: true,
      gradient: "from-chart-2/20 to-chart-2/5",
    },
    {
      title: t('common.suppliers'),
      value: stats?.supplierCount || "0",
      icon: Users,
      description: t('dashboard.activeSuppliers'),
      trend: "+3.1%",
      trendUp: true,
      gradient: "from-chart-3/20 to-chart-3/5",
    },
    {
      title: t('dashboard.forecast'),
      value: `${stats?.forecast?.toLocaleString() || "0"} TND`,
      icon: TrendingUp,
      description: "Next month prediction", // Need translation
      trend: "Est.",
      trendUp: true,
      gradient: "from-chart-4/20 to-chart-4/5",
    },
  ]

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight text-balance">{t('dashboard.title')}</h1>
        <p className="text-base text-muted-foreground text-pretty">
          {t('dashboard.subtitle')}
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
              <TrendingUp className="h-5 w-5 text-primary" /> {t('dashboard.expenseTrends')}
            </CardTitle>
            <CardDescription>{t('dashboard.monthlySpending')}</CardDescription>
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
                // Switch drawing direction if RTL? Recharts might handle RTL or we might need to reverse data.
                // For now assuming LTR layout for charts is acceptable or auto-handled.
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
              <CardTitle className="text-xl font-bold">{t('dashboard.latestInvoices')}</CardTitle>
              <p className="text-sm text-muted-foreground">Recent billing activity</p>
            </div>
            <Link href="/invoices/all">
              <Button variant="ghost" size="sm" className="text-primary hover:text-primary hover:bg-primary/10">
                {t('dashboard.viewAll')}
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="relative w-full overflow-auto">
              <table className="w-full caption-bottom text-sm text-left">
                <thead className="[&_tr]:border-b border-border/50">
                  <tr className="transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                    <th className="h-10 px-2 font-medium text-muted-foreground">{t('invoices.supplier')}</th>
                    <th className="h-10 px-2 font-medium text-muted-foreground">{t('invoices.reference')}</th>
                    <th className="h-10 px-2 font-medium text-muted-foreground text-right">{t('invoices.amount')}</th>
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
              <CardTitle className="text-xl font-bold">{t('common.suppliers')}</CardTitle>
              <p className="text-sm text-muted-foreground">{t('dashboard.activeSuppliers')}</p>
            </div>
            <Link href="/suppliers">
              <Button variant="ghost" size="sm" className="text-primary hover:text-primary hover:bg-primary/10">
                {t('dashboard.viewAll')}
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
