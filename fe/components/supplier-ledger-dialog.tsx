"use client"

import { useTranslation } from "react-i18next"
import { format } from "date-fns"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Loader2, BookOpen, TrendingUp, TrendingDown } from "lucide-react"
import { useSupplierLedger, type LedgerEntry } from "@/hooks/use-payments"

interface SupplierLedgerDialogProps {
  supplierId: string | null
  supplierName: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SupplierLedgerDialog({
  supplierId,
  supplierName,
  open,
  onOpenChange,
}: SupplierLedgerDialogProps) {
  const { t } = useTranslation()
  const { data: ledger, isLoading } = useSupplierLedger(open ? supplierId : null)

  const typeColor: Record<string, string> = {
    CHQ: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
    TRT: "bg-blue-500/10 text-blue-600 border-blue-500/20",
    FAC: "bg-orange-500/10 text-orange-600 border-orange-500/20",
  }

  const finalBalance = ledger && ledger.length > 0 ? ledger[ledger.length - 1].balance : 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl rounded-3xl border-border/50 max-h-[90vh] flex flex-col">
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2 text-xl">
            <BookOpen className="h-5 w-5 text-primary" />
            {t("payments.grandLivre")}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {t("payments.grandLivreSubtitle", { name: supplierName })}
          </p>

          {/* Summary bar */}
          {!isLoading && ledger && ledger.length > 0 && (
            <div className="flex gap-3 mt-3 flex-wrap">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs font-medium text-emerald-700">
                <TrendingUp className="h-3.5 w-3.5" />
                {t("payments.debit")}: {ledger.reduce((s, e) => s + e.debit, 0).toLocaleString("fr-TN", { minimumFractionDigits: 3 })} TND
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-orange-500/10 border border-orange-500/20 text-xs font-medium text-orange-700">
                <TrendingDown className="h-3.5 w-3.5" />
                {t("payments.credit")}: {ledger.reduce((s, e) => s + e.credit, 0).toLocaleString("fr-TN", { minimumFractionDigits: 3 })} TND
              </div>
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                finalBalance >= 0
                  ? "bg-primary/10 border-primary/20 text-primary"
                  : "bg-destructive/10 border-destructive/20 text-destructive"
              }`}>
                {t("payments.balance")}: {finalBalance.toLocaleString("fr-TN", { minimumFractionDigits: 3 })} TND
              </div>
            </div>
          )}
        </DialogHeader>

        <div className="overflow-auto flex-1 mt-2">
          {isLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : !ledger || ledger.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
              <BookOpen className="h-12 w-12 text-muted-foreground/30" />
              <p className="text-muted-foreground font-medium">{t("payments.noLedger")}</p>
            </div>
          ) : (
            <div className="rounded-xl border border-border/50 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-accent/30 hover:bg-accent/40">
                    <TableHead className="font-semibold w-[90px]">{t("invoices.date")}</TableHead>
                    <TableHead className="font-semibold w-[60px]">{t("payments.type")}</TableHead>
                    <TableHead className="font-semibold">{t("suppliers.name")}</TableHead>
                    <TableHead className="font-semibold text-right w-[120px]">{t("payments.debit")}</TableHead>
                    <TableHead className="font-semibold text-right w-[120px]">{t("payments.credit")}</TableHead>
                    <TableHead className="font-semibold text-right w-[140px]">{t("payments.balance")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ledger.map((entry: LedgerEntry, idx: number) => (
                    <TableRow
                      key={`${entry._id}-${idx}`}
                      className={`hover:bg-accent/20 transition-colors ${
                        entry.entryType === "payment" ? "bg-emerald-50/30 dark:bg-emerald-950/10" : ""
                      }`}
                    >
                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {entry.date ? format(new Date(entry.date), "dd/MM/yy") : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-[10px] font-bold px-1.5 py-0 ${typeColor[entry.type] || ""}`}>
                          {entry.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm font-medium max-w-[220px] truncate">
                        {entry.label}
                      </TableCell>
                      <TableCell className="text-right">
                        {entry.debit > 0 ? (
                          <span className="font-bold text-emerald-600 text-sm">
                            {entry.debit.toLocaleString("fr-TN", { minimumFractionDigits: 3 })}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/40">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {entry.credit > 0 ? (
                          <span className="font-bold text-orange-600 text-sm">
                            {entry.credit.toLocaleString("fr-TN", { minimumFractionDigits: 3 })}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/40">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={`font-bold text-sm ${entry.balance >= 0 ? "text-primary" : "text-destructive"}`}>
                          {entry.balance.toLocaleString("fr-TN", { minimumFractionDigits: 3 })}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
