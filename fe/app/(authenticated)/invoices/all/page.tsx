"use client"

import { useAllInvoices } from "@/hooks/use-admin"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent } from "@/components/ui/card"
import { format } from "date-fns"
import { SecureImage } from "@/components/secure-image"
import { Button } from "@/components/ui/button"
import { Download, ExternalLink, Loader2, Search, FileDown, FileSpreadsheet, Eye } from "lucide-react"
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


  const exportExcel = () => {
    if (!data?.invoices?.length) return
    const wsData = data.invoices.map((inv: any) => ({
      Date: format(new Date(inv.invoiceDate), "MM/dd/yyyy"),
      Supplier: inv.supplier?.name || "Unknown",
      FiscalID: inv.supplier?.matriculeFiscale || "N/A",
      Reference: inv.supplierReference,
      "Total TTC": inv.amount,
      HT: inv.preTaxAmount || 0,
      TVA_Rate: inv.vatRate || 0,
      TVA_Amount: inv.vatAmount || 0,
      RS_Rate: inv.rsRate || 0,
      RS_Amount: inv.rsAmount || 0,
      "Net Payable": inv.netPayable || 0,
      Payment_Date: inv.paymentDate ? format(new Date(inv.paymentDate), "MM/dd/yyyy") : "N/A",
      Operation_Type: inv.operationType || "N/A",
    }))

    const ws = XLSX.utils.json_to_sheet(wsData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Invoices")
    XLSX.writeFile(wb, `invoices-all-${format(new Date(), "yyyy-MM-dd")}.xlsx`)
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold">{t('invoices.allInvoices')}</h1>
          <p className="text-muted-foreground">View and manage all uploaded invoices across the organization</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportExcel} className="gap-2">
            <FileSpreadsheet className="h-4 w-4" /> Export Excel
          </Button>
        </div>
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
