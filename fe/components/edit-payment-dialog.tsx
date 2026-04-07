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
import { CreditCard, Loader2, Save } from "lucide-react"
import { useUpdatePayment } from "@/hooks/use-payments"
import { format } from "date-fns"

const paymentSchema = z.object({
  type: z.enum(["cheque", "traite"]),
  reference: z.string().min(1, "Reference number is required"),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  date: z.string().min(1, "Issue date is required"),
  dueDate: z.string().optional(),
  bank: z.string().optional(),
})

type PaymentFormValues = z.infer<typeof paymentSchema>

interface EditPaymentDialogProps {
  payment: any
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditPaymentDialog({ payment, open, onOpenChange }: EditPaymentDialogProps) {
  const [loading, setLoading] = useState(false)
  const { t } = useTranslation()
  const updatePayment = useUpdatePayment()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
  })

  const paymentType = watch("type")

  // Reset form values when payment changes or dialog opens
  useEffect(() => {
    if (payment && open) {
      reset({
        type: payment.type || "cheque",
        reference: payment.reference || "",
        amount: payment.amount || 0,
        date: payment.date ? format(new Date(payment.date), "yyyy-MM-dd") : "",
        dueDate: payment.dueDate ? format(new Date(payment.dueDate), "yyyy-MM-dd") : "",
        bank: payment.bank || "",
      })
    }
  }, [payment, open, reset])

  const onSubmit = async (data: PaymentFormValues) => {
    setLoading(true)
    try {
      await updatePayment.mutateAsync({ id: payment._id, data })
      toast.success(t("payments.updatePayment") + " ✓")
      onOpenChange(false)
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to update payment")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px] rounded-3xl border-border/50">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            {t("payments.updatePayment")}
          </DialogTitle>
          <DialogDescription>{t("payments.updateDescription")}</DialogDescription>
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

          {/* Supplier (read-only) */}
          <div className="space-y-2">
            <Label>{t("payments.supplier")}</Label>
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-border/50 bg-accent/30 text-sm">
              <CreditCard className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">{payment?.supplier?.name || "—"}</span>
              {payment?.supplier?.matriculeFiscale && (
                <span className="text-xs text-muted-foreground font-mono ml-auto">
                  {payment.supplier.matriculeFiscale}
                </span>
              )}
            </div>
          </div>

          {/* Reference */}
          <div className="space-y-2">
            <Label htmlFor="edit-reference">{t("payments.reference")}</Label>
            <Input
              id="edit-reference"
              placeholder="e.g. CHQ-2025-001"
              className="rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all"
              {...register("reference")}
            />
            {errors.reference && <p className="text-xs text-destructive">{errors.reference.message}</p>}
          </div>

          {/* Amount */}
          <div className="space-y-2">
            <Label htmlFor="edit-amount">{t("payments.amount")}</Label>
            <Input
              id="edit-amount"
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
              <Label htmlFor="edit-date">{t("payments.date")}</Label>
              <Input
                id="edit-date"
                type="date"
                className="rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all"
                {...register("date")}
              />
              {errors.date && <p className="text-xs text-destructive">{errors.date.message}</p>}
            </div>
            {paymentType === "traite" && (
              <div className="space-y-2">
                <Label htmlFor="edit-dueDate">{t("payments.dueDate")}</Label>
                <Input
                  id="edit-dueDate"
                  type="date"
                  className="rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all"
                  {...register("dueDate")}
                />
              </div>
            )}
          </div>

          {/* Bank (optional) */}
          <div className="space-y-2">
            <Label htmlFor="edit-bank">{t("payments.bank")}</Label>
            <Input
              id="edit-bank"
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
            {loading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Save className="mr-2 h-5 w-5" />}
            {loading ? t("payments.updating") : t("payments.updateButton")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
