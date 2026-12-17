"use client"

import { useState, useMemo } from "react"
import { useParams, useSearchParams } from "next/navigation"
import { useSupplierLedger, type LedgerEntry } from "@/hooks/use-payments"
import { useTranslation } from "react-i18next"
import { format, parseISO, startOfDay, endOfDay, differenceInCalendarDays } from "date-fns"
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
  Clock,
  ChevronRight,
  Landmark,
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
  const [onlyOver5000, setOnlyOver5000] = useState(false)
  const [scheduledDialogOpen, setScheduledDialogOpen] = useState(false)
  const [rsDialogOpen, setRsDialogOpen] = useState(false)

  // Fetch only the ledger — supplier info already in URL params
  const { data: ledger, isLoading } = useSupplierLedger(supplierId)

  // ─── Split matured ledger entries from scheduled future traites ──────────
  const maturedLedger = useMemo(
    () => (ledger || []).filter((e: LedgerEntry) => !e.isScheduled),
    [ledger]
  )
  const scheduledTraites = useMemo(
    () => (ledger || []).filter((e: LedgerEntry) => e.isScheduled),
    [ledger]
  )
  const totalScheduledAmount = useMemo(
    () => scheduledTraites.reduce((s, e) => s + (e.scheduledAmount ?? e.remainingAmount ?? 0), 0),
    [scheduledTraites]
  )

  // Track invoices >= 5 000 TND TTC so matching RS rows follow the toggle cleanly
  const over5000InvoiceLookup = useMemo(() => {
    const ids = new Set<string>()
    const refs = new Set<string>()
    for (const e of maturedLedger) {
      if (e.entryType === "invoice" && e.credit >= 5000) {
        ids.add(String(e._id))
        if (e.reference) refs.add(String(e.reference))
      }
    }
    return { ids, refs }
  }, [maturedLedger])

  const matchesOver5000Rule = (entry: LedgerEntry) => {
    if (!onlyOver5000) return true
    if (entry.entryType === "payment") return true
    if (entry.entryType === "invoice") return entry.credit >= 5000
    if (entry.entryType === "rs") {
      if (typeof entry.invoiceAmount === "number") return entry.invoiceAmount >= 5000
      const baseId = String(entry._id).replace(/-rs$/, "")
      return over5000InvoiceLookup.ids.has(baseId) || over5000InvoiceLookup.refs.has(String(entry.reference))
    }
    return true
  }

  // ─── Apply filters (to matured ledger) ───────────────────────────────────
  const filtered = useMemo(() => {
    return maturedLedger.filter((entry: LedgerEntry) => {
      // ≥ 5 000 TND TTC toggle (hides cash-paid invoices < 5 000 & their RS; keeps all payments)
      if (!matchesOver5000Rule(entry)) return false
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
  }, [maturedLedger, onlyOver5000, over5000InvoiceLookup, search, typeFilter, dateFrom, dateTo])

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
  const totalPaymentsDebit = filteredWithBalance
    .filter((e) => e.entryType === "payment")
    .reduce((s, e) => s + e.debit, 0)
  const rsEntries = useMemo(
    () => filteredWithBalance.filter((e) => e.entryType === "rs"),
    [filteredWithBalance]
  )
  const totalRS = rsEntries.reduce((s, e) => s + e.debit, 0)
  const totalCredit = filteredWithBalance.reduce((s, e) => s + e.credit, 0)
  const finalBalance = filteredWithBalance.length > 0 ? filteredWithBalance[filteredWithBalance.length - 1].balance : 0

  const fmt = (n: number) => n.toLocaleString("fr-TN", { minimumFractionDigits: 3 })

  // ─── Export helpers (matured entries only — respects ≥ 5 000 TND toggle) ──
  const getExportRows = () => {
    let rows = (maturedLedger as LedgerEntry[]).filter(matchesOver5000Rule)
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

    // ─── Draw Corporate Header (First Page) ───────────────────────────
    // Company Details (Left Column)
    doc.setFont("helvetica", "bold")
    doc.setFontSize(13)
    doc.setTextColor(30, 41, 59) // Slate 800
    doc.text("SOCIETE SALHI DE BATIMENT SOSAB", 14, 15)

    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)
    doc.setTextColor(100) // Gray
    doc.text("000 RTE SBZ KM 1 NOZHA REGUEB 9170", 14, 20.5)
    doc.text("Matricule Fiscale: 1770795P", 14, 25)
    doc.text("Activité: TRAVAUX PUBLICS", 14, 29.5)

    // Report Metadata (Right Column - Right Aligned)
    doc.setFont("helvetica", "bold")
    doc.setFontSize(16)
    doc.setTextColor(15, 23, 42) // Slate 900
    doc.text("GRAND-LIVRE DES TIERS", 283, 15, { align: "right" })

    doc.setFont("helvetica", "bold")
    doc.setFontSize(10)
    doc.setTextColor(71, 85, 105) // Slate 600
    doc.text(`Fournisseur: ${supplierName}`, 283, 22, { align: "right" })

    doc.setFont("helvetica", "normal")
    doc.setFontSize(9)
    doc.setTextColor(100)
    let nextY = 27
    if (supplierMF) {
      doc.text(`Matricule Fiscale: ${supplierMF}`, 283, nextY, { align: "right" })
      nextY += 5
    }
    doc.text(`Période: ${fromStr} au ${toStr}${onlyOver5000 ? "  |  Factures >= 5 000 TND TTC" : ""}`, 283, nextY, { align: "right" })
    nextY += 5
    doc.text(`Edité le: ${format(new Date(), "dd/MM/yyyy HH:mm")}`, 283, nextY, { align: "right" })

    // Elegant separator line
    doc.setDrawColor(226, 232, 240) // Slate 200
    doc.setLineWidth(0.5)
    doc.line(14, 42, 283, 42)

    // ─── Table Data Preparation ───────────────────────────────────────────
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

    // ─── AutoTable Execution ───────────────────────────────────────────────
    autoTable(doc, {
      startY: 47,
      margin: { top: 20, right: 14, bottom: 20, left: 14 },
      head: [["Date", "Type", "Libellé écriture", "Débit (TND)", "Crédit (TND)", "Solde Progressif (TND)"]],
      body: tableData,
      theme: "striped",
      styles: { 
        fontSize: 8, 
        cellPadding: 2.5, 
        lineColor: [226, 232, 240], // Light grey border lines
        lineWidth: 0.1,
        textColor: [51, 65, 85] // Slate 700
      },
      headStyles: { 
        fillColor: [30, 41, 59], // Slate 800 (Dark slate)
        textColor: 255, 
        fontStyle: "bold",
        fontSize: 8.5
      },
      alternateRowStyles: { 
        fillColor: [248, 250, 252] // Slate 50 (Very soft alternate row background)
      },
      columnStyles: {
        0: { cellWidth: 25, halign: "left" },
        1: { cellWidth: 15, halign: "center" },
        2: { cellWidth: "auto" },
        3: { halign: "right", cellWidth: 38 },
        4: { halign: "right", cellWidth: 38 },
        5: { halign: "right", cellWidth: 45, fontStyle: "bold" },
      },
      foot: [[
        "", "", "TOTAL DU TIERS",
        fmtPDF(rows.reduce((s, e) => s + e.debit, 0)),
        fmtPDF(rows.reduce((s, e) => s + e.credit, 0)),
        fmtPDF(bal),
      ]],
      footStyles: { 
        fillColor: [241, 245, 249], // Slate 100 (Clean, ink-friendly grey totals background)
        textColor: [15, 23, 42], // Slate 900
        fontStyle: "bold",
        fontSize: 8.5
      },
      didDrawPage: (data) => {
        // Page Footer (Drawn on every page)
        const pageHeight = doc.internal.pageSize.height
        const pageWidth = doc.internal.pageSize.width

        doc.setFont("helvetica", "normal")
        doc.setFontSize(8)
        doc.setTextColor(148, 163, 184) // Slate 400

        // Thin separator line above footer
        doc.setDrawColor(241, 245, 249) // Slate 100
        doc.setLineWidth(0.3)
        doc.line(14, pageHeight - 15, pageWidth - 14, pageHeight - 15)

        // Footer Text
        doc.text("SOCIETE SALHI DE BATIMENT SOSAB — Grand-Livre des Tiers", 14, pageHeight - 10)
        doc.text(`Page ${data.pageNumber}`, pageWidth - 14, pageHeight - 10, { align: "right" })
      }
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
    VIR: "bg-purple-500/10 text-purple-700 border-purple-500/30",
    RS: "bg-indigo-500/10 text-indigo-700 border-indigo-500/30",
    FAC: "bg-orange-500/10 text-orange-700 border-orange-500/30",
  }

  const clearFilters = () => {
    setSearch(""); setTypeFilter("all"); setDateFrom(""); setDateTo(""); setOnlyOver5000(false)
  }
  const hasActiveFilter = search || typeFilter !== "all" || dateFrom || dateTo || onlyOver5000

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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-4 pb-3.5 px-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-500/10 shrink-0">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground font-medium truncate">{t("payments.debit")}</p>
                <p className="text-base font-bold text-emerald-600 truncate tabular-nums">
                  {fmt(totalPaymentsDebit)}{" "}
                  <span className="text-[10px] font-normal text-muted-foreground">TND</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card
          onClick={() => rsEntries.length > 0 && setRsDialogOpen(true)}
          className={`border-indigo-500/30 bg-indigo-500/[0.02] shadow-sm transition-all ${
            rsEntries.length > 0
              ? "cursor-pointer hover:border-indigo-500/60 hover:bg-indigo-500/[0.05] hover:shadow-md group"
              : ""
          }`}
          title={rsEntries.length > 0 ? "Click to view Retenue à la Source breakdown" : undefined}
        >
          <CardContent className="pt-4 pb-3.5 px-4">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 rounded-xl bg-indigo-500/10 shrink-0">
                  <Landmark className="h-4 w-4 text-indigo-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground font-medium truncate">
                    Retenue à la Source ({rsEntries.length})
                  </p>
                  <p className="text-base font-bold text-indigo-600 truncate tabular-nums">
                    {fmt(totalRS)}{" "}
                    <span className="text-[10px] font-normal text-muted-foreground">TND</span>
                  </p>
                </div>
              </div>
              {rsEntries.length > 0 && (
                <ChevronRight className="h-4 w-4 text-indigo-600/70 shrink-0 transition-transform group-hover:translate-x-0.5" />
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-4 pb-3.5 px-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-orange-500/10 shrink-0">
                <TrendingDown className="h-4 w-4 text-orange-600" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground font-medium truncate">{t("payments.credit")}</p>
                <p className="text-base font-bold text-orange-600 truncate tabular-nums">
                  {fmt(totalCredit)}{" "}
                  <span className="text-[10px] font-normal text-muted-foreground">TND</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className={`border-border/50 shadow-sm ${finalBalance < 0 ? "border-destructive/30" : ""}`}>
          <CardContent className="pt-4 pb-3.5 px-4">
            <div className="flex items-center gap-2.5">
              <div className={`p-2 rounded-xl shrink-0 ${finalBalance >= 0 ? "bg-primary/10" : "bg-destructive/10"}`}>
                <BookOpen className={`h-4 w-4 ${finalBalance >= 0 ? "text-primary" : "text-destructive"}`} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground font-medium truncate">{t("payments.balance")}</p>
                <p className={`text-base font-bold truncate tabular-nums ${finalBalance >= 0 ? "text-primary" : "text-destructive"}`}>
                  {fmt(finalBalance)}{" "}
                  <span className="text-[10px] font-normal text-muted-foreground">TND</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card
          onClick={() => scheduledTraites.length > 0 && setScheduledDialogOpen(true)}
          className={`border-amber-500/30 bg-amber-500/[0.02] shadow-sm transition-all ${
            scheduledTraites.length > 0
              ? "cursor-pointer hover:border-amber-500/60 hover:bg-amber-500/[0.05] hover:shadow-md group"
              : ""
          }`}
          title={scheduledTraites.length > 0 ? "Click to view scheduled traites" : undefined}
        >
          <CardContent className="pt-4 pb-3.5 px-4">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 rounded-xl bg-amber-500/10 shrink-0">
                  <Clock className="h-4 w-4 text-amber-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground font-medium truncate">
                    {t("payments.scheduledTraites")} ({scheduledTraites.length})
                  </p>
                  <p className="text-base font-bold text-amber-600 truncate tabular-nums">
                    {fmt(totalScheduledAmount)}{" "}
                    <span className="text-[10px] font-normal text-muted-foreground">TND</span>
                  </p>
                </div>
              </div>
              {scheduledTraites.length > 0 && (
                <ChevronRight className="h-4 w-4 text-amber-600/70 shrink-0 transition-transform group-hover:translate-x-0.5" />
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Retenue à la Source Breakdown Modal (opens on KPI card click) ── */}
      <Dialog open={rsDialogOpen} onOpenChange={setRsDialogOpen}>
        <DialogContent className="sm:max-w-[600px] p-0 gap-0 overflow-hidden rounded-2xl border-border/60 shadow-2xl">
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-border/50 bg-indigo-500/[0.04]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600">
                <Landmark className="h-5 w-5" />
              </div>
              <div className="text-left min-w-0">
                <DialogTitle className="text-base font-semibold tracking-tight">
                  Retenue à la Source ({rsEntries.length})
                </DialogTitle>
                <DialogDescription className="text-xs mt-0.5 truncate">
                  {supplierName} — Withheld on our side (payable to Recette des Finances)
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-indigo-500/[0.06] border border-indigo-500/20">
                <p className="text-[11px] font-medium text-muted-foreground">Total Retenue à la Source</p>
                <p className="text-base font-bold text-indigo-600 tabular-nums mt-0.5">
                  {fmt(totalRS)} <span className="text-xs font-normal text-muted-foreground">TND</span>
                </p>
              </div>
              <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                <p className="text-[11px] font-medium text-muted-foreground">Total Débit (Paiements + RS)</p>
                <p className="text-base font-bold text-foreground tabular-nums mt-0.5">
                  {fmt(totalDebit)} <span className="text-xs font-normal text-muted-foreground">TND</span>
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border/60 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="text-xs font-semibold">Date</TableHead>
                    <TableHead className="text-xs font-semibold">Facture</TableHead>
                    <TableHead className="text-xs font-semibold text-center">Taux</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Montant RS</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rsEntries.map((entry) => (
                    <TableRow key={entry._id} className="hover:bg-muted/20">
                      <TableCell className="py-2.5 text-xs font-mono text-muted-foreground">
                        {entry.date ? format(new Date(entry.date), "dd/MM/yyyy") : "—"}
                      </TableCell>
                      <TableCell className="py-2.5 text-xs font-semibold font-mono">
                        {entry.reference}
                      </TableCell>
                      <TableCell className="py-2.5 text-center">
                        <Badge
                          variant="outline"
                          className="text-[10px] font-bold bg-indigo-500/10 text-indigo-700 border-indigo-500/30"
                        >
                          {entry.rsRate ?? 1}%
                        </Badge>
                      </TableCell>
                      <TableCell className="py-2.5 text-right">
                        <span className="text-xs font-bold text-indigo-600 tabular-nums">
                          {fmt(entry.debit)}
                        </span>
                        <span className="text-[10px] text-muted-foreground ml-1">TND</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          <div className="flex items-center justify-between px-6 py-3.5 border-t border-border/50 bg-muted/15">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setTypeFilter("RS")
                setRsDialogOpen(false)
              }}
              className="text-xs text-indigo-600 hover:text-indigo-700 hover:bg-indigo-500/10 rounded-xl"
            >
              Filter ledger by RS
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRsDialogOpen(false)}
              className="h-9 px-4 rounded-xl text-xs font-medium"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Scheduled Traites Modal (opens on KPI card click) ── */}
      <Dialog open={scheduledDialogOpen} onOpenChange={setScheduledDialogOpen}>
        <DialogContent className="sm:max-w-[600px] p-0 gap-0 overflow-hidden rounded-2xl border-border/60 shadow-2xl">
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-border/50 bg-amber-500/[0.04]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600">
                <Clock className="h-5 w-5" />
              </div>
              <div className="text-left min-w-0">
                <DialogTitle className="text-base font-semibold tracking-tight">
                  {t("payments.scheduledTraites")} ({scheduledTraites.length})
                </DialogTitle>
                <DialogDescription className="text-xs mt-0.5 truncate">
                  {supplierName} — Excluded from Running Balance until due date
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
            {/* Summary strip */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-amber-500/[0.06] border border-amber-500/20">
                <p className="text-[11px] font-medium text-muted-foreground">Total Scheduled</p>
                <p className="text-base font-bold text-amber-600 tabular-nums mt-0.5">
                  {fmt(totalScheduledAmount)} <span className="text-xs font-normal text-muted-foreground">TND</span>
                </p>
              </div>
              <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                <p className="text-[11px] font-medium text-muted-foreground">Projected Balance (after due dates)</p>
                <p
                  className={`text-base font-bold tabular-nums mt-0.5 ${
                    finalBalance + totalScheduledAmount >= 0 ? "text-primary" : "text-destructive"
                  }`}
                >
                  {fmt(finalBalance + totalScheduledAmount)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">TND</span>
                </p>
              </div>
            </div>

            {/* Clean Table */}
            <div className="rounded-xl border border-border/60 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="text-xs font-semibold">Traite / Bank</TableHead>
                    <TableHead className="text-xs font-semibold">Issue Date</TableHead>
                    <TableHead className="text-xs font-semibold">Due Date</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {scheduledTraites.map((tr) => {
                    const daysLeft = tr.dueDate
                      ? differenceInCalendarDays(startOfDay(new Date(tr.dueDate)), startOfDay(new Date()))
                      : null
                    return (
                      <TableRow key={tr._id} className="hover:bg-muted/20">
                        <TableCell className="py-2.5">
                          <div className="flex items-center gap-2">
                            <Badge
                              variant="outline"
                              className="text-[10px] font-bold px-1.5 py-0 bg-amber-500/10 text-amber-700 border-amber-500/30 shrink-0"
                            >
                              TRT
                            </Badge>
                            <span className="text-xs font-semibold">{tr.label}</span>
                          </div>
                        </TableCell>
                        <TableCell className="py-2.5 text-xs font-mono text-muted-foreground">
                          {tr.issueDate ? format(new Date(tr.issueDate), "dd/MM/yyyy") : "—"}
                        </TableCell>
                        <TableCell className="py-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-mono font-semibold text-amber-700 dark:text-amber-400">
                              {tr.dueDate ? format(new Date(tr.dueDate), "dd/MM/yyyy") : "—"}
                            </span>
                            {daysLeft !== null && daysLeft > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-700 font-medium">
                                +{daysLeft}d
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="py-2.5 text-right">
                          <span className="text-xs font-bold text-amber-600 tabular-nums">
                            {fmt(tr.scheduledAmount ?? tr.remainingAmount ?? 0)}
                          </span>
                          <span className="text-[10px] text-muted-foreground ml-1">TND</span>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          </div>

          <div className="flex items-center justify-end px-6 py-3.5 border-t border-border/50 bg-muted/15">
            <Button
              type="button"
              variant="outline"
              onClick={() => setScheduledDialogOpen(false)}
              className="h-9 px-4 rounded-xl text-xs font-medium"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Filters ── */}
      <Card className="border-border/50 shadow-sm">
        <CardHeader className="pb-3 pt-4">
          <div className="flex flex-wrap gap-3 items-center">
            {/* Search */}
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher libellé, référence..."
                className="pl-11 h-10 rounded-xl border-border/50 bg-background/50"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Type filter tabs */}
            <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-accent/30 border border-border/50">
              {[
                { key: "all", label: "Tous" },
                { key: "CHQ", label: "Chèques" },
                { key: "TRT", label: "Traites" },
                { key: "VIR", label: "Virements" },
                { key: "RS", label: "RS" },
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

            {/* Toggle: Only Invoices >= 5 000 TND TTC (+ their RS + all payments) */}
            <button
              type="button"
              role="switch"
              aria-checked={onlyOver5000}
              onClick={() => setOnlyOver5000((prev) => !prev)}
              title="Masquer les factures < 5 000 TND TTC (payées en espèces) et leurs RS, tout en gardant les paiements"
              className={`inline-flex items-center gap-2.5 h-10 px-3.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer select-none ${
                onlyOver5000
                  ? "bg-primary/10 border-primary/40 text-primary shadow-sm"
                  : "bg-background/60 border-border/60 text-muted-foreground hover:text-foreground hover:border-border"
              }`}
            >
              <span
                className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                  onlyOver5000 ? "bg-primary" : "bg-muted-foreground/30"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-sm transition-transform ${
                    onlyOver5000 ? "translate-x-3.5" : "translate-x-0.5"
                  }`}
                />
              </span>
              <span>Factures ≥ 5 000 TND</span>
            </button>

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
                          : entry.entryType === "rs"
                          ? "bg-indigo-50/40 dark:bg-indigo-950/15"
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
                      <TableCell className={`text-sm ${entry.entryType === "rs" ? "text-indigo-900 dark:text-indigo-200 font-medium" : "font-medium"}`}>
                        {entry.label}
                      </TableCell>
                      <TableCell className="text-right">
                        {entry.debit > 0 ? (
                          <span
                            className={`font-bold text-sm tabular-nums ${
                              entry.entryType === "rs" ? "text-indigo-600" : "text-emerald-600"
                            }`}
                          >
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
                      {totalRS > 0 && (
                        <span className="block text-[11px] font-normal text-muted-foreground mt-0.5">
                          Paiements: <span className="font-semibold text-emerald-700">{fmt(totalPaymentsDebit)} TND</span>
                          {" · "}
                          Retenue à la Source (à payer): <span className="font-semibold text-indigo-600">{fmt(totalRS)} TND</span>
                        </span>
                      )}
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
          {hasActiveFilter && ` (filtré sur ${maturedLedger.length} au total)`}
        </p>
      )}
    </div>
  )
}
