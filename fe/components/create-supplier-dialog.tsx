"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "react-hot-toast"
import { Building2, Plus, Loader2 } from "lucide-react"
import api from "@/lib/api"

const supplierSchema = z.object({
    name: z.string().min(1, "Name is required"),
    matriculeFiscale: z.string().min(1, "Fiscal ID is required"),
    contactInfo: z.string().optional(),
})

type SupplierFormValues = z.infer<typeof supplierSchema>

interface CreateSupplierDialogProps {
    onSuccess?: (supplier: any) => void
    trigger?: React.ReactNode
}

export function CreateSupplierDialog({ onSuccess, trigger }: CreateSupplierDialogProps) {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const queryClient = useQueryClient()
    const { t } = useTranslation()

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<SupplierFormValues>({
        resolver: zodResolver(supplierSchema),
    })

    const onSubmit = async (data: SupplierFormValues) => {
        setLoading(true)
        try {
            const response = await api.post("/suppliers", data)
            const newSupplier = response.data.data
            toast.success("Supplier created successfully")
            queryClient.invalidateQueries({ queryKey: ["suppliers"] })
            setOpen(false)
            reset()
            if (onSuccess) onSuccess(newSupplier)
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to create supplier")
        } finally {
            setLoading(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {trigger || (
                    <Button className="rounded-xl shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all">
                        <Plus className="mr-2 h-4 w-4" />
                        {t('suppliers.addSupplier')}
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] rounded-3xl border-border/50">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Building2 className="h-5 w-5 text-primary" />
                        {t('suppliers.addSupplier')}
                    </DialogTitle>
                    <DialogDescription>{t('suppliers.createDescription')}</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-4">
                    <div className="space-y-2">
                        <Label htmlFor="name" className="text-right">
                            {t('suppliers.name')}
                        </Label>
                        <div className="relative group">
                            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                            <Input id="name" placeholder="Acme Corp" className="pl-10 rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all" {...register("name")} />
                        </div>
                        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="matriculeFiscale" className="text-right">
                            {t('suppliers.fiscalId')}
                        </Label>
                        <Input id="matriculeFiscale" placeholder="1234567/A" className="rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all" {...register("matriculeFiscale")} />
                        {errors.matriculeFiscale && <p className="text-xs text-destructive">{errors.matriculeFiscale.message}</p>}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="contactInfo" className="text-right">
                            {t('suppliers.contactInfo')}
                        </Label>
                        <Input id="contactInfo" placeholder="Email or Phone" className="rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all" {...register("contactInfo")} />
                    </div>
                    <Button type="submit" disabled={loading} className="w-full mt-6 rounded-xl shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all py-6 h-auto font-bold text-lg">
                        {loading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Plus className="mr-2 h-5 w-5" />}
                        {t('suppliers.createButton')}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    )
}
