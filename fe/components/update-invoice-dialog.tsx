"use client"

import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { useUpdateInvoice, useSuppliers } from "@/hooks/use-invoices"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "react-hot-toast"
import { Calculator, Loader2 } from "lucide-react"
import { Label } from "@/components/ui/label"

const invoiceSchema = z.object({
    id: z.string().optional(),
    supplier: z.string().min(1, "Please select a supplier"),
    invoiceDate: z.string().min(1, "Date is required"),
    amount: z.string().min(1, "Amount is required"),
    supplierReference: z.string().min(1, "Reference is required"),
    vatRate: z.string().default("19"),
    preTaxAmount: z.string().min(1, "HT Amount is required"),
    vatAmount: z.string().optional(),
    rsRate: z.string().default("1.0"),
    rsAmount: z.string().optional(),
    netPayable: z.string().optional(),
})

type InvoiceFormValues = z.infer<typeof invoiceSchema>

interface UpdateInvoiceDialogProps {
    invoice: any
    open: boolean
    onOpenChange: (open: boolean) => void
}

export function UpdateInvoiceDialog({ invoice, open, onOpenChange }: UpdateInvoiceDialogProps) {
    const { mutate: update, isPending } = useUpdateInvoice()
    const { data: suppliers } = useSuppliers()
    const { t } = useTranslation()

    const {
        register,
        handleSubmit,
        setValue,
        watch,
        reset,
        formState: { errors },
    } = useForm<InvoiceFormValues>({
        resolver: zodResolver(invoiceSchema),
    })

    // Initialize form when invoice changes
    useEffect(() => {
        if (invoice) {
            // Handle nested supplier object vs ID
            const supplierId = invoice.supplier?._id || invoice.supplier?.id || invoice.supplier;

            reset({
                id: invoice._id || invoice.id,
                supplier: supplierId,
                invoiceDate: invoice.invoiceDate ? new Date(invoice.invoiceDate).toISOString().split('T')[0] : "",
                amount: invoice.amount?.toString() || "",
                supplierReference: invoice.supplierReference || "",
                vatRate: invoice.vatRate?.toString() || "19",
                preTaxAmount: invoice.preTaxAmount?.toString() || "",
                vatAmount: invoice.vatAmount?.toString() || "",
                rsRate: invoice.rsRate?.toString() || "1.0",
                rsAmount: invoice.rsAmount?.toString() || "",
                netPayable: invoice.netPayable?.toString() || "",
            })
        }
    }, [invoice, reset])

    // Auto-calculation logic
    const preTaxAmount = watch("preTaxAmount")
    const vatRate = watch("vatRate")
    const rsRate = watch("rsRate")

    useEffect(() => {
        const ht = parseFloat(preTaxAmount) || 0
        const tva = parseFloat(vatRate) || 0
        const rs = parseFloat(rsRate) || 0

        if (ht > 0) {
            const calculatedVat = (ht * tva) / 100
            const calculatedRs = (ht * rs) / 100

            setValue("vatAmount", calculatedVat.toFixed(3))
            const ttc = ht + calculatedVat
            setValue("rsAmount", calculatedRs.toFixed(3))
            setValue("netPayable", (ttc - calculatedRs).toFixed(3))
            setValue("amount", ttc.toFixed(3))
        }
    }, [preTaxAmount, vatRate, rsRate, setValue])

    const onSubmit = (values: InvoiceFormValues) => {
        const id = values.id || invoice._id || invoice.id;

        // We don't want to send the ID inside the data body if the backend doesn't expect it
        const { id: _, ...updateData } = values;

        update({ id, data: updateData }, {
            onSuccess: () => {
                toast.success("Invoice updated successfully!")
                onOpenChange(false)
            },
            onError: (error: any) => {
                toast.error(error.response?.data?.message || "Failed to update invoice")
            },
        })
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{t('update.title')}</DialogTitle>
                    <DialogDescription>{t('update.description')}</DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 pt-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Left Column */}
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label>{t('invoices.supplier')}</Label>
                                <select
                                    {...register("supplier")}
                                    className="w-full rounded-xl border border-border/50 bg-background px-4 py-2.5 text-sm"
                                    disabled // Recommended to disable supplier change to keep records consistent, but can be enabled
                                >
                                    <option value="">{t('suppliers.filterPlaceholder')}</option>
                                    {suppliers?.map((s: any) => (
                                        <option key={s.id || s._id} value={s.id || s._id}>
                                            {s.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <Label>{t('invoices.reference')}</Label>
                                <Input {...register("supplierReference")} placeholder="INV-..." />
                                {errors.supplierReference && <p className="text-xs text-destructive">{errors.supplierReference.message}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label>{t('invoices.date')}</Label>
                                <Input type="date" {...register("invoiceDate")} />
                            </div>
                        </div>

                        {/* Right Column */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 text-primary font-semibold text-sm">
                                <Calculator className="h-4 w-4" /> {t('update.calculations')}
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <Label className="text-xs">{t('details.preTax')}</Label>
                                    <Input type="number" step="0.001" {...register("preTaxAmount")} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs">{t('details.vat')} (%)</Label>
                                    <Input type="number" step="0.1" {...register("vatRate")} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs">{t('details.withholding')} (%)</Label>
                                    <Input type="number" step="0.1" {...register("rsRate")} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs text-primary font-bold">{t('update.totalTTC')}</Label>
                                    <Input type="number" step="0.001" {...register("amount")} className="bg-primary/5 font-bold" readOnly />
                                </div>
                            </div>

                            <div className="p-3 bg-accent/20 rounded-xl space-y-2">
                                <div className="flex justify-between text-xs">
                                    <span className="text-muted-foreground">{t('details.withholding')}:</span>
                                    <span className="font-medium">{watch("rsAmount")} TND</span>
                                </div>
                                <div className="flex justify-between text-sm font-bold">
                                    <span>{t('details.netPayable')}:</span>
                                    <span className="text-primary">{watch("netPayable")} TND</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t('common.cancel')}</Button>
                        <Button type="submit" disabled={isPending}>
                            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {t('update.save')}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    )
}
