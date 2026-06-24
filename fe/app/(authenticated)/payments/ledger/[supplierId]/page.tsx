"use client"

import { useState, useMemo } from "react"
import { useParams, useSearchParams } from "next/navigation"
import { useSupplierLedger, type LedgerEntry } from "@/hooks/use-payments"
import { useTranslation } from "react-i18next"
import { format, parseISO, startOfDay, endOfDay } from "date-fns"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import {
  BookOpen,
  Search,
  Download,
  FileSpreadsheet,
  TrendingUp,
  TrendingDown,
  ArrowLeft,
  X,
} from "lucide-react"
import { toast } from "react-hot-toast"
import * as XLSX from "xlsx"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"

export default function GrandLivrePage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const supplierId = params.supplierId as string
  const { t } = useTranslation()

  // Supplier info comes from URL search params — no extra API call needed
  const supplierName = searchParams.get("name") || "Fournisseur"
  const supplierMF = searchParams.get("mf") || ""

  const [search, setSearch] = useState("")
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [exportDateFrom, setExportDateFrom] = useState("")
  const [exportDateTo, setExportDateTo] = useState("")

  // Fetch only the ledger — supplier info already in URL params
  const { data: ledger, isLoading } = useSupplierLedger(supplierId)

  // ─── Apply filters ───────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    if (!ledger) return []
    return ledger.filter((entry: LedgerEntry) => {
      // Text search
      if (search) {
        const q = search.toLowerCase()
        if (
          !entry.label.toLowerCase().includes(q) &&
          !entry.reference.toLowerCase().includes(q) &&
          !entry.type.toLowerCase().includes(q)
        )
          return false
      }
      // Type filter
      if (typeFilter !== "all" && entry.type !== typeFilter) return false
      // Date range filter
      if (dateFrom || dateTo) {
        const entryDate = new Date(entry.date)
        if (dateFrom && entryDate < startOfDay(parseISO(dateFrom))) return false
        if (dateTo && entryDate > endOfDay(parseISO(dateTo))) return false
      }
      return true
    })
  }, [ledger, search, typeFilter, dateFrom, dateTo])

  // Recompute running balance for filtered rows
  const filteredWithBalance = useMemo(() => {
    let balance = 0
    return filtered.map((entry) => {
      balance += entry.debit - entry.credit
      return { ...entry, balance }
    })
  }, [filtered])

  // ─── Totals ──────────────────────────────────────────────────────────────
  const totalDebit = filteredWithBalance.reduce((s, e) => s + e.debit, 0)
  const totalCredit = filteredWithBalance.reduce((s, e) => s + e.credit, 0)
  const finalBalance = filteredWithBalance.length > 0 ? filteredWithBalance[filteredWithBalance.length - 1].balance : 0

  const fmt = (n: number) => n.toLocaleString("fr-TN", { minimumFractionDigits: 3 })

  // ─── Export helpers ───────────────────────────────────────────────────────
  const getExportRows = () => {
    if (!ledger) return []
    let rows = ledger as LedgerEntry[]
    if (exportDateFrom || exportDateTo) {
      rows = rows.filter((e) => {
        const d = new Date(e.date)
        if (exportDateFrom && d < startOfDay(parseISO(exportDateFrom))) return false
        if (exportDateTo && d > endOfDay(parseISO(exportDateTo))) return false
        return true
      })
    }
    return rows
  }

  const exportPDF = () => {
    const rows = getExportRows()
    if (!rows.length) { toast.error("No data to export"); return }

    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" })

    // Format dates nicely for the header
    const formatDateStr = (dateStr: string) => {
      if (!dateStr) return null
      try {
        return format(parseISO(dateStr), "dd/MM/yyyy")
      } catch (err) {
        return dateStr
      }
    }
    const fromStr = formatDateStr(exportDateFrom) || "début"
    const toStr = formatDateStr(exportDateTo) || "aujourd'hui"

    // PDF-safe number formatter to prevent non-breaking spaces (\u202F or \u00A0) from corrupting PDF fonts
    const fmtPDF = (n: number) => {
      return fmt(n).replace(/[\u202F\u00A0]/g, " ")
    }

    // Header
    doc.setFontSize(16)
    doc.setFont("helvetica", "bold")
    doc.text("Grand-Livre des Tiers", 14, 18)
    doc.setFontSize(10)
    doc.setFont("helvetica", "normal")
    doc.text(`Fournisseur: ${supplierName}`, 14, 26)
    if (supplierMF) doc.text(`MF: ${supplierMF}`, 14, 32)
    doc.text(
      `Période: ${fromStr} au ${toStr}`,
      14,
      38
    )
    doc.text(`Exporté le: ${format(new Date(), "dd/MM/yyyy HH:mm")}`, 14, 44)

    // Running balance for export rows
    let bal = 0
    const tableData = rows.map((e) => {
      bal += e.debit - e.credit
      return [
        e.date ? format(new Date(e.date), "dd/MM/yyyy") : "—",
        e.type,
        e.label,
        e.debit > 0 ? fmtPDF(e.debit) : "—",
        e.credit > 0 ? fmtPDF(e.credit) : "—",
        fmtPDF(bal),
      ]
    })

    autoTable(doc, {
      startY: 50,
      head: [["Date", "Type", "Libellé", "Débit (TND)", "Crédit (TND)", "Solde Progressif (TND)"]],
      body: tableData,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 15, halign: "center" },
        2: { cellWidth: "auto" },
        3: { halign: "right", cellWidth: 38 },
        4: { halign: "right", cellWidth: 38 },
        5: { halign: "right", cellWidth: 45, fontStyle: "bold" },
      },
      foot: [[
        "", "", "TOTAL",
        fmtPDF(rows.reduce((s, e) => s + e.debit, 0)),
        fmtPDF(rows.reduce((s, e) => s + e.credit, 0)),
        fmtPDF(bal),
      ]],
      footStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: "bold" },
    })

    doc.save(`grand-livre-${supplierName.replace(/\s+/g, "-")}-${format(new Date(), "yyyy-MM-dd")}.pdf`)
    toast.success("PDF exported successfully")
  }

  const exportExcel = () => {
    const rows = getExportRows()
    if (!rows.length) { toast.error("No data to export"); return }

    let bal = 0
    const wsData = rows.map((e) => {
      bal += e.debit - e.credit
      return {
        Date: e.date ? format(new Date(e.date), "dd/MM/yyyy") : "",
        Type: e.type,
        "Libellé écriture": e.label,
        "Mouvement Débit": e.debit || "",
        "Mouvement Crédit": e.credit || "",
        "Solde Progressif": bal,
      }
    })

    const ws = XLSX.utils.json_to_sheet(wsData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Grand-Livre")
    XLSX.writeFile(wb, `grand-livre-${supplierName}-${format(new Date(), "yyyy-MM-dd")}.xlsx`)
    toast.success("Excel exported successfully")
  }

  // ─── Badge colour by type ──────────────────────────────────────────────
  const typeColor: Record<string, string> = {
    CHQ: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30",
    TRT: "bg-blue-500/10 text-blue-700 border-blue-500/30",
    FAC: "bg-orange-500/10 text-orange-700 border-orange-500/30",
  }

  const clearFilters = () => {
    setSearch(""); setTypeFilter("all"); setDateFrom(""); setDateTo("")
  }
  const hasActiveFilter = search || typeFilter !== "all" || dateFrom || dateTo

  return (
    <div className="space-y-6">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10">
              <BookOpen className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">
                {t("payments.grandLivre")}
              </h1>
              <p className="text-sm text-muted-foreground">
                {supplierName}
                {supplierMF && (
                  <span className="ml-2 font-mono text-xs bg-accent/50 px-2 py-0.5 rounded-lg">
                    MF: {supplierMF}
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Export controls */}
        <div className="flex flex-col sm:flex-row gap-2 items-end">
          <div className="flex gap-2 items-end">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Du</Label>
              <Input
                type="date"
                value={exportDateFrom}
                onChange={(e) => setExportDateFrom(e.target.value)}
                className="h-9 rounded-xl text-xs border-border/50 w-36"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Au</Label>
              <Input
                type="date"
                value={exportDateTo}
                onChange={(e) => setExportDateTo(e.target.value)}
                className="h-9 rounded-xl text-xs border-border/50 w-36"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={exportExcel}
              className="rounded-xl gap-2 h-9"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Excel
            </Button>
            <Button
              size="sm"
              onClick={exportPDF}
              className="rounded-xl gap-2 h-9 shadow-lg shadow-primary/20"
            >
              <Download className="h-4 w-4" />
              PDF
            </Button>
          </div>
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500/10">
                <TrendingUp className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">{t("payments.debit")}</p>
                <p className="text-xl font-bold text-emerald-600">
                  {fmt(totalDebit)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">TND</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-orange-500/10">
                <TrendingDown className="h-5 w-5 text-orange-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">{t("payments.credit")}</p>
                <p className="text-xl font-bold text-orange-600">
                  {fmt(totalCredit)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">TND</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className={`border-border/50 shadow-sm ${finalBalance < 0 ? "border-destructive/30" : ""}`}>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl ${finalBalance >= 0 ? "bg-primary/10" : "bg-destructive/10"}`}>
                <BookOpen className={`h-5 w-5 ${finalBalance >= 0 ? "text-primary" : "text-destructive"}`} />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">{t("payments.balance")}</p>
                <p className={`text-xl font-bold ${finalBalance >= 0 ? "text-primary" : "text-destructive"}`}>
                  {fmt(finalBalance)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">TND</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Filters ── */}
      <Card className="border-border/50 shadow-sm">
        <CardHeader className="pb-3 pt-4">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            {/* Search */}
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher libellé, référence..."
                className="pl-11 h-10 rounded-xl border-border/50 bg-background/50"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Type filter tabs */}
            <div className="flex gap-1 p-1 rounded-xl bg-accent/30 border border-border/50">
              {[
                { key: "all", label: "Tous" },
                { key: "CHQ", label: "Chèques" },
                { key: "TRT", label: "Traites" },
                { key: "FAC", label: "Factures" },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setTypeFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    typeFilter === key
                      ? "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Date range */}
            <div className="flex gap-2 items-center">
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-10 rounded-xl text-xs border-border/50 w-36"
                title="Date de début"
              />
              <span className="text-muted-foreground text-xs">→</span>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-10 rounded-xl text-xs border-border/50 w-36"
                title="Date de fin"
              />
              {hasActiveFilter && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 rounded-xl text-muted-foreground hover:text-destructive"
                  onClick={clearFilters}
                  title="Clear filters"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* ── Table ── */}
      <Card className="border-border/50 shadow-lg">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex flex-col justify-center items-center py-20 gap-3">
              <div className="h-12 w-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
              <p className="text-sm font-medium text-muted-foreground animate-pulse">
                {t("common.loading")}
              </p>
            </div>
          ) : filteredWithBalance.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <div className="p-5 rounded-2xl bg-primary/5">
                <BookOpen className="h-12 w-12 text-primary/30" />
              </div>
              <p className="font-semibold">{t("payments.noLedger")}</p>
              {hasActiveFilter && (
                <p className="text-sm text-muted-foreground">
                  Aucun résultat pour les filtres sélectionnés.{" "}
                  <button onClick={clearFilters} className="text-primary hover:underline">
                    Réinitialiser
                  </button>
                </p>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-accent/30 hover:bg-accent/40">
                    <TableHead className="font-semibold w-[100px] pl-4">Date</TableHead>
                    <TableHead className="font-semibold w-[70px]">Type</TableHead>
                    <TableHead className="font-semibold">Libellé écriture</TableHead>
                    <TableHead className="font-semibold text-right w-[160px]">
                      Mouvement Débit
                    </TableHead>
                    <TableHead className="font-semibold text-right w-[160px]">
                      Mouvement Crédit
                    </TableHead>
                    <TableHead className="font-semibold text-right w-[180px] pr-4">
                      Solde Progressif
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredWithBalance.map((entry, idx) => (
                    <TableRow
                      key={`${entry._id}-${idx}`}
                      className={`hover:bg-accent/20 transition-colors ${
                        entry.entryType === "payment"
                          ? "bg-emerald-50/30 dark:bg-emerald-950/10"
                          : ""
                      }`}
                    >
                      <TableCell className="pl-4 text-sm text-muted-foreground font-mono">
                        {entry.date ? format(new Date(entry.date), "dd/MM/yyyy") : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-bold px-2 py-0.5 ${typeColor[entry.type] || ""}`}
                        >
                          {entry.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium text-sm">{entry.label}</TableCell>
                      <TableCell className="text-right">
                        {entry.debit > 0 ? (
                          <span className="font-bold text-emerald-600 text-sm tabular-nums">
                            {fmt(entry.debit)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/30 text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {entry.credit > 0 ? (
                          <span className="font-bold text-orange-600 text-sm tabular-nums">
                            {fmt(entry.credit)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/30 text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right pr-4">
                        <span
                          className={`font-bold text-sm tabular-nums ${
                            entry.balance >= 0 ? "text-primary" : "text-destructive"
                          }`}
                        >
                          {fmt(entry.balance)}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                {/* Totals footer */}
                <tfoot>
                  <tr className="border-t-2 border-border bg-accent/50 font-bold">
                    <td className="pl-4 py-3 text-sm" colSpan={3}>
                      Total du tiers — {supplierName}
                    </td>
                    <td className="text-right py-3 text-emerald-700 text-sm tabular-nums">
                      {fmt(totalDebit)}
                    </td>
                    <td className="text-right py-3 text-orange-700 text-sm tabular-nums">
                      {fmt(totalCredit)}
                    </td>
                    <td className="text-right pr-4 py-3">
                      <span className={finalBalance >= 0 ? "text-primary" : "text-destructive"}>
                        {fmt(finalBalance)}
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Row count */}
      {!isLoading && (
        <p className="text-xs text-muted-foreground pl-1">
          {filteredWithBalance.length} ligne(s) affichée(s)
          {hasActiveFilter && ` (filtré sur ${ledger?.length ?? 0} au total)`}
        </p>
      )}
    </div>
  )
}
