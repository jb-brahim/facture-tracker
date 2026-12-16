"use client"

import { useState, useEffect } from "react"
import { useForm, useFieldArray } from "react-hook-form"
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
import { CreditCard, Loader2, Save, Send, Plus, Trash2, User, Landmark, FileText, Building2, ChevronDown } from "lucide-react"
import { useUpdatePayment } from "@/hooks/use-payments"
import { useSuppliers } from "@/hooks/use-invoices"
import { format } from "date-fns"

const transferItemSchema = z.object({
  beneficiaryName: z.string().optional(),
  rib: z
    .string()
    .optional()
    .refine((val) => !val || /^[0-9\s-]{20,24}$/.test(val.trim()), {
      message: "RIB must contain 20 digits",
    }),
  amount: z.coerce.number().optional(),
  motif: z.string().optional(),
})

const paymentSchema = z.object({
  supplier: z.string().optional(),
  type: z.enum(["cheque", "traite", "virement"]),
  virementType: z.enum(["simple", "multiple"]).optional(),
  reference: z.string().min(1, "Reference number is required"),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  date: z.string().min(1, "Issue date is required"),
  dueDate: z.string().optional(),
  bank: z.string().optional(),
  transfers: z.array(transferItemSchema).optional(),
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
  const { data: suppliers } = useSuppliers()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    control,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
  })

  const { fields, append, remove } = useFieldArray({
    control,
    name: "transfers",
  })

  const paymentType = watch("type")
  const virementType = watch("virementType")
  const transfers = watch("transfers")

  // Reset form values when payment changes or dialog opens
  useEffect(() => {
    if (payment && open) {
      const initialTransfers =
        payment.transfers && payment.transfers.length > 0
          ? payment.transfers
          : [{ beneficiaryName: "", rib: "", amount: undefined, motif: "" }]

      const supplierId = payment.supplier?._id || payment.supplier || ""

      reset({
        supplier: supplierId,
        type: payment.type || "cheque",
        virementType: payment.virementType || "simple",
        reference: payment.reference || "",
        amount: payment.amount || 0,
        date: payment.date ? format(new Date(payment.date), "yyyy-MM-dd") : "",
        dueDate: payment.dueDate ? format(new Date(payment.dueDate), "yyyy-MM-dd") : "",
        bank: payment.bank || "",
        transfers: initialTransfers,
      })
    }
  }, [payment, open, reset])

  // Auto calculate sum of transfers for Virement Multiple
  useEffect(() => {
    if (paymentType === "virement" && transfers && transfers.length > 0) {
      if (virementType === "multiple") {
        const total = transfers.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
        setValue("amount", total > 0 ? total : (undefined as any))
      } else if (virementType === "simple" && transfers[0]) {
        if (transfers[0].amount !== undefined && transfers[0].amount > 0) {
          setValue("amount", transfers[0].amount)
        }
      }
    }
  }, [transfers, paymentType, virementType, setValue])

  const onSubmit = async (data: PaymentFormValues) => {
    setLoading(true)
    try {
      const payload: any = { ...data }
      if (!payload.supplier) {
        payload.supplier = null
      }
      if (payload.type !== "virement") {
        delete payload.virementType
        delete payload.transfers
      } else if (payload.virementType === "simple" && payload.transfers && payload.transfers.length > 1) {
        payload.transfers = [payload.transfers[0]]
      }

      await updatePayment.mutateAsync({ id: payment._id, data: payload })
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
      <DialogContent
        className={`${
          paymentType === "virement" ? "sm:max-w-[600px]" : "sm:max-w-[500px]"
        } p-0 gap-0 overflow-hidden rounded-2xl border-border/60 shadow-2xl`}
      >
        <DialogHeader className="px-6 pt-5 pb-4 border-b border-border/50 bg-muted/20">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CreditCard className="h-5 w-5" />
            </div>
            <div className="text-left">
              <DialogTitle className="text-base font-semibold tracking-tight">
                {t("payments.updatePayment")}
              </DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                {t("payments.updateDescription")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col">
          <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
            {/* Payment Type Segmented Control */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/80">{t("payments.type")}</Label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-muted/60 border border-border/50">
                {[
                  { key: "cheque", label: t("payments.cheque"), icon: CreditCard },
                  { key: "traite", label: t("payments.traite"), icon: FileText },
                  { key: "virement", label: t("payments.virement"), icon: Send },
                ].map(({ key, label, icon: Icon }) => (
                  <label
                    key={key}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg cursor-pointer transition-all font-medium text-xs text-center select-none ${
                      paymentType === key
                        ? "bg-background text-primary shadow-sm ring-1 ring-primary/20 font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <input type="radio" value={key} {...register("type")} className="sr-only" />
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Virement Mode Sub-Toggle (Simple vs Multiple) */}
            {paymentType === "virement" && (
              <div className="p-3.5 rounded-xl bg-indigo-500/[0.04] border border-indigo-500/20 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-semibold text-indigo-900 dark:text-indigo-300">
                    {t("payments.virementMode")}
                  </Label>
                  <div className="flex gap-1 p-0.5 rounded-lg bg-background/80 border border-border/50">
                    {[
                      { key: "simple", label: t("payments.virementSimple") },
                      { key: "multiple", label: t("payments.virementMultiple") },
                    ].map(({ key, label }) => (
                      <label
                        key={key}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-all ${
                          virementType === key
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <input
                          type="radio"
                          value={key}
                          {...register("virementType")}
                          className="sr-only"
                          onChange={(e) => {
                            setValue("virementType", e.target.value as "simple" | "multiple")
                            if (e.target.value === "simple" && fields.length === 0) {
                              append({ beneficiaryName: "", rib: "", amount: undefined, motif: "" })
                            }
                          }}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Virement Details Form */}
                {virementType === "simple" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1.5">
                      <Label className="text-xs text-foreground/80">{t("payments.beneficiaryName")}</Label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input
                          placeholder="e.g. Société ABC"
                          className="pl-9 h-9 text-xs rounded-lg bg-background border-border/60"
                          {...register(`transfers.0.beneficiaryName`)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs text-foreground/80">{t("payments.rib")}</Label>
                      <div className="relative">
                        <Landmark className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input
                          placeholder="20 digits RIB"
                          className="pl-9 h-9 text-xs rounded-lg bg-background border-border/60 font-mono"
                          {...register(`transfers.0.rib`)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <Label className="text-xs text-foreground/80">{t("payments.motif")}</Label>
                      <div className="relative">
                        <FileText className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input
                          placeholder="Reason / Motif for transfer"
                          className="pl-9 h-9 text-xs rounded-lg bg-background border-border/60"
                          {...register(`transfers.0.motif`)}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5 pt-1">
                    <div className="flex justify-between items-center">
                      <Label className="text-xs font-semibold">{t("payments.transfers")}</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => append({ beneficiaryName: "", rib: "", amount: undefined, motif: "" })}
                        className="h-7 text-xs rounded-lg border-indigo-500/30 text-indigo-600 hover:bg-indigo-500/10"
                      >
                        <Plus className="mr-1 h-3 w-3" />
                        {t("payments.addTransfer")}
                      </Button>
                    </div>

                    {fields.map((field, index) => (
                      <div
                        key={field.id}
                        className="p-3 rounded-xl bg-background border border-border/60 space-y-2"
                      >
                        <div className="flex items-center justify-between border-b border-border/40 pb-1.5">
                          <span className="text-[11px] font-semibold text-indigo-600">
                            Transfer #{index + 1}
                          </span>
                          {fields.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => remove(index)}
                              className="h-6 w-6 p-0 text-destructive hover:bg-destructive/10 rounded-md"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <Input
                            placeholder={t("payments.beneficiaryName")}
                            className="h-8 text-xs rounded-lg"
                            {...register(`transfers.${index}.beneficiaryName`)}
                          />
                          <Input
                            placeholder={t("payments.rib")}
                            className="h-8 text-xs rounded-lg font-mono"
                            {...register(`transfers.${index}.rib`)}
                          />
                          <Input
                            type="number"
                            step="0.001"
                            placeholder={t("payments.amount")}
                            className="h-8 text-xs rounded-lg"
                            {...register(`transfers.${index}.amount`)}
                          />
                          <Input
                            placeholder={t("payments.motif")}
                            className="h-8 text-xs rounded-lg"
                            {...register(`transfers.${index}.motif`)}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Supplier */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-supplier" className="text-xs font-semibold text-foreground/80">
                {t("payments.supplier")}
              </Label>
              <div className="relative group">
                <Building2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <select
                  id="edit-supplier"
                  {...register("supplier")}
                  className="w-full appearance-none pl-9 pr-9 h-10 rounded-xl border border-border/60 bg-background text-sm focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none transition-all cursor-pointer"
                >
                  <option value="">None / No Supplier (Optional)</option>
                  {suppliers?.map((s: any) => (
                    <option key={s._id} value={s._id}>
                      {s.name} — {s.matriculeFiscale}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              </div>
            </div>

            {/* Reference & Amount Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="edit-reference" className="text-xs font-semibold text-foreground/80">
                  {t("payments.reference")}
                </Label>
                <Input
                  id="edit-reference"
                  placeholder="e.g. VIR-2026-001"
                  className="h-10 rounded-xl bg-background border-border/60 font-mono text-sm"
                  {...register("reference")}
                />
                {errors.reference && <p className="text-xs text-destructive">{errors.reference.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-amount" className="text-xs font-semibold text-foreground/80">
                  {t("payments.amount")}{" "}
                  {paymentType === "virement" && virementType === "multiple" && (
                    <span className="text-[10px] text-indigo-600 font-normal">(Auto-sum)</span>
                  )}
                </Label>
                <div className="relative">
                  <Input
                    id="edit-amount"
                    type="number"
                    step="0.001"
                    placeholder="0.000"
                    readOnly={paymentType === "virement" && virementType === "multiple"}
                    className={`h-10 pr-12 rounded-xl bg-background border-border/60 font-mono text-sm ${
                      paymentType === "virement" && virementType === "multiple" ? "bg-muted/50 font-semibold" : ""
                    }`}
                    {...register("amount")}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-muted-foreground">
                    TND
                  </span>
                </div>
                {errors.amount && <p className="text-xs text-destructive">{errors.amount.message}</p>}
              </div>
            </div>

            {/* Issue Date + Due Date / Bank balanced grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="edit-date" className="text-xs font-semibold text-foreground/80">
                  {t("payments.date")}
                </Label>
                <Input
                  id="edit-date"
                  type="date"
                  className="h-10 rounded-xl bg-background border-border/60 text-sm"
                  {...register("date")}
                />
                {errors.date && <p className="text-xs text-destructive">{errors.date.message}</p>}
              </div>

              {paymentType === "traite" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="edit-dueDate" className="text-xs font-semibold text-foreground/80">
                    {t("payments.dueDate")}
                  </Label>
                  <Input
                    id="edit-dueDate"
                    type="date"
                    className="h-10 rounded-xl bg-background border-border/60 text-sm"
                    {...register("dueDate")}
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor="edit-bank" className="text-xs font-semibold text-foreground/80">
                    {t("payments.bank")}
                  </Label>
                  <Input
                    id="edit-bank"
                    placeholder="e.g. BNA, STB, BIAT..."
                    className="h-10 rounded-xl bg-background border-border/60 text-sm"
                    {...register("bank")}
                  />
                </div>
              )}
            </div>

            {/* Bank row when Traite is selected */}
            {paymentType === "traite" && (
              <div className="space-y-1.5">
                <Label htmlFor="edit-bank" className="text-xs font-semibold text-foreground/80">
                  {t("payments.bank")}
                </Label>
                <Input
                  id="edit-bank"
                  placeholder="e.g. BNA, STB, BIAT..."
                  className="h-10 rounded-xl bg-background border-border/60 text-sm"
                  {...register("bank")}
                />
              </div>
            )}
          </div>

          {/* Clean Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-border/50 bg-muted/15">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
              className="h-10 px-4 rounded-xl text-sm font-medium"
            >
              {t("payments.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="h-10 px-5 rounded-xl shadow-sm shadow-primary/20 hover:shadow-md hover:shadow-primary/25 transition-all font-semibold text-sm"
            >
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {loading ? t("payments.updating") : t("payments.updateButton")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
