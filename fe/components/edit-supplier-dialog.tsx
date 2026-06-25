"use client"

import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "react-hot-toast"
import { Building2, Save, Loader2 } from "lucide-react"
import { useUpdateSupplier } from "@/hooks/use-invoices"

const supplierSchema = z.object({
    name: z.string().min(1, "Name is required"),
    matriculeFiscale: z.string().min(1, "Fiscal ID is required"),
    contactInfo: z.string().optional(),
})

type SupplierFormValues = z.infer<typeof supplierSchema>

interface EditSupplierDialogProps {
    supplier: any
    open: boolean
    onOpenChange: (open: boolean) => void
}

export function EditSupplierDialog({ supplier, open, onOpenChange }: EditSupplierDialogProps) {
    const [loading, setLoading] = useState(false)
    const { t } = useTranslation()
    const updateSupplier = useUpdateSupplier()

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<SupplierFormValues>({
        resolver: zodResolver(supplierSchema),
    })

    useEffect(() => {
        if (supplier && open) {
            reset({
                name: supplier.name || "",
                matriculeFiscale: supplier.matriculeFiscale || "",
                contactInfo: supplier.contactInfo || "",
            })
        }
    }, [supplier, open, reset])

    const onSubmit = async (data: SupplierFormValues) => {
        setLoading(true)
        try {
            await updateSupplier.mutateAsync({ id: supplier._id, data })
            toast.success("Supplier updated successfully")
            onOpenChange(false)
        } catch (error: any) {
            const errorMessage = error.response?.data?.message || error.response?.data?.error || error.message || "Failed to update supplier"
            toast.error(errorMessage)
        } finally {
            setLoading(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[425px] rounded-3xl border-border/50">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Building2 className="h-5 w-5 text-primary" />
                        {t('suppliers.editSupplier')}
                    </DialogTitle>
                    <DialogDescription>{t('suppliers.editDescription')}</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-4">
                    <div className="space-y-2">
                        <Label htmlFor="edit-name" className="text-right">
                            {t('suppliers.name')}
                        </Label>
                        <div className="relative group">
                            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                            <Input id="edit-name" placeholder="Acme Corp" className="pl-10 rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all" {...register("name")} />
                        </div>
                        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="edit-matriculeFiscale" className="text-right">
                            {t('suppliers.fiscalId')}
                        </Label>
                        <Input id="edit-matriculeFiscale" placeholder="1234567/A" className="rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all" {...register("matriculeFiscale")} />
                        {errors.matriculeFiscale && <p className="text-xs text-destructive">{errors.matriculeFiscale.message}</p>}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="edit-contactInfo" className="text-right">
                            {t('suppliers.contactInfo')}
                        </Label>
                        <Input id="edit-contactInfo" placeholder="Email or Phone" className="rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all" {...register("contactInfo")} />
                    </div>
                    <Button type="submit" disabled={loading} className="w-full mt-6 rounded-xl shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all py-6 h-auto font-bold text-lg">
                        {loading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Save className="mr-2 h-5 w-5" />}
                        {t('suppliers.editButton')}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    )
}
