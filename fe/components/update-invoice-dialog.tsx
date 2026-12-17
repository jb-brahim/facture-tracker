"use client"

import { useState, useEffect } from "react"
import { useForm, useFieldArray } from "react-hook-form"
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
import { Calculator, Loader2, Plus, Trash2 } from "lucide-react"
import { Label } from "@/components/ui/label"

const vatDetailSchema = z.object({
    base: z.string().min(1, "Base is required"),
    rate: z.string().min(1, "Rate is required"),
    amount: z.string().optional(),
})

const invoiceSchema = z.object({
    id: z.string().optional(),
    supplier: z.string().min(1, "Please select a supplier"),
    invoiceDate: z.string().min(1, "Date is required"),
    amount: z.string().min(1, "Amount is required"),
    supplierReference: z.string().min(1, "Reference is required"),
    vatDetails: z.array(vatDetailSchema).min(1, "At least one VAT row is required"),
    timbre: z.string().default("1.000"),
    rsRate: z.string().default("1.0"),
    rsAmount: z.string().optional(),
    netPayable: z.string().optional(),
    // Keep these for internal calculations/backend compatibility if needed
    preTaxAmount: z.string().optional(),
    vatAmount: z.string().optional(),
    vatRate: z.string().optional(),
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
        control,
        formState: { errors },
    } = useForm<InvoiceFormValues>({
        resolver: zodResolver(invoiceSchema),
    })

    const { fields, append, remove } = useFieldArray({
        control,
        name: "vatDetails",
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
                vatDetails: invoice.vatDetails?.length > 0
                    ? invoice.vatDetails.map((v: any) => ({
                        base: v.base?.toString() || "",
                        rate: v.rate?.toString() || "19",
                        amount: v.amount?.toString() || ""
                    }))
                    : [{ base: invoice.preTaxAmount?.toString() || "", rate: invoice.vatRate?.toString() || "19", amount: invoice.vatAmount?.toString() || "" }],
                timbre: invoice.timbre?.toString() || "1.000",
                rsRate: invoice.rsRate?.toString() || "1.0",
                rsAmount: invoice.rsAmount?.toString() || "",
                netPayable: invoice.netPayable?.toString() || "",
                preTaxAmount: invoice.preTaxAmount?.toString() || "",
                vatAmount: invoice.vatAmount?.toString() || "",
            })
        }
    }, [invoice, reset])

    // Auto-calculation logic
    const vatDetails = watch("vatDetails")
    const rsRate = watch("rsRate")
    const timbre = watch("timbre")

    useEffect(() => {
        if (!vatDetails) return

        let totalHT = 0
        let totalVAT = 0
        const stamp = parseFloat(timbre) || 0
        const rsPercent = parseFloat(rsRate) || 0

        const parsedRows = vatDetails.map((detail, index) => {
            const base = parseFloat(detail.base) || 0
            const rate = parseFloat(detail.rate) || 0
            const amount = Math.round(((base * rate) / 100) * 1000) / 1000

            totalHT += base
            totalVAT += amount

            // Update individual VAT amount if it changed
            if (detail.amount !== amount.toFixed(3)) {
                setValue(`vatDetails.${index}.amount`, amount.toFixed(3))
            }
            return { base, amount }
        })

        const totalTtcWithoutTimbre = totalHT + totalVAT
        const totalTTC = totalTtcWithoutTimbre + stamp

        // Tunisian tax rule: RS only applies when Montant TTC (HT + TVA) >= 1,000 TND
        let calculatedRs = 0
        if (totalTtcWithoutTimbre >= 1000 && rsPercent > 0) {
            parsedRows.forEach(({ base, amount }) => {
                const rowTTC = base + amount
                calculatedRs += Math.round(((rowTTC * rsPercent) / 100) * 1000) / 1000
            })
        }

        const netPayable = totalTTC - calculatedRs

        setValue("preTaxAmount", totalHT.toFixed(3))
        setValue("vatAmount", totalVAT.toFixed(3))
        setValue("amount", totalTTC.toFixed(3))
        setValue("rsAmount", calculatedRs.toFixed(3))
        setValue("netPayable", netPayable.toFixed(3))

        if (vatDetails.length > 0) {
            setValue("vatRate", vatDetails[0].rate)
        }
    }, [vatDetails, rsRate, timbre, setValue])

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
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs font-bold uppercase text-muted-foreground">VAT Breakdown</Label>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 text-[10px] text-primary hover:bg-primary/10 px-2"
                                        onClick={() => append({ base: "", rate: "19", amount: "" })}
                                    >
                                        <Plus className="h-3 w-3 mr-1" /> Add
                                    </Button>
                                </div>

                                {fields.map((field, index) => (
                                    <div key={field.id} className="grid grid-cols-12 gap-2 items-end bg-accent/10 p-2 rounded-lg relative">
                                        <div className="col-span-5 space-y-1">
                                            <Label className="text-[9px] uppercase text-muted-foreground">Base HT</Label>
                                            <Input
                                                type="number"
                                                step="0.001"
                                                {...register(`vatDetails.${index}.base` as const)}
                                                className="h-8 rounded-md text-xs"
                                            />
                                        </div>
                                        <div className="col-span-3 space-y-1">
                                            <Label className="text-[9px] uppercase text-muted-foreground">Rate %</Label>
                                            <select
                                                {...register(`vatDetails.${index}.rate` as const)}
                                                className="w-full h-8 rounded-md border border-border/50 bg-background px-1 text-xs"
                                            >
                                                <option value="19">19%</option>
                                                <option value="13">13%</option>
                                                <option value="7">7%</option>
                                                <option value="0">0%</option>
                                            </select>
                                        </div>
                                        <div className="col-span-3 space-y-1">
                                            <Label className="text-[9px] uppercase text-muted-foreground">VAT</Label>
                                            <Input
                                                type="number"
                                                step="0.001"
                                                {...register(`vatDetails.${index}.amount` as const)}
                                                className="h-8 rounded-md text-xs bg-background/20"
                                                readOnly
                                            />
                                        </div>
                                        <div className="col-span-1 pb-0.5">
                                            {fields.length > 1 && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-7 w-7 text-destructive hover:bg-destructive/10"
                                                    onClick={() => remove(index)}
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}

                                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border/40">
                                    <div className="space-y-1">
                                        <Label className="text-[10px] uppercase text-muted-foreground">Total HT</Label>
                                        <Input type="number" step="0.001" {...register("preTaxAmount")} className="h-8 text-xs font-medium" readOnly />
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-[10px] uppercase text-muted-foreground">Total VAT</Label>
                                        <Input type="number" step="0.001" {...register("vatAmount")} className="h-8 text-xs font-medium" readOnly />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                        <Label className="text-[10px] uppercase text-muted-foreground">Timbre</Label>
                                        <Input type="number" step="0.001" {...register("timbre")} className="h-8 text-xs font-medium" />
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-[10px] font-bold text-primary">TOTAL TTC</Label>
                                        <Input type="number" step="0.001" {...register("amount")} className="h-8 text-xs bg-primary/5 font-bold" readOnly />
                                    </div>
                                </div>

                                <div className="p-3 bg-accent/20 rounded-xl space-y-2">
                                    <div className="flex justify-between text-[10px]">
                                        <span className="text-muted-foreground font-medium">NET À PAYER:</span>
                                        <span className="font-semibold text-muted-foreground">{watch("netPayable")} TND</span>
                                    </div>
                                    <div className="flex justify-between text-sm font-bold border-t border-border/20 pt-1 mt-1">
                                        <span className="text-primary uppercase tracking-tight">TOTAL TTC:</span>
                                        <span className="text-xl text-primary">{watch("amount")} TND</span>
                                    </div>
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
