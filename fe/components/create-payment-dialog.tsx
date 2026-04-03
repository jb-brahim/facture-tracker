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
import { CreditCard, Plus, Loader2, Building2 } from "lucide-react"
import api from "@/lib/api"
import { useSuppliers } from "@/hooks/use-invoices"

const paymentSchema = z.object({
  supplier: z.string().min(1, "Please select a supplier"),
  type: z.enum(["cheque", "traite"]),
  reference: z.string().min(1, "Reference number is required"),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  date: z.string().min(1, "Issue date is required"),
  dueDate: z.string().optional(),
  bank: z.string().optional(),
})

type PaymentFormValues = z.infer<typeof paymentSchema>

interface CreatePaymentDialogProps {
  onSuccess?: () => void
  trigger?: React.ReactNode
}

export function CreatePaymentDialog({ onSuccess, trigger }: CreatePaymentDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const { data: suppliers } = useSuppliers()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { type: "cheque" },
  })

  const paymentType = watch("type")

  const onSubmit = async (data: PaymentFormValues) => {
    setLoading(true)
    try {
      await api.post("/payments", data)
      toast.success(t("payments.createButton") + " ✓")
      queryClient.invalidateQueries({ queryKey: ["payments"] })
      setOpen(false)
      reset()
      onSuccess?.()
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to create payment")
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
            {t("payments.addPayment")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[480px] rounded-3xl border-border/50">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            {t("payments.addPayment")}
          </DialogTitle>
          <DialogDescription>{t("payments.addDescription")}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
          {/* Payment Type Toggle */}
          <div className="space-y-2">
            <Label>{t("payments.type")}</Label>
            <div className="grid grid-cols-2 gap-2">
              {(["cheque", "traite"] as const).map((type) => (
                <label
                  key={type}
                  className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 cursor-pointer transition-all font-medium text-sm ${
                    paymentType === type
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border/50 bg-background/50 hover:border-primary/30 text-muted-foreground"
                  }`}
                >
                  <input type="radio" value={type} {...register("type")} className="sr-only" />
                  <CreditCard className="h-4 w-4" />
                  {type === "cheque" ? t("payments.cheque") : t("payments.traite")}
                </label>
              ))}
            </div>
          </div>

          {/* Supplier */}
          <div className="space-y-2">
            <Label htmlFor="supplier">{t("payments.supplier")}</Label>
            <div className="relative group">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
              <select
                id="supplier"
                {...register("supplier")}
                className="w-full pl-10 pr-4 h-10 rounded-xl border border-border/50 bg-background/50 text-sm focus:border-primary focus:outline-none transition-all"
              >
                <option value="">{t("invoices.new.selectSupplier")}</option>
                {suppliers?.map((s: any) => (
                  <option key={s._id} value={s._id}>
                    {s.name} — {s.matriculeFiscale}
                  </option>
                ))}
              </select>
            </div>
            {errors.supplier && <p className="text-xs text-destructive">{errors.supplier.message}</p>}
          </div>

          {/* Reference */}
          <div className="space-y-2">
            <Label htmlFor="reference">{t("payments.reference")}</Label>
            <Input
              id="reference"
              placeholder="e.g. CHQ-2025-001"
              className="rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all"
              {...register("reference")}
            />
            {errors.reference && <p className="text-xs text-destructive">{errors.reference.message}</p>}
          </div>

          {/* Amount */}
          <div className="space-y-2">
            <Label htmlFor="amount">{t("payments.amount")}</Label>
            <Input
              id="amount"
              type="number"
              step="0.001"
              placeholder="10000.000"
              className="rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all"
              {...register("amount")}
            />
            {errors.amount && <p className="text-xs text-destructive">{errors.amount.message}</p>}
          </div>

          {/* Date row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="date">{t("payments.date")}</Label>
              <Input
                id="date"
                type="date"
                className="rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all"
                {...register("date")}
              />
              {errors.date && <p className="text-xs text-destructive">{errors.date.message}</p>}
            </div>
            {paymentType === "traite" && (
              <div className="space-y-2">
                <Label htmlFor="dueDate">{t("payments.dueDate")}</Label>
                <Input
                  id="dueDate"
                  type="date"
                  className="rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all"
                  {...register("dueDate")}
                />
              </div>
            )}
          </div>

          {/* Bank (optional) */}
          <div className="space-y-2">
            <Label htmlFor="bank">{t("payments.bank")}</Label>
            <Input
              id="bank"
              placeholder="e.g. BNA, STB, BIAT..."
              className="rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all"
              {...register("bank")}
            />
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full mt-4 rounded-xl shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all py-6 h-auto font-bold text-lg"
          >
            {loading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Plus className="mr-2 h-5 w-5" />}
            {t("payments.createButton")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
