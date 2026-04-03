"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useSuppliers } from "@/hooks/use-invoices"
import { usePayments } from "@/hooks/use-payments"
import { useTranslation } from "react-i18next"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Building2,
  BookOpen,
  Search,
  Users,
  CreditCard,
  TrendingUp,
  AlertTriangle,
} from "lucide-react"

export default function EtatPaiementsPage() {
  const router = useRouter()
  const { t } = useTranslation()
  const [search, setSearch] = useState("")

  const { data: suppliers, isLoading: loadingSuppliers } = useSuppliers()
  const { data: paymentsData } = usePayments({})

  const payments = paymentsData?.payments || []

  // Build a quick lookup: supplierId → payment stats
  const paymentStats = payments.reduce((acc: Record<string, any>, p: any) => {
    const sid = p.supplier?._id
    if (!sid) return acc
    if (!acc[sid]) acc[sid] = { totalAmount: 0, remainingAmount: 0, count: 0, hasLow: false }
    acc[sid].totalAmount += p.amount || 0
    acc[sid].remainingAmount += p.remainingAmount || 0
    acc[sid].count += 1
    const pct = p.amount > 0 ? (p.remainingAmount / p.amount) * 100 : 0
    if (pct <= 10 && p.status === "active") acc[sid].hasLow = true
    return acc
  }, {})

  const filtered = (suppliers || []).filter((s: any) => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      s.name?.toLowerCase().includes(q) ||
      s.matriculeFiscale?.toLowerCase().includes(q)
    )
  })

  const totalSuppliers = suppliers?.length || 0
  const suppliersWithPayments = Object.keys(paymentStats).length
  const totalRemaining = payments
    .filter((p: any) => p.status === "active")
    .reduce((s: number, p: any) => s + (p.remainingAmount || 0), 0)

  const fmt = (n: number) =>
    n.toLocaleString("fr-TN", { minimumFractionDigits: 3 })

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">État des Paiements</h1>
        <p className="text-base text-muted-foreground">
          Vue d'ensemble des chèques et traites par fournisseur
        </p>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-primary/10">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">Fournisseurs Total</p>
                <p className="text-2xl font-bold">{totalSuppliers}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-blue-500/10">
                <CreditCard className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">Avec Paiements Actifs</p>
                <p className="text-2xl font-bold">{suppliersWithPayments}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500/10">
                <TrendingUp className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">Solde Restant Global</p>
                <p className="text-xl font-bold text-emerald-600">
                  {fmt(totalRemaining)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">TND</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Table Card ── */}
      <Card className="border-border/50 shadow-lg">
        <CardHeader className="pb-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher par nom ou matricule..."
              className="pl-11 h-11 rounded-xl border-border/50 bg-background/50"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loadingSuppliers ? (
            <div className="flex flex-col justify-center items-center py-16 gap-3">
              <div className="h-12 w-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
              <p className="text-sm font-medium text-muted-foreground animate-pulse">
                {t("common.loading")}
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <div className="p-4 rounded-2xl bg-primary/5">
                <Building2 className="h-10 w-10 text-primary/30" />
              </div>
              <p className="font-semibold">Aucun fournisseur trouvé</p>
            </div>
          ) : (
            <div className="rounded-b-xl overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-accent/30 hover:bg-accent/40">
                    <TableHead className="font-semibold pl-6">Fournisseur</TableHead>
                    <TableHead className="font-semibold">Matricule Fiscale</TableHead>
                    <TableHead className="font-semibold text-center">Nb Paiements</TableHead>
                    <TableHead className="font-semibold text-right">Total Émis</TableHead>
                    <TableHead className="font-semibold text-right">Solde Restant</TableHead>
                    <TableHead className="font-semibold text-center">Alerte</TableHead>
                    <TableHead className="font-semibold text-right pr-6">Grand-Livre</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((supplier: any) => {
                    const stats = paymentStats[supplier._id]

                    return (
                      <TableRow
                        key={supplier._id}
                        className="hover:bg-accent/20 transition-colors"
                      >
                        {/* Supplier Name */}
                        <TableCell className="pl-6">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-xl bg-primary/10 shrink-0">
                              <Building2 className="h-4 w-4 text-primary" />
                            </div>
                            <div>
                              <p className="font-semibold text-sm">{supplier.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {supplier.invoiceCount || 0} facture(s)
                              </p>
                            </div>
                          </div>
                        </TableCell>

                        {/* MF */}
                        <TableCell>
                          <span className="font-mono text-xs bg-accent/50 px-2 py-1 rounded-lg">
                            {supplier.matriculeFiscale || "—"}
                          </span>
                        </TableCell>

                        {/* Payment count */}
                        <TableCell className="text-center">
                          {stats ? (
                            <Badge variant="outline" className="bg-blue-500/10 text-blue-700 border-blue-500/30 font-bold">
                              {stats.count}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground/40 text-sm">—</span>
                          )}
                        </TableCell>

                        {/* Total issued */}
                        <TableCell className="text-right">
                          {stats ? (
                            <span className="font-semibold text-sm tabular-nums">
                              {fmt(stats.totalAmount)}
                              <span className="text-xs text-muted-foreground ml-1">TND</span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground/40 text-sm">—</span>
                          )}
                        </TableCell>

                        {/* Remaining */}
                        <TableCell className="text-right">
                          {stats ? (
                            <span className={`font-bold text-sm tabular-nums ${
                              stats.remainingAmount > 0 ? "text-emerald-600" : "text-muted-foreground"
                            }`}>
                              {fmt(stats.remainingAmount)}
                              <span className="text-xs font-normal text-muted-foreground ml-1">TND</span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground/40 text-sm">—</span>
                          )}
                        </TableCell>

                        {/* Alert */}
                        <TableCell className="text-center">
                          {stats?.hasLow ? (
                            <div className="flex justify-center">
                              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-orange-500/10 border border-orange-500/20">
                                <AlertTriangle className="h-3.5 w-3.5 text-orange-500" />
                                <span className="text-xs font-semibold text-orange-600">Solde bas</span>
                              </div>
                            </div>
                          ) : (
                            <span className="text-muted-foreground/30 text-xs">—</span>
                          )}
                        </TableCell>

                        {/* View Grand-Livre */}
                        <TableCell className="text-right pr-6">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="rounded-xl hover:bg-primary/10 hover:text-primary gap-1.5 font-medium"
                            onClick={() => {
                              const name = encodeURIComponent(supplier.name || "")
                              const mf = encodeURIComponent(supplier.matriculeFiscale || "")
                              router.push(`/payments/ledger/${supplier._id}?name=${name}&mf=${mf}`)
                            }}
                          >
                            <BookOpen className="h-4 w-4" />
                            Voir Grand-Livre
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* row count */}
      {!loadingSuppliers && (
        <p className="text-xs text-muted-foreground pl-1">
          {filtered.length} fournisseur(s) affiché(s)
        </p>
      )}
    </div>
  )
}
