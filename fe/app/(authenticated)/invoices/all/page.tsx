"use client"

import { useAllInvoices } from "@/hooks/use-admin"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent } from "@/components/ui/card"
import { format } from "date-fns"
import { SecureImage } from "@/components/secure-image"
import { Button } from "@/components/ui/button"
import { Download, ExternalLink, Loader2, Search, FileDown, FileSpreadsheet, Eye, Landmark, Receipt, Wallet } from "lucide-react"
import { useState, useMemo } from "react"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { InvoiceDetailsSheet } from "@/components/invoice-details-sheet"
import api from "@/lib/api"
import * as XLSX from "xlsx"
import { toast } from "react-hot-toast"
import { useTranslation } from "react-i18next"

export default function MasterInvoicesPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const { t } = useTranslation()

  const { data, isLoading } = useAllInvoices({ page, limit: 10, search })

  const handleDownload = async (invoice: any) => {
    if (!invoice.imageId) {
      toast.error("No image available for this invoice")
      return
    }
    try {
      const response = await api.get(`/invoices/image/${invoice.imageId}`, {
        responseType: "blob",
      })
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement("a")
      link.href = url
      link.setAttribute("download", `invoice-${invoice.supplierReference || invoice._id}.jpg`)
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (error) {
      console.error("Download failed", error)
      toast.error("Failed to download image")
    }
  }

  const handleViewDetails = (invoice: any) => {
    setSelectedInvoice(invoice)
    setIsDetailsOpen(true)
  }


  const exportExcel = async () => {
    setIsExporting(true)
    try {
      // Fetch ALL invoices — not just the current page
      const { data } = await api.get("/invoices", {
        params: { limit: 10000, search: search || undefined },
      })
      const allInvoices = data.data || []

      if (!allInvoices.length) {
        toast.error("No invoices to export")
        return
      }

      const wsData = allInvoices.map((inv: any) => ({
        Date: inv.invoiceDate ? format(new Date(inv.invoiceDate), "dd/MM/yyyy") : "N/A",
        Fournisseur: inv.supplier?.name || "Unknown",
        "Matricule Fiscale": inv.supplier?.matriculeFiscale || "N/A",
        Référence: inv.supplierReference,
        "Montant HT": inv.preTaxAmount || 0,
        "Taux TVA (%)": inv.vatRate || 0,
        "Montant TVA": inv.vatAmount || 0,
        "Total TTC": inv.amount,
        "Taux RS (%)": inv.rsRate || 0,
        "Montant RS": inv.rsAmount || 0,
        "Net à Payer": inv.netPayable || 0,
        Statut: inv.status || "N/A",
        "Date Paiement": inv.paymentDate ? format(new Date(inv.paymentDate), "dd/MM/yyyy") : "N/A",
        "Type Opération": inv.operationType || "N/A",
      }))

      const ws = XLSX.utils.json_to_sheet(wsData)
      // Auto-fit columns
      const colWidths = Object.keys(wsData[0] || {}).map((k) => ({ wch: Math.max(k.length, 12) }))
      ws["!cols"] = colWidths

      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, "Toutes les Factures")
      XLSX.writeFile(wb, `factures-${format(new Date(), "yyyy-MM-dd")}.xlsx`)
      toast.success(`${allInvoices.length} factures exportées`)
    } catch (err) {
      toast.error("Échec de l'export")
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold">{t('invoices.allInvoices')}</h1>
          <p className="text-muted-foreground">View and manage all uploaded invoices across the organization</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={exportExcel}
            disabled={isExporting}
            className="gap-2"
          >
            {isExporting
              ? <Loader2 className="h-4 w-4 animate-spin" />
              : <FileSpreadsheet className="h-4 w-4" />
            }
            {isExporting ? "Exportation..." : "Export Excel"}
          </Button>
        </div>
      </div>

      {/* Summary KPI Row including Total Retenue à la Source */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-4 pb-3.5 px-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-primary/10 shrink-0">
                <Receipt className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground font-medium">Total Factures (TTC)</p>
                <p className="text-xl font-bold text-foreground truncate tabular-nums">
                  {(data?.summary?.totalAmount || 0).toLocaleString("fr-TN", { minimumFractionDigits: 3 })}{" "}
                  <span className="text-xs font-normal text-muted-foreground">TND</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-indigo-500/30 bg-indigo-500/[0.02] shadow-sm">
          <CardContent className="pt-4 pb-3.5 px-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-500/10 shrink-0">
                <Landmark className="h-5 w-5 text-indigo-600" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground font-medium">Total Retenue à la Source (À payer)</p>
                <p className="text-xl font-bold text-indigo-600 truncate tabular-nums">
                  {(data?.summary?.totalRsAmount || 0).toLocaleString("fr-TN", { minimumFractionDigits: 3 })}{" "}
                  <span className="text-xs font-normal text-muted-foreground">TND</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50 shadow-sm">
          <CardContent className="pt-4 pb-3.5 px-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 shrink-0">
                <Wallet className="h-5 w-5 text-emerald-600" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground font-medium">Total Net à Payer</p>
                <p className="text-xl font-bold text-emerald-600 truncate tabular-nums">
                  {(data?.summary?.totalNetPayable || 0).toLocaleString("fr-TN", { minimumFractionDigits: 3 })}{" "}
                  <span className="text-xs font-normal text-muted-foreground">TND</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={t('invoices.searchPlaceholder')}
          className="pl-11 h-11 rounded-xl border-border/50 bg-background/50"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
        />
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="h-10 py-2">
                  <TableHead className="w-[60px] h-10 py-2">Preview</TableHead>
                  <TableHead className="w-[90px] h-10 py-2">{t('invoices.date')}</TableHead>
                  <TableHead className="h-10 py-2">{t('invoices.supplier')}</TableHead>
                  <TableHead className="w-[110px] h-10 py-2">{t('invoices.reference')}</TableHead>
                  <TableHead className="w-[100px] h-10 py-2 text-right">{t('invoices.amount')}</TableHead>
                  <TableHead className="w-[80px] h-10 py-2 text-right">{t('invoices.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.invoices?.map((invoice: any) => (
                  <TableRow key={invoice.id || invoice._id} className="h-12">
                    <TableCell className="py-1">
                      <SecureImage imageId={invoice.imageId} className="h-8 w-8 object-cover rounded shadow-sm" />
                    </TableCell>
                    <TableCell className="py-1 text-[13px]">
                      {invoice.invoiceDate ? format(new Date(invoice.invoiceDate), "MM/dd/yyyy") : "N/A"}
                    </TableCell>
                    <TableCell className="py-1">
                      <div className="flex flex-col">
                        <span className="font-bold text-[13px] leading-tight truncate max-w-[150px]">{invoice.supplier?.name || "Unknown"}</span>
                        <span className="text-[9px] text-muted-foreground font-mono opacity-70 truncate">{invoice.supplier?.matriculeFiscale}</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-1 font-mono text-[10px]">
                      <Badge variant="outline" className="text-[9px] px-1 py-0 font-normal">{invoice.supplierReference}</Badge>
                    </TableCell>
                    <TableCell className="py-1 text-right font-bold text-[13px] text-primary">
                      {Number(invoice.amount).toLocaleString()} <span className="text-[10px] text-muted-foreground">TND</span>
                    </TableCell>
                    <TableCell className="py-1 text-right">
                      <div className="flex justify-end gap-0.5">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleDownload(invoice)}>
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleViewDetails(invoice)}>
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleViewDetails(invoice)}>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          Showing {data?.invoices?.length || 0} of {data?.total || 0} invoices
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
            Previous
          </Button>
          <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={!data?.hasMore}>
            Next
          </Button>
        </div>
      </div>

      <InvoiceDetailsSheet
        invoice={selectedInvoice}
        open={isDetailsOpen}
        onOpenChange={setIsDetailsOpen}
      />
    </div>
  )
}
