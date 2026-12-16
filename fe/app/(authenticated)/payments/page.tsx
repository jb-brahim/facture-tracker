"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Search, CreditCard, Loader2, BookOpen, AlertTriangle, Trash2, Pencil, Clock } from "lucide-react"
import { usePayments, useDeletePayment } from "@/hooks/use-payments"
import { useTranslation } from "react-i18next"
import { format } from "date-fns"
import { toast } from "react-hot-toast"
import { CreatePaymentDialog } from "@/components/create-payment-dialog"
import { EditPaymentDialog } from "@/components/edit-payment-dialog"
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
  const [editingPayment, setEditingPayment] = useState<any>(null)

  const { data, isLoading } = usePayments({ search: search || undefined })
  const deletePayment = useDeletePayment()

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
    scheduled: "outline",
    depleted: "secondary",
    cancelled: "destructive",
  }

  const statusColor: Record<string, string> = {
    active: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30",
    scheduled: "bg-amber-500/10 text-amber-700 border-amber-500/30",
    depleted: "bg-muted text-muted-foreground border-border",
    cancelled: "bg-destructive/10 text-destructive border-destructive/30",
  }

  const totalActive = payments.filter((p: any) => p.status === "active").length
  const totalRemaining = payments
    .filter((p: any) => p.status === "active")
    .reduce((sum: number, p: any) => sum + (p.remainingAmount || 0), 0)
  const scheduledPayments = payments.filter((p: any) => p.status === "scheduled")
  const totalScheduled = scheduledPayments.reduce((sum: number, p: any) => sum + (p.amount || 0), 0)

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-1 min-w-0">
          <h1 className="text-3xl font-bold tracking-tight text-balance">{t("payments.title")}</h1>
          <p className="text-sm text-muted-foreground text-pretty">{t("payments.subtitle")}</p>
        </div>
        <div className="shrink-0">
          <CreatePaymentDialog />
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-primary/10 shrink-0">
                <CreditCard className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground font-medium truncate">{t("payments.active")} Payments</p>
                <p className="text-2xl font-bold">{totalActive}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 shrink-0">
                <CreditCard className="h-5 w-5 text-emerald-600" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground font-medium truncate">Total {t("payments.remaining")}</p>
                <p className="text-xl font-bold text-emerald-600 truncate">
                  {totalRemaining.toLocaleString("fr-TN", { minimumFractionDigits: 3 })}
                  <span className="text-xs text-muted-foreground font-normal ml-1">TND</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card
          onClick={() => setStatusFilter(statusFilter === "scheduled" ? "all" : "scheduled")}
          className={`border-amber-500/30 bg-amber-500/[0.02] shadow-sm cursor-pointer transition-all hover:border-amber-500/60 hover:bg-amber-500/[0.05] hover:shadow-md ${
            statusFilter === "scheduled" ? "ring-2 ring-amber-500/30" : ""
          }`}
          title="Click to filter scheduled traites"
        >
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/10 shrink-0">
                <Clock className="h-5 w-5 text-amber-600" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground font-medium truncate">
                  {t("payments.scheduledTraites")} ({scheduledPayments.length})
                </p>
                <p className="text-xl font-bold text-amber-600 truncate">
                  {totalScheduled.toLocaleString("fr-TN", { minimumFractionDigits: 3 })}
                  <span className="text-xs text-muted-foreground font-normal ml-1">TND</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-orange-500/10 shrink-0">
                <AlertTriangle className="h-5 w-5 text-orange-500" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground font-medium truncate">Total Payments</p>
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
                { key: "scheduled", label: t("payments.filterScheduled") },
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
            <div className="rounded-xl border border-border/50 overflow-x-auto">
              <Table className="w-full">
                <TableHeader>
                  <TableRow className="bg-accent/30 hover:bg-accent/40">
                    <TableHead className="font-semibold text-xs px-2.5">{t("payments.type")}</TableHead>
                    <TableHead className="font-semibold text-xs px-2.5">{t("payments.supplier")}</TableHead>
                    <TableHead className="font-semibold text-xs px-2.5">{t("payments.reference")}</TableHead>
                    <TableHead className="font-semibold text-xs px-2.5">{t("payments.date")}</TableHead>
                    <TableHead className="font-semibold text-xs px-2.5 text-right">{t("payments.amount")}</TableHead>
                    <TableHead className="font-semibold text-xs px-2.5 text-right">{t("payments.remaining")}</TableHead>
                    <TableHead className="font-semibold text-xs px-2.5">{t("payments.status")}</TableHead>
                    <TableHead className="font-semibold text-xs px-2.5 text-right">{t("payments.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((payment: any) => {
                    const pct = payment.amount > 0 ? (payment.remainingAmount / payment.amount) * 100 : 0
                    const isLow = pct <= 10 && payment.status === "active"

                    return (
                      <TableRow key={payment._id} className="hover:bg-accent/20 transition-colors">
                        {/* Type */}
                        <TableCell className="px-2.5 py-2.5">
                          <Badge
                            variant="outline"
                            className={`font-bold text-[11px] whitespace-nowrap ${
                              payment.type === "cheque"
                                ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/30"
                                : payment.type === "traite"
                                ? "bg-blue-500/10 text-blue-700 border-blue-500/30"
                                : "bg-purple-500/10 text-purple-700 border-purple-500/30"
                            }`}
                          >
                            {payment.type === "cheque"
                              ? t("payments.cheque")
                              : payment.type === "traite"
                              ? t("payments.traite")
                              : payment.virementType === "multiple"
                              ? `${t("payments.virement")} (M)`
                              : `${t("payments.virement")} (S)`}
                          </Badge>
                        </TableCell>

                        {/* Supplier */}
                        <TableCell className="px-2.5 py-2.5 max-w-[180px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="p-1.5 rounded-lg bg-primary/10 shrink-0 hidden xl:flex">
                              <CreditCard className="h-3 w-3 text-primary" />
                            </div>
                            <div className="min-w-0">
                              <p
                                className="font-semibold text-xs leading-tight truncate"
                                title={payment.supplier?.name || "—"}
                              >
                                {payment.supplier?.name || "—"}
                              </p>
                              <p className="text-[10px] text-muted-foreground font-mono truncate">
                                {payment.supplier?.matriculeFiscale}
                              </p>
                            </div>
                          </div>
                        </TableCell>

                        {/* Reference */}
                        <TableCell className="px-2.5 py-2.5 max-w-[155px]">
                          <span
                            className="font-mono text-[11px] bg-accent/50 px-1.5 py-0.5 rounded-md font-bold inline-block max-w-full truncate"
                            title={payment.reference}
                          >
                            {payment.reference}
                          </span>
                          {payment.bank && (
                            <p className="text-[10px] text-muted-foreground mt-0.5 truncate" title={payment.bank}>
                              {payment.bank}
                            </p>
                          )}
                          {payment.type === "virement" && payment.transfers && payment.transfers.length > 0 && (
                            <div className="mt-0.5 space-y-0.5 text-[10px] text-muted-foreground">
                              {payment.transfers.map((tr: any, idx: number) => (
                                <p
                                  key={idx}
                                  className="truncate max-w-[145px]"
                                  title={`${tr.beneficiaryName || ""}${tr.rib ? ` (RIB: ${tr.rib})` : ""}${tr.motif ? ` — ${tr.motif}` : ""}`}
                                >
                                  <span className="font-medium text-foreground">{tr.beneficiaryName || "—"}</span>
                                  {tr.rib ? ` (RIB: ${tr.rib})` : ""}
                                  {tr.motif ? ` — ${tr.motif}` : ""}
                                </p>
                              ))}
                            </div>
                          )}
                        </TableCell>

                        {/* Date */}
                        <TableCell className="px-2.5 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                          {payment.date ? format(new Date(payment.date), "dd/MM/yyyy") : "—"}
                          {payment.dueDate && (
                            <p className="text-[10px] text-orange-500">
                              Due: {format(new Date(payment.dueDate), "dd/MM/yyyy")}
                            </p>
                          )}
                        </TableCell>

                        {/* Amount */}
                        <TableCell className="px-2.5 py-2.5 text-right whitespace-nowrap">
                          <span className="font-bold text-xs text-foreground">
                            {Number(payment.amount || 0).toLocaleString("fr-TN", { minimumFractionDigits: 3 })}
                          </span>
                          <span className="text-[10px] text-muted-foreground ml-1">TND</span>
                        </TableCell>

                        {/* Remaining with progress bar */}
                        <TableCell className="px-2.5 py-2.5 text-right whitespace-nowrap">
                          <div className="flex flex-col items-end gap-1">
                            <div className="flex items-center gap-1">
                              {isLow && <AlertTriangle className="h-3 w-3 text-orange-500" />}
                              {payment.status === "scheduled" && <Clock className="h-3 w-3 text-amber-600" />}
                              <span
                                className={`font-bold text-xs ${
                                  payment.status === "scheduled"
                                    ? "text-amber-600"
                                    : payment.status !== "active"
                                    ? "text-muted-foreground"
                                    : isLow
                                    ? "text-orange-500"
                                    : "text-emerald-600"
                                }`}
                              >
                                {Number(payment.remainingAmount || 0).toLocaleString("fr-TN", { minimumFractionDigits: 3 })}
                              </span>
                              <span className="text-[10px] text-muted-foreground">TND</span>
                            </div>
                            {/* Progress bar */}
                            {payment.status === "active" && (
                              <div className="w-16 h-1.5 rounded-full bg-accent overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    pct <= 10 ? "bg-orange-500" : pct <= 30 ? "bg-yellow-500" : "bg-emerald-500"
                                  }`}
                                  style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
                                />
                              </div>
                            )}
                            {payment.status === "scheduled" && payment.dueDate && (
                              <span className="text-[10px] text-amber-600/80 font-medium">
                                Starts {format(new Date(payment.dueDate), "dd/MM/yyyy")}
                              </span>
                            )}
                          </div>
                        </TableCell>

                        {/* Status */}
                        <TableCell className="px-2.5 py-2.5">
                          <Badge variant="outline" className={`text-[11px] font-semibold ${statusColor[payment.status] || ""}`}>
                            {t(`payments.${payment.status}` as any)}
                          </Badge>
                        </TableCell>

                        {/* Actions */}
                        <TableCell className="px-2.5 py-2.5 text-right whitespace-nowrap">
                          <div className="flex justify-end items-center gap-0.5">
                            {/* View Ledger — navigate to full page */}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="rounded-lg hover:bg-primary/10 hover:text-primary h-7 px-2 text-xs"
                              title={t("payments.ledger")}
                              onClick={() => {
                                const name = encodeURIComponent(payment.supplier?.name || "")
                                const mf = encodeURIComponent(payment.supplier?.matriculeFiscale || "")
                                router.push(`/payments/ledger/${payment.supplier?._id}?name=${name}&mf=${mf}`)
                              }}
                            >
                              <BookOpen className="h-3.5 w-3.5 xl:mr-1" />
                              <span className="hidden xl:inline">{t("payments.ledger")}</span>
                            </Button>

                            {/* Update */}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-primary hover:bg-primary/10"
                              title={t("payments.updatePayment")}
                              onClick={() => setEditingPayment(payment)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>

                            {/* Delete (permanent — always visible) */}
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-destructive hover:bg-destructive/10"
                                  title="Delete permanently"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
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

      {/* Edit Payment Dialog */}
      <EditPaymentDialog
        payment={editingPayment}
        open={!!editingPayment}
        onOpenChange={(open) => {
          if (!open) setEditingPayment(null)
        }}
      />
    </div>
  )
}
