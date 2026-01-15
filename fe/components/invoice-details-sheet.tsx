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
import { SecureImage } from "@/components/secure-image"
import { Separator } from "@/components/ui/separator"
import { FileText, Calendar, Building2, CreditCard, Receipt, Download, Loader2 } from "lucide-react"
import { useState } from "react"
import api from "@/lib/api"
import { Button } from "@/components/ui/button"
import { toast } from "react-hot-toast"
import { useTranslation } from "react-i18next"

interface InvoiceDetailsSheetProps {
    invoice: any
    open: boolean
    onOpenChange: (open: boolean) => void
}

export function InvoiceDetailsSheet({ invoice, open, onOpenChange }: InvoiceDetailsSheetProps) {
    const [isDownloading, setIsDownloading] = useState(false)
    const { t } = useTranslation()

    if (!invoice) return null

    const handleDownloadRS = async () => {
        setIsDownloading(true)
        try {
            const response = await api.get(`/invoices/${invoice._id || invoice.id}/rs-certificate`, {
                responseType: 'blob'
            })
            const url = window.URL.createObjectURL(new Blob([response.data]))
            const link = document.createElement('a')
            link.href = url
            link.setAttribute('download', `RS_Cert_${invoice.supplierReference}.pdf`)
            document.body.appendChild(link)
            link.click()
            link.remove()
            toast.success("Certificate downloaded!")
        } catch (error) {
            console.error("Download error:", error)
            toast.error("Failed to generate PDF")
        } finally {
            setIsDownloading(false)
        }
    }

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className="sm:max-w-md overflow-y-auto">
                <SheetHeader className="pb-6">
                    <SheetTitle className="flex items-center gap-2 text-2xl font-bold">
                        <FileText className="h-6 w-6 text-primary" />
                        {t('details.title')}
                    </SheetTitle>
                    <SheetDescription>
                        {t('details.breakdown', { ref: invoice.supplierReference })}
                    </SheetDescription>
                </SheetHeader>

                <div className="space-y-6">
                    {/* Status and Amount */}
                    <div className="flex justify-between items-center p-4 bg-accent/50 rounded-xl">
                        <div className="space-y-1">
                            <p className="text-xs text-muted-foreground uppercase font-semibold">{t('details.status')}</p>
                            <Badge variant={invoice.status === "approved" ? "default" : "secondary"}>
                                {invoice.status === "approved" ? t('invoices.approved') : invoice.status === "rejected" ? t('invoices.rejected') : t('invoices.pending')}
                            </Badge>
                        </div>
                        <div className="text-right space-y-1">
                            <p className="text-xs text-muted-foreground uppercase font-semibold">{t('details.totalAmount')}</p>
                            <p className="text-2xl font-bold text-primary">{Number(invoice.amount).toLocaleString()} TND</p>
                        </div>
                    </div>

                    <Separator />

                    {/* General Info */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Calendar className="h-3 w-3" />
                                {t('invoices.date')}
                            </div>
                            <p className="font-medium">
                                {invoice.invoiceDate ? format(new Date(invoice.invoiceDate), "PPP") : "N/A"}
                            </p>
                        </div>
                        <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Building2 className="h-3 w-3" />
                                {t('invoices.supplier')}
                            </div>
                            <p className="font-medium">{invoice.supplier?.name || "Unknown"}</p>
                        </div>
                        <div className="space-y-1 text-xs">
                            <p className="text-muted-foreground">{t('invoices.reference')}</p>
                            <p className="font-mono font-medium">{invoice.supplierReference}</p>
                        </div>
                        <div className="space-y-1 text-xs">
                            <p className="text-muted-foreground">{t('suppliers.fiscalId')}</p>
                            <p className="font-mono font-medium">{invoice.matriculeFiscale}</p>
                        </div>
                    </div>

                    <Separator />

                    {/* Financial Breakdown */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-semibold flex items-center gap-2">
                            <Receipt className="h-4 w-4" />
                            {t('details.financialBreakdown')}
                        </h3>
                        <div className="bg-muted/30 p-4 rounded-xl space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">{t('details.preTax')}</span>
                                <span className="font-medium">{Number(invoice.preTaxAmount || 0).toLocaleString()} TND</span>
                            </div>

                            {/* Detailed VAT Rows */}
                            {invoice.vatDetails && invoice.vatDetails.length > 0 ? (
                                invoice.vatDetails.map((v: any, i: number) => (
                                    <div key={i} className="flex justify-between text-xs pl-2 border-l-2 border-primary/20">
                                        <span className="text-muted-foreground">TVA {v.rate}% (on {Number(v.base).toLocaleString()})</span>
                                        <span className="font-medium">+{Number(v.amount).toLocaleString()} TND</span>
                                    </div>
                                ))
                            ) : (
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">{t('details.vat')} ({invoice.vatRate}%)</span>
                                    <span className="font-medium text-red-500">+ {Number(invoice.vatAmount || 0).toLocaleString()} TND</span>
                                </div>
                            )}

                            {invoice.timbre > 0 && (
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Droit de Timbre</span>
                                    <span className="font-medium">+{Number(invoice.timbre).toLocaleString()} TND</span>
                                </div>
                            )}

                            <div className="flex justify-between text-xs">
                                <span className="text-muted-foreground">{t('details.withholding', { rate: invoice.rsRate || 0 })}</span>
                                <span className="font-medium text-green-600">- {Number(invoice.rsAmount || 0).toLocaleString()} TND</span>
                            </div>
                            <Separator className="my-2" />
                            <div className="flex justify-between text-xs opacity-70">
                                <span className="uppercase">{t('details.netPayable')}</span>
                                <span className="">{Number(invoice.netPayable || 0).toLocaleString()} TND</span>
                            </div>
                            <div className="flex justify-between font-extrabold text-lg pt-1 border-t border-primary/20 mt-1">
                                <span className="text-primary">TOTAL TTC</span>
                                <span className="text-primary">{Number(invoice.amount || 0).toLocaleString()} TND</span>
                            </div>
                        </div>

                        <Button
                            variant="outline"
                            className="w-full rounded-xl border-primary/20 hover:bg-primary/5 text-primary gap-2 h-11"
                            onClick={handleDownloadRS}
                            disabled={isDownloading}
                        >
                            {isDownloading ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                                <Download className="h-4 w-4" />
                            )}
                            {t('details.downloadCertificate')}
                        </Button>
                    </div>

                    {/* Document Preview */}
                    {invoice.imageId && (
                        <div className="space-y-3">
                            <h3 className="text-sm font-semibold flex items-center gap-2">
                                <CreditCard className="h-4 w-4" />
                                {t('details.documentPreview')}
                            </h3>
                            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-border shadow-inner">
                                <SecureImage
                                    imageId={typeof invoice.imageId === 'string' ? invoice.imageId : invoice.imageId._id}
                                    className="h-full w-full object-contain bg-white"
                                />
                            </div>
                        </div>
                    )}
                </div>
            </SheetContent>
        </Sheet>
    )
}
