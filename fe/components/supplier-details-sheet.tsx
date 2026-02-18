"use client"

import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { format } from "date-fns"
import { Separator } from "@/components/ui/separator"
import { Building2, Receipt, TrendingUp, History, Eye, FileText } from "lucide-react"
import { useInvoices } from "@/hooks/use-invoices"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { useState } from "react"
import { InvoiceDetailsSheet } from "@/components/invoice-details-sheet"
import { useTranslation } from "react-i18next"

interface SupplierDetailsSheetProps {
    supplier: any
    open: boolean
    onOpenChange: (open: boolean) => void
}

export function SupplierDetailsSheet({ supplier, open, onOpenChange }: SupplierDetailsSheetProps) {
    const { t } = useTranslation()
    const { data: invoices, isLoading } = useInvoices({ supplier: supplier?._id })
    const [selectedInvoice, setSelectedInvoice] = useState<any>(null)
    const [isInvoiceDetailsOpen, setIsInvoiceDetailsOpen] = useState(false)

    if (!supplier) return null

    const handleViewInvoice = (invoice: any) => {
        setSelectedInvoice(invoice)
        setIsInvoiceDetailsOpen(true)
    }

    return (
        <>
            <Sheet open={open} onOpenChange={onOpenChange}>
                <SheetContent className="sm:max-w-2xl overflow-y-auto">
                    <SheetHeader className="pb-6">
                        <SheetTitle className="flex items-center gap-2 text-2xl font-bold">
                            <Building2 className="h-6 w-6 text-primary" />
                            {t('suppliers.details')}
                        </SheetTitle>
                        <SheetDescription>
                            {supplier.name} - {supplier.matriculeFiscale || "No Fiscal ID"}
                        </SheetDescription>
                    </SheetHeader>

                    <div className="space-y-8">
                        {/* Stats Overview */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="p-4 rounded-2xl bg-primary/5 border border-primary/10 space-y-1">
                                <div className="flex items-center gap-2 text-xs text-muted-foreground font-semibold uppercase">
                                    <TrendingUp className="h-3 w-3" />
                                    {t('suppliers.totalSpent')}
                                </div>
                                <p className="text-2xl font-bold text-primary">
                                    TND {Number(supplier.totalAmount || 0).toLocaleString()}
                                </p>
                            </div>
                            <div className="p-4 rounded-2xl bg-accent/50 border border-border/50 space-y-1">
                                <div className="flex items-center gap-2 text-xs text-muted-foreground font-semibold uppercase">
                                    <Receipt className="h-3 w-3" />
                                    {t('suppliers.totalInvoices')}
                                </div>
                                <p className="text-2xl font-bold">
                                    {supplier.invoiceCount || 0}
                                </p>
                            </div>
                        </div>

                        <Separator />

                        {/* Invoice History */}
                        <div className="space-y-4">
                            <h3 className="text-lg font-bold flex items-center gap-2">
                                <History className="h-5 w-5 text-primary" />
                                {t('suppliers.history', 'Invoice History')}
                            </h3>

                            <div className="rounded-xl border border-border/50 overflow-hidden">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-accent/30 hover:bg-accent/40">
                                            <TableHead className="font-semibold text-xs py-2">{t('invoices.date')}</TableHead>
                                            <TableHead className="font-semibold text-xs py-2">{t('invoices.reference')}</TableHead>
                                            <TableHead className="text-right font-semibold text-xs py-2">{t('invoices.amount')}</TableHead>
                                            <TableHead className="text-right font-semibold text-xs py-2 w-10"></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {isLoading ? (
                                            <TableRow>
                                                <TableCell colSpan={4} className="h-24 text-center">
                                                    <div className="flex justify-center items-center gap-2 text-muted-foreground">
                                                        <div className="h-4 w-4 rounded-full border-2 border-primary/20 border-t-primary animate-spin"></div>
                                                        {t('common.loading')}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ) : invoices?.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                                    No invoices found for this supplier
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            invoices?.map((invoice: any) => (
                                                <TableRow key={invoice._id} className="hover:bg-accent/20 transition-colors">
                                                    <TableCell className="text-xs font-medium py-2">
                                                        {invoice.invoiceDate ? format(new Date(invoice.invoiceDate), "MM/dd/yyyy") : "N/A"}
                                                    </TableCell>
                                                    <TableCell className="py-2">
                                                        <Badge variant="outline" className="font-mono text-[9px] rounded-sm px-1.5 py-0 bg-accent/20">
                                                            {invoice.supplierReference}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right font-bold text-primary text-xs py-2">
                                                        {Number(invoice.amount).toLocaleString()}
                                                    </TableCell>
                                                    <TableCell className="text-right py-2">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-7 w-7 rounded-md"
                                                            onClick={() => handleViewInvoice(invoice)}
                                                        >
                                                            <Eye className="h-3.5 w-3.5" />
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </div>
                    </div>
                </SheetContent>
            </Sheet>

            <InvoiceDetailsSheet
                invoice={selectedInvoice}
                open={isInvoiceDetailsOpen}
                onOpenChange={setIsInvoiceDetailsOpen}
            />
        </>
    )
}
