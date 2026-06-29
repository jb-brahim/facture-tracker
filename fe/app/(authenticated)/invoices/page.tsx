"use client"

import { useInvoices, useDeleteInvoice } from "@/hooks/use-invoices"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { format } from "date-fns"
import { FileText, Search, MoreVertical, Eye, Trash2, Edit, Loader2, ChevronLeft, ChevronRight } from "lucide-react"
import { Input } from "@/components/ui/input"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth-context"
import { useRouter } from "next/navigation"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { InvoiceDetailsSheet } from "@/components/invoice-details-sheet"
import { UpdateInvoiceDialog } from "@/components/update-invoice-dialog"
import { toast } from "react-hot-toast"
import { useTranslation } from "react-i18next"

export default function MyInvoicesPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [isUpdateOpen, setIsUpdateOpen] = useState(false)
  const { data: invoices, isLoading } = useInvoices()
  const deleteInvoice = useDeleteInvoice()
  const { t } = useTranslation()

  useEffect(() => {
    if (!loading && user?.role !== "accountant") {
      router.push("/invoices/all")
    }
  }, [user, loading, router])

  if (loading || user?.role !== "accountant") return null

  const filteredInvoices = invoices?.filter(
    (inv: any) =>
      inv.supplierReference?.toLowerCase().includes(search.toLowerCase()) ||
      inv.supplier?.name?.toLowerCase().includes(search.toLowerCase()),
  )

  const totalPages = Math.ceil((filteredInvoices?.length || 0) / itemsPerPage)
  const paginatedInvoices = filteredInvoices?.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  )

  useEffect(() => {
    setCurrentPage(1)
  }, [search])

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this invoice? This will also update the supplier balance.")) {
      try {
        await deleteInvoice.mutateAsync(id)
        toast.success("Invoice deleted successfully")
      } catch (error) {
        toast.error("Failed to delete invoice")
      }
    }
  }

  const handleViewDetails = (invoice: any) => {
    setSelectedInvoice(invoice)
    setIsDetailsOpen(true)
  }

  const handleUpdate = (invoice: any) => {
    setSelectedInvoice(invoice)
    setIsUpdateOpen(true)
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight text-balance">{t('invoices.myInvoices')}</h1>
          <p className="text-base text-muted-foreground text-pretty">Track and manage your submitted invoice records</p>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={t('invoices.searchPlaceholder')}
          className="pl-11 h-11 rounded-xl border-border/50 bg-background/50"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <Card className="border-border/50 bg-card/50 backdrop-blur-sm overflow-hidden">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex flex-col justify-center items-center py-24 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm font-medium text-muted-foreground animate-pulse">{t('common.loading')}</p>
            </div>
          ) : filteredInvoices?.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="p-5 bg-primary/10 rounded-3xl mb-5">
                <FileText className="h-10 w-10 text-primary" />
              </div>
              <p className="font-semibold text-lg">No invoices found</p>
              <p className="text-sm text-muted-foreground mt-1">Start by uploading your first invoice.</p>
            </div>
          ) : (
            <div className="flex flex-col">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-border/50">
                      <TableHead className="w-[100px] h-10 py-2">{t('invoices.date')}</TableHead>
                      <TableHead className="h-10 py-2">{t('invoices.supplier')}</TableHead>
                      <TableHead className="w-[120px] h-10 py-2 text-center">{t('invoices.reference')}</TableHead>
                      <TableHead className="w-[110px] h-10 py-2 text-right">{t('invoices.amount')}</TableHead>
                      <TableHead className="w-[90px] h-10 py-2 text-right">{t('invoices.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedInvoices?.map((invoice: any) => (
                      <TableRow key={invoice.id || invoice._id} className="group border-border/40 hover:bg-accent/30 transition-colors">
                        <TableCell className="py-2 text-[13px] font-medium">
                          {invoice.invoiceDate ? format(new Date(invoice.invoiceDate), "MM/dd/yyyy") : "N/A"}
                        </TableCell>
                        <TableCell className="py-2">
                          <div className="flex flex-col gap-0">
                            <span className="font-bold text-[13px] leading-tight truncate max-w-[150px]">{invoice.supplier?.name || "Unknown"}</span>
                            <span className="text-[9px] text-muted-foreground font-mono opacity-70">{invoice.matriculeFiscale}</span>
                          </div>
                        </TableCell>
                        <TableCell className="py-2 text-center">
                          <Badge variant="outline" className="font-mono text-[9px] rounded-sm px-1.5 py-0 bg-accent/20 border-accent/30">
                            {invoice.supplierReference}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-2 text-right font-bold text-primary text-[13px]">
                          {Number(invoice.amount).toLocaleString()} <span className="text-[10px] text-muted-foreground">TND</span>
                        </TableCell>
                        <TableCell className="py-2 text-right">
                          <div className="flex justify-end items-center gap-0.5">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 rounded-md"
                              onClick={() => handleViewDetails(invoice)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-7 w-7 rounded-md">
                                  <MoreVertical className="h-3.5 w-3.5" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-40 rounded-xl">
                                <DropdownMenuItem className="cursor-pointer gap-2" onClick={() => handleViewDetails(invoice)}>
                                  <Eye className="h-4 w-4" /> Details
                                </DropdownMenuItem>
                                <DropdownMenuItem className="cursor-pointer gap-2" onClick={() => handleUpdate(invoice)}>
                                  <Edit className="h-4 w-4" /> Update
                                </DropdownMenuItem>
                                <DropdownMenuItem className="cursor-pointer gap-2 text-red-600 focus:text-red-600 focus:bg-red-50" onClick={() => handleDelete(invoice.id || invoice._id)}>
                                  <Trash2 className="h-4 w-4" /> Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 p-4 border-t border-border/50">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-sm font-medium">
                    Page {currentPage} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <InvoiceDetailsSheet
        invoice={selectedInvoice}
        open={isDetailsOpen}
        onOpenChange={setIsDetailsOpen}
      />

      <UpdateInvoiceDialog
        invoice={selectedInvoice}
        open={isUpdateOpen}
        onOpenChange={setIsUpdateOpen}
      />
    </div >
  )
}
