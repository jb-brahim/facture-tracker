"use client"

import { useState, useEffect } from "react"
import { useForm, useFieldArray } from "react-hook-form"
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
import { CreditCard, Plus, Loader2, Building2, Send, Trash2, User, Landmark, FileText } from "lucide-react"
import api from "@/lib/api"
import { useSuppliers } from "@/hooks/use-invoices"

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
    setValue,
    control,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      type: "cheque",
      virementType: "simple",
      transfers: [{ beneficiaryName: "", rib: "", amount: undefined, motif: "" }],
    },
  })

  const { fields, append, remove } = useFieldArray({
    control,
    name: "transfers",
  })

  const paymentType = watch("type")
  const virementType = watch("virementType")
  const transfers = watch("transfers")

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
      // Clean up payload based on payment type
      const payload = { ...data }
      if (!payload.supplier) {
        delete payload.supplier
      }
      if (payload.type !== "virement") {
        delete payload.virementType
        delete payload.transfers
      } else if (payload.virementType === "simple" && payload.transfers && payload.transfers.length > 1) {
        payload.transfers = [payload.transfers[0]]
      }

      await api.post("/payments", payload)
      toast.success(t("payments.createButton") + " ✓")
      queryClient.invalidateQueries({ queryKey: ["payments"] })
      setOpen(false)
      reset({
        type: "cheque",
        virementType: "simple",
        transfers: [{ beneficiaryName: "", rib: "", amount: undefined, motif: "" }],
      })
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
      <DialogContent className={`sm:max-w-[${paymentType === "virement" ? "620px" : "480px"}] max-h-[90vh] overflow-y-auto rounded-3xl border-border/50 transition-all`}>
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
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: "cheque", label: t("payments.cheque"), icon: CreditCard },
                { key: "traite", label: t("payments.traite"), icon: CreditCard },
                { key: "virement", label: t("payments.virement"), icon: Send },
              ].map(({ key, label, icon: Icon }) => (
                <label
                  key={key}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 p-3 rounded-xl border-2 cursor-pointer transition-all font-medium text-xs sm:text-sm text-center ${
                    paymentType === key
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border/50 bg-background/50 hover:border-primary/30 text-muted-foreground"
                  }`}
                >
                  <input type="radio" value={key} {...register("type")} className="sr-only" />
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Virement Mode Sub-Toggle (Simple vs Multiple) */}
          {paymentType === "virement" && (
            <div className="p-3 rounded-2xl bg-indigo-500/5 border border-indigo-500/20 space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-indigo-900 dark:text-indigo-300">
                  {t("payments.virementMode")}
                </Label>
                <div className="flex gap-2">
                  {[
                    { key: "simple", label: t("payments.virementSimple") },
                    { key: "multiple", label: t("payments.virementMultiple") },
                  ].map(({ key, label }) => (
                    <label
                      key={key}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                        virementType === key
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "bg-background/80 text-muted-foreground hover:text-foreground border border-border/50"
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
                /* Simple Virement Fields */
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t("payments.beneficiaryName")}</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        placeholder="e.g. Jean Dupont"
                        className="pl-9 h-9 text-xs rounded-xl bg-background border-border/50"
                        {...register(`transfers.0.beneficiaryName`)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">{t("payments.rib")}</Label>
                    <div className="relative">
                      <Landmark className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        placeholder="20 digits RIB"
                        className="pl-9 h-9 text-xs rounded-xl bg-background border-border/50 font-mono"
                        {...register(`transfers.0.rib`)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs">{t("payments.motif")}</Label>
                    <div className="relative">
                      <FileText className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        placeholder="Reason / Motif for transfer"
                        className="pl-9 h-9 text-xs rounded-xl bg-background border-border/50"
                        {...register(`transfers.0.motif`)}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                /* Multiple Virement Fields List */
                <div className="space-y-3 pt-1">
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
                      className="p-3 rounded-xl bg-background/80 border border-border/60 space-y-2 relative group"
                    >
                      <div className="flex items-center justify-between border-b border-border/40 pb-1.5">
                        <span className="text-[11px] font-bold text-indigo-600">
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
          <div className="space-y-2">
            <Label htmlFor="supplier">{t("payments.supplier")}</Label>
            <div className="relative group">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
              <select
                id="supplier"
                {...register("supplier")}
                className="w-full pl-10 pr-4 h-10 rounded-xl border border-border/50 bg-background/50 text-sm focus:border-primary focus:outline-none transition-all"
              >
                <option value="">-- None / No Supplier (Optional) --</option>
                {suppliers?.map((s: any) => (
                  <option key={s._id} value={s._id}>
                    {s.name} — {s.matriculeFiscale}
                  </option>
                ))}
              </select>
            </div>
            {errors.supplier && <p className="text-xs text-destructive">{errors.supplier.message}</p>}
          </div>

          {/* Reference & Amount Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Reference */}
            <div className="space-y-2">
              <Label htmlFor="reference">{t("payments.reference")}</Label>
              <Input
                id="reference"
                placeholder={paymentType === "virement" ? "e.g. VIR-2025-001" : "e.g. CHQ-2025-001"}
                className="rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all"
                {...register("reference")}
              />
              {errors.reference && <p className="text-xs text-destructive">{errors.reference.message}</p>}
            </div>

            {/* Amount */}
            <div className="space-y-2">
              <Label htmlFor="amount">
                {t("payments.amount")}{" "}
                {paymentType === "virement" && virementType === "multiple" && (
                  <span className="text-[10px] text-indigo-600 font-normal">(Sum of transfers)</span>
                )}
              </Label>
              <Input
                id="amount"
                type="number"
                step="0.001"
                placeholder="10000.000"
                readOnly={paymentType === "virement" && virementType === "multiple"}
                className={`rounded-xl bg-background/50 border-border/50 focus:border-primary transition-all ${
                  paymentType === "virement" && virementType === "multiple" ? "bg-accent/40 font-bold" : ""
                }`}
                {...register("amount")}
              />
              {errors.amount && <p className="text-xs text-destructive">{errors.amount.message}</p>}
            </div>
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
