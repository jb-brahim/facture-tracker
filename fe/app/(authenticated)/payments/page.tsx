"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Search, CreditCard, Loader2, BookOpen, X, AlertTriangle, Trash2 } from "lucide-react"
import { usePayments, useCancelPayment, useDeletePayment } from "@/hooks/use-payments"
import { useTranslation } from "react-i18next"
import { format } from "date-fns"
import { toast } from "react-hot-toast"
import { CreatePaymentDialog } from "@/components/create-payment-dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"


export default function PaymentsPage() {
  const { t } = useTranslation()
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")

  const { data, isLoading } = usePayments({ search: search || undefined })
  const cancelPayment = useCancelPayment()
  const deletePayment = useDeletePayment()

  const handleCancel = async (id: string) => {
    try {
      await cancelPayment.mutateAsync(id)
      toast.success("Payment cancelled")
    } catch {
      toast.error("Failed to cancel payment")
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await deletePayment.mutateAsync(id)
      toast.success("Payment deleted permanently")
    } catch {
      toast.error("Failed to delete payment")
    }
  }

  const payments = data?.payments || []

  const filtered = payments.filter((p: any) => {
    if (statusFilter === "all") return true
    return p.status === statusFilter
  })

  const statusVariant: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    active: "default",
    depleted: "secondary",
    cancelled: "destructive",
  }

  const statusColor: Record<string, string> = {
    active: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30",
    depleted: "bg-muted text-muted-foreground border-border",
    cancelled: "bg-destructive/10 text-destructive border-destructive/30",
  }

  const totalActive = payments.filter((p: any) => p.status === "active").length
  const totalRemaining = payments
    .filter((p: any) => p.status === "active")
    .reduce((sum: number, p: any) => sum + (p.remainingAmount || 0), 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight text-balance">{t("payments.title")}</h1>
          <p className="text-base text-muted-foreground text-pretty">{t("payments.subtitle")}</p>
        </div>
        <CreatePaymentDialog />
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-primary/10">
                <CreditCard className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">{t("payments.active")} Payments</p>
                <p className="text-2xl font-bold">{totalActive}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500/10">
                <CreditCard className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">Total {t("payments.remaining")}</p>
                <p className="text-2xl font-bold text-emerald-600">
                  {totalRemaining.toLocaleString("fr-TN", { minimumFractionDigits: 3 })}
                  <span className="text-sm text-muted-foreground font-normal ml-1">TND</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-orange-500/10">
                <AlertTriangle className="h-5 w-5 text-orange-500" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">Total Payments</p>
                <p className="text-2xl font-bold">{payments.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table Card */}
      <Card className="border-border/50 shadow-lg">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("payments.searchPlaceholder")}
                className="pl-11 h-11 rounded-xl border-border/50 bg-background/50"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {/* Status filter tabs */}
            <div className="flex gap-1.5 p-1 rounded-xl bg-accent/30 border border-border/50">
              {[
                { key: "all", label: t("payments.filterAll") },
                { key: "active", label: t("payments.filterActive") },
                { key: "depleted", label: t("payments.filterDepleted") },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setStatusFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    statusFilter === key
                      ? "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <div className="flex flex-col justify-center items-center py-16 gap-3">
              <div className="h-12 w-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
              <p className="text-sm font-medium text-muted-foreground animate-pulse">{t("common.loading")}</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
              <div className="p-4 rounded-2xl bg-primary/5">
                <CreditCard className="h-10 w-10 text-primary/30" />
              </div>
              <p className="font-semibold text-foreground">{t("payments.noPayments")}</p>
              <p className="text-sm text-muted-foreground">{t("payments.noPaymentsDesc")}</p>
            </div>
          ) : (
            <div className="rounded-xl border border-border/50 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-accent/30 hover:bg-accent/40">
                    <TableHead className="font-semibold">{t("payments.type")}</TableHead>
                    <TableHead className="font-semibold">{t("payments.supplier")}</TableHead>
                    <TableHead className="font-semibold">{t("payments.reference")}</TableHead>
                    <TableHead className="font-semibold">{t("payments.date")}</TableHead>
                    <TableHead className="font-semibold text-right">{t("payments.amount")}</TableHead>
                    <TableHead className="font-semibold text-right">{t("payments.remaining")}</TableHead>
                    <TableHead className="font-semibold">{t("payments.status")}</TableHead>
                    <TableHead className="font-semibold text-right">{t("payments.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((payment: any) => {
                    const pct = payment.amount > 0 ? (payment.remainingAmount / payment.amount) * 100 : 0
                    const isLow = pct <= 10 && payment.status === "active"

                    return (
                      <TableRow key={payment._id} className="hover:bg-accent/20 transition-colors">
                        {/* Type */}
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={`font-bold text-xs ${
                              payment.type === "cheque"
                                ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/30"
                                : "bg-blue-500/10 text-blue-700 border-blue-500/30"
                            }`}
                          >
                            {payment.type === "cheque" ? t("payments.cheque") : t("payments.traite")}
                          </Badge>
                        </TableCell>

                        {/* Supplier */}
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="p-1.5 rounded-lg bg-primary/10">
                              <CreditCard className="h-3 w-3 text-primary" />
                            </div>
                            <div>
                              <p className="font-semibold text-sm leading-tight">
                                {payment.supplier?.name || "—"}
                              </p>
                              <p className="text-[10px] text-muted-foreground font-mono">
                                {payment.supplier?.matriculeFiscale}
                              </p>
                            </div>
                          </div>
                        </TableCell>

                        {/* Reference */}
                        <TableCell>
                          <span className="font-mono text-xs bg-accent/50 px-2 py-1 rounded-lg">
                            {payment.reference}
                          </span>
                          {payment.bank && (
                            <p className="text-[10px] text-muted-foreground mt-0.5">{payment.bank}</p>
                          )}
                        </TableCell>

                        {/* Date */}
                        <TableCell className="text-sm text-muted-foreground">
                          {payment.date ? format(new Date(payment.date), "dd/MM/yyyy") : "—"}
                          {payment.dueDate && (
                            <p className="text-[10px] text-orange-500">
                              Due: {format(new Date(payment.dueDate), "dd/MM/yyyy")}
                            </p>
                          )}
                        </TableCell>

                        {/* Amount */}
                        <TableCell className="text-right">
                          <span className="font-bold text-foreground">
                            {Number(payment.amount || 0).toLocaleString("fr-TN", { minimumFractionDigits: 3 })}
                          </span>
                          <span className="text-xs text-muted-foreground ml-1">TND</span>
                        </TableCell>

                        {/* Remaining with progress bar */}
                        <TableCell className="text-right">
                          <div className="flex flex-col items-end gap-1">
                            <div className="flex items-center gap-1">
                              {isLow && <AlertTriangle className="h-3 w-3 text-orange-500" />}
                              <span className={`font-bold text-sm ${isLow ? "text-orange-500" : "text-emerald-600"}`}>
                                {Number(payment.remainingAmount || 0).toLocaleString("fr-TN", { minimumFractionDigits: 3 })}
                              </span>
                              <span className="text-[10px] text-muted-foreground">TND</span>
                            </div>
                            {/* Progress bar */}
                            {payment.status === "active" && (
                              <div className="w-20 h-1.5 rounded-full bg-accent overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    pct <= 10 ? "bg-orange-500" : pct <= 30 ? "bg-yellow-500" : "bg-emerald-500"
                                  }`}
                                  style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
                                />
                              </div>
                            )}
                          </div>
                        </TableCell>

                        {/* Status */}
                        <TableCell>
                          <Badge variant="outline" className={`text-xs font-semibold ${statusColor[payment.status] || ""}`}>
                            {t(`payments.${payment.status}` as any)}
                          </Badge>
                        </TableCell>

                        {/* Actions */}
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {/* View Ledger — navigate to full page */}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="rounded-lg hover:bg-primary/10 hover:text-primary h-8 px-2 text-xs"
                              onClick={() => {
                                const name = encodeURIComponent(payment.supplier?.name || "")
                                const mf = encodeURIComponent(payment.supplier?.matriculeFiscale || "")
                                router.push(`/payments/ledger/${payment.supplier?._id}?name=${name}&mf=${mf}`)
                              }}
                            >
                              <BookOpen className="h-3.5 w-3.5 mr-1" />
                              {t("payments.ledger")}
                            </Button>

                            {/* Cancel (only for active) */}
                            {payment.status === "active" && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-orange-500 hover:bg-orange-500/10"
                                    title={t("payments.cancelTitle")}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent className="rounded-3xl border-border/50">
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>{t("payments.cancelTitle")}</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      {t("payments.cancelDescription")}
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel className="rounded-xl">{t("payments.cancel")}</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => handleCancel(payment._id)}
                                      className="rounded-xl bg-orange-500 text-white hover:bg-orange-600"
                                    >
                                      {t("payments.cancelConfirm")}
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}

                            {/* Delete (permanent — always visible) */}
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive hover:bg-destructive/10"
                                  title="Delete permanently"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent className="rounded-3xl border-border/50">
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete payment permanently?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will <strong>permanently remove</strong> cheque / traite{" "}
                                    <strong>#{payment.reference}</strong> from the system. This action cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel className="rounded-xl">{t("payments.cancel")}</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => handleDelete(payment._id)}
                                    className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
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
    </div>
  )
}
