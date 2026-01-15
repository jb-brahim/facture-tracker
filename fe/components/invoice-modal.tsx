"use client"


import { useTranslation } from "react-i18next"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { SecureImage } from "@/components/secure-image"
import { format } from "date-fns"
import { Building2, Calendar, Banknote, Hash, FileText, Sparkles } from "lucide-react"

interface InvoiceModalProps {
  invoice: any
  isOpen: boolean
  onClose: () => void
}

export function InvoiceModal({ invoice, isOpen, onClose }: InvoiceModalProps) {
  const { t } = useTranslation()
  if (!invoice) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border-border/50">
        <DialogHeader className="space-y-3 pb-4">
          <div className="flex items-start justify-between gap-4">
            <DialogTitle className="text-3xl font-bold text-balance flex-1">{t('details.title')}</DialogTitle>
            <Badge
              variant={invoice.status === "approved" ? "default" : "secondary"}
              className="rounded-xl px-3 py-1.5 font-semibold text-sm"
            >
              {invoice.status === "approved" ? (
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  {t('invoices.approved')}
                </span>
              ) : (
                t('invoices.pending')
              )}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2 p-4 rounded-xl bg-accent/20 border border-border/50">
              <div className="flex items-center gap-2 text-sm text-muted-foreground font-medium">
                <Building2 className="h-4 w-4 text-primary" />
                {t('invoices.supplier')}
              </div>
              <p className="text-lg font-bold">{invoice.supplierName}</p>
            </div>

            <div className="space-y-2 p-4 rounded-xl bg-accent/20 border border-border/50">
              <div className="flex items-center gap-2 text-sm text-muted-foreground font-medium">
                <Calendar className="h-4 w-4 text-primary" />
                {t('invoices.date')}
              </div>
              <p className="text-lg font-bold">{format(new Date(invoice.date), "MMMM d, yyyy")}</p>
            </div>

            <div className="space-y-2 p-4 rounded-xl bg-accent/20 border border-border/50">
              <div className="flex items-center gap-2 text-sm text-muted-foreground font-medium">
                <Hash className="h-4 w-4 text-primary" />
                {t('invoices.reference')}
              </div>
              <p className="text-lg font-bold font-mono">{invoice.reference}</p>
            </div>

            <div className="space-y-2 p-4 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 border border-primary/30">
              <div className="flex items-center gap-2 text-sm text-muted-foreground font-medium">
                <Banknote className="h-4 w-4 text-primary" />
                {t('invoices.amount')}
              </div>
              <p className="text-2xl font-bold text-primary">{Number(invoice.amount).toLocaleString()} TND</p>
              {invoice.vatDetails && invoice.vatDetails.length > 0 && (
                <div className="mt-2 pt-2 border-t border-primary/20 space-y-1">
                  {invoice.vatDetails.map((v: any, i: number) => (
                    <div key={i} className="flex justify-between text-[10px] opacity-80">
                      <span>TVA {v.rate}%</span>
                      <span>{Number(v.amount).toLocaleString()} TND</span>
                    </div>
                  ))}
                  {invoice.timbre > 0 && (
                    <div className="flex justify-between text-[10px] opacity-80">
                      <span>Timbre</span>
                      <span>{Number(invoice.timbre).toLocaleString()} TND</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {invoice.imageUrl && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <FileText className="h-4 w-4 text-primary" />
                {t('details.documentPreview')}
              </div>
              <div className="rounded-2xl overflow-hidden border border-border/50 bg-accent/10 shadow-lg">
                <SecureImage
                  imageId={invoice.imageUrl}
                  alt={`Invoice ${invoice.reference}`}
                  className="w-full h-auto max-h-[600px] object-contain"
                />
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
