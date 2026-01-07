"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { useUploadInvoice, useSuppliers, useOCR } from "@/hooks/use-invoices"
import { useSites } from "@/hooks/use-sites"
import { useAuth } from "@/lib/auth-context"
import { CreateSiteDialog } from "@/components/create-site-dialog"
import { CreateSupplierDialog } from "@/components/create-supplier-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "react-hot-toast"
import { Upload, X, Building2, Calculator, FileText, Plus, Sparkles, Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { Label } from "@/components/ui/label"
import { useTranslation } from "react-i18next"

const invoiceSchema = z.object({
  supplier: z.string().min(1, "Please select a supplier"),
  invoiceDate: z.string().min(1, "Date is required"),
  amount: z.string().min(1, "Amount is required"),
  supplierReference: z.string().min(1, "Reference is required"),
  site: z.string().optional(),
  // Tej / RS Fields
  vatRate: z.string().default("19"),
  preTaxAmount: z.string().min(1, "HT Amount is required"),
  vatAmount: z.string().optional(),
  rsRate: z.string().default("1.0"),
  rsAmount: z.string().optional(),
  netPayable: z.string().optional(),
})

type InvoiceFormValues = z.infer<typeof invoiceSchema>

export default function NewInvoicePage() {
  const { user, loading } = useAuth()
  const [preview, setPreview] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const { mutate: upload, isPending } = useUploadInvoice()
  const { data: suppliers } = useSuppliers()
  const { data: sites } = useSites()
  const { mutate: runOCR, isPending: isScanning } = useOCR()
  const router = useRouter()
  const { t } = useTranslation()

  useEffect(() => {
    if (!loading && user?.role !== "accountant") {
      router.push("/invoices/all")
    }
  }, [user, loading, router])

  if (loading || user?.role !== "accountant") return null

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      vatRate: "19",
      rsRate: "1.0",
    },
  })

  // Basic Auto-calculation logic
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
      // RS Amount
      setValue("rsAmount", calculatedRs.toFixed(3))

      // Net Payable = TTC - RS
      setValue("netPayable", (ttc - calculatedRs).toFixed(3))

      // Also update the main "Amount" field (Total TTC)
      setValue("amount", ttc.toFixed(3))
    }
  }, [preTaxAmount, vatRate, rsRate, setValue])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
      const reader = new FileReader()
      reader.onloadend = () => setPreview(reader.result as string)
      reader.readAsDataURL(selectedFile)
    }
  }

  const handleOCR = () => {
    if (!file) return

    const formData = new FormData()
    formData.append("file", file)

    runOCR(formData, {
      onSuccess: (data: any) => {
        toast.success("Invoice scanned successfully!")

        // Map data to form fields
        if (data.amount) setValue("preTaxAmount", data.amount)
        if (data.reference) setValue("supplierReference", data.reference)
        if (data.date) {
          // Try to normalize date format for <input type="date">
          const parts = data.date.split(/[\/\-]/)
          if (parts.length === 3) {
            const formattedDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
            setValue("invoiceDate", formattedDate)
          }
        }

        // Try to find supplier by name or matricule fiscale
        if (data.matriculeFiscale || data.supplierName) {
          const matched = suppliers?.find((s: any) =>
            (data.matriculeFiscale && s.matriculeFiscale === data.matriculeFiscale) ||
            (data.supplierName && s.name.toLowerCase().includes(data.supplierName.toLowerCase()))
          )
          if (matched) {
            setValue("supplier", matched.id || matched._id)
            toast.success(`Matched supplier: ${matched.name}`)
          }
        }
      },
      onError: (error: any) => {
        toast.error("Scanning failed. Please enter details manually.")
        console.error("OCR Error:", error)
      }
    })
  }

  const onSubmit = (values: InvoiceFormValues) => {
    const formData = new FormData()
    if (file) {
      formData.append("file", file)
    }

    Object.entries(values).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        formData.append(key, value.toString())
      }
    })

    upload(formData, {
      onSuccess: () => {
        toast.success("Invoice created successfully!")
        router.push("/invoices")
      },
      onError: (error: any) => {
        toast.error(error.response?.data?.message || "Failed to create invoice")
      },
    })
  }

  const selectedSupplierId = watch("supplier")
  const selectedSupplier = suppliers?.find((s: any) => s.id === selectedSupplierId || s._id === selectedSupplierId)

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight text-balance">{t('invoices.new.title')}</h1>
        <p className="text-base text-muted-foreground text-pretty">{t('invoices.new.subtitle')}</p>
      </div>

      <Card className="border-border/50 shadow-lg">
        <CardHeader className="space-y-1 pb-6">
          <CardTitle className="text-2xl font-bold">{t('invoices.new.cardTitle')}</CardTitle>
          <CardDescription className="text-base">{t('invoices.new.cardDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* General Info */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" /> {t('invoices.new.generalInfo')}
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-semibold">{t('invoices.new.supplier')}</Label>
                    <CreateSupplierDialog
                      onSuccess={(newSupplier) => setValue("supplier", newSupplier.id || newSupplier._id)}
                      trigger={
                        <Button type="button" variant="ghost" size="sm" className="h-7 text-xs text-primary hover:text-primary hover:bg-primary/10 rounded-lg px-2">
                          <Plus className="h-3 w-3 mr-1" /> {t('invoices.new.newSupplier')}
                        </Button>
                      }
                    />
                  </div>
                  <div className="relative group">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                    <select
                      {...register("supplier")}
                      className="w-full pl-10 rounded-xl border border-border/50 bg-background/50 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none cursor-pointer"
                    >
                      <option value="">{t('invoices.new.selectSupplier')}</option>
                      {suppliers?.map((s: any, idx: number) => (
                        <option key={s.id || s._id || idx} value={s.id || s._id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>
                  {errors.supplier && <p className="text-xs text-destructive">{errors.supplier.message}</p>}
                </div>

                {selectedSupplier && (
                  <div className="p-3 bg-accent/20 rounded-xl space-y-1">
                    <Label className="text-xs text-muted-foreground">Matricule Fiscale</Label>
                    <p className="font-mono text-sm font-medium">{selectedSupplier.matriculeFiscale || "N/A"}</p>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-semibold">{t('invoices.new.site')}</Label>
                    <CreateSiteDialog
                      onSuccess={(newSite) => setValue("site", newSite._id)}
                      trigger={
                        <Button type="button" variant="ghost" size="sm" className="h-7 text-xs text-primary hover:text-primary hover:bg-primary/10 rounded-lg px-2">
                          <Plus className="h-3 w-3 mr-1" /> {t('invoices.new.newSite')}
                        </Button>
                      }
                    />
                  </div>
                  <div className="relative group">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                    <select
                      {...register("site")}
                      className="w-full pl-10 rounded-xl border border-border/50 bg-background/50 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none cursor-pointer"
                    >
                      <option value="">{t('invoices.new.selectSite')}</option>
                      {sites?.map((s: any) => (
                        <option key={s._id} value={s._id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>{t('invoices.new.reference')}</Label>
                  <Input {...register("supplierReference")} placeholder="INV-202X-..." className="rounded-xl bg-background/50" />
                  {errors.supplierReference && <p className="text-xs text-destructive">{errors.supplierReference.message}</p>}
                </div>
                <div className="space-y-2">
                  <Label>{t('invoices.new.invDate')}</Label>
                  <Input type="date" {...register("invoiceDate")} className="rounded-xl bg-background/50" />
                  {errors.invoiceDate && <p className="text-xs text-destructive">{errors.invoiceDate.message}</p>}
                </div>
              </div>

              {/* RS calculation Info */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <Calculator className="h-5 w-5 text-primary" /> {t('invoices.new.financial')}
                </h3>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{t('invoices.new.ht')}</Label>
                    <Input type="number" step="0.001" {...register("preTaxAmount")} className="rounded-xl bg-background/50" />
                    {errors.preTaxAmount && <p className="text-xs text-destructive">{errors.preTaxAmount.message}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label>{t('invoices.new.vatRate')}</Label>
                    <Input type="number" step="0.1" {...register("vatRate")} className="rounded-xl bg-background/50" />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('invoices.new.vatAmount')}</Label>
                    <Input type="number" step="0.001" {...register("vatAmount")} className="rounded-xl bg-background/50" readOnly />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('invoices.new.totalTtc')}</Label>
                    <Input type="number" step="0.001" {...register("amount")} className="rounded-xl bg-accent/10 border-primary/20" readOnly />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{t('invoices.new.rsRate')}</Label>
                    <Input type="number" step="0.1" {...register("rsRate")} className="rounded-xl bg-background/50" />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('invoices.new.rsAmount')}</Label>
                    <Input type="number" step="0.001" {...register("rsAmount")} className="rounded-xl bg-background/50" readOnly />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-primary font-bold">{t('invoices.new.netPayable')}</Label>
                  <Input type="number" step="0.001" {...register("netPayable")} className="rounded-xl bg-primary/5 border-primary/30 font-bold" readOnly />
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-6 border-t border-border/50">
              <label className="text-sm font-semibold text-foreground flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                {t('invoices.new.document')}
              </label>
              {!preview ? (
                <div className="border-2 border-dashed border-border/50 rounded-2xl p-8 text-center space-y-4 hover:bg-accent/30 hover:border-primary/30 transition-all cursor-pointer relative group">
                  <Input
                    type="file"
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    onChange={handleFileChange}
                    accept="image/*,application/pdf"
                  />
                  <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Upload className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-foreground">{t('invoices.new.uploadPlaceholder')}</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="flex-1 h-10 rounded-xl border-primary/20 hover:bg-primary/5 text-primary gap-2"
                      onClick={handleOCR}
                      disabled={isScanning}
                    >
                      {isScanning ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          {t('invoices.new.scanning')}
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          {t('invoices.new.scan')}
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-10 px-3 rounded-xl hover:bg-destructive/10 text-destructive gap-2"
                      onClick={() => {
                        setPreview(null)
                        setFile(null)
                      }}
                    >
                      <X className="h-4 w-4" />
                      {t('invoices.new.remove')}
                    </Button>
                  </div>
                  <div className="relative rounded-2xl overflow-hidden border border-border/50 shadow-md">
                    {file?.type?.includes("pdf") ? (
                      <div className="p-12 flex flex-col items-center gap-3 bg-gradient-to-br from-accent/20 to-accent/5">
                        <div className="p-4 rounded-2xl bg-primary/10">
                          <FileText className="h-12 w-12 text-primary" />
                        </div>
                        <p className="text-sm font-semibold">{file.name}</p>
                      </div>
                    ) : (
                      <img
                        src={preview || "/placeholder.svg"}
                        alt="Invoice preview"
                        className="w-full h-auto max-h-[500px] object-contain bg-accent/10"
                      />
                    )}
                  </div>
                </div>
              )}
            </div>

            <Button
              type="submit"
              className="w-full h-12 rounded-xl bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary text-primary-foreground font-semibold shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all duration-200"
              disabled={isPending}
            >
              {isPending ? (
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin"></div>
                  <span>{t('invoices.new.submitting')}</span>
                </div>
              ) : (
                t('invoices.new.submit')
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div >
  )
}
