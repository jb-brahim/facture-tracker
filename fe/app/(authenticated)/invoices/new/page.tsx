"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useForm, useFieldArray } from "react-hook-form"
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
import { Upload, X, Building2, Calculator, FileText, Plus, Sparkles, Loader2, Trash2, Zap, History, TrendingUp, Search, Check, ChevronsUpDown } from "lucide-react"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { useRouter } from "next/navigation"
import { Label } from "@/components/ui/label"
import { useTranslation } from "react-i18next"

const vatDetailSchema = z.object({
  base: z.string().min(1, "Base is required"),
  rate: z.string().min(1, "Rate is required"),
  amount: z.string().optional(),
})

const invoiceSchema = z.object({
  supplier: z.string().min(1, "Please select a supplier"),
  invoiceDate: z.string().min(1, "Date is required"),
  amount: z.string().min(1, "Amount is required"),
  supplierReference: z.string().min(1, "Reference is required"),
  site: z.string().optional(),
  // Multiple VAT support
  vatDetails: z.array(vatDetailSchema).min(1, "At least one VAT row is required"),
  timbre: z.string().default("1.000"),
  // RS Fields
  rsRate: z.string().default("1.0"),
  rsAmount: z.string().optional(),
  netPayable: z.string().optional(),
  // Backward compatibility sums
  preTaxAmount: z.string().optional(),
  vatAmount: z.string().optional(),
  vatRate: z.string().optional(),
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

  // Supplier Selection Logic
  const [open, setOpen] = useState(false)
  const [searchValue, setSearchValue] = useState("")
  const [fiscalSearch, setFiscalSearch] = useState("")
  const [showSuggestions, setShowSuggestions] = useState(false)
  // Compute recent/top suppliers
  const { topSuppliers, lastSupplier } = suppliers ? {
    topSuppliers: [...suppliers].sort((a: any, b: any) => (b.invoiceCount || 0) - (a.invoiceCount || 0)).slice(0, 3),
    lastSupplier: [...suppliers].sort((a: any, b: any) => new Date(b.lastUsedAt || 0).getTime() - new Date(a.lastUsedAt || 0).getTime())[0]
  } : { topSuppliers: [], lastSupplier: null }

  if (loading || user?.role !== "accountant") return null

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    control,
    getValues,
    formState: { errors },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      vatDetails: [{ base: "", rate: "19", amount: "" }],
      timbre: "1.000",
      rsRate: "1.0",
    },
  })

  const { fields, append, remove } = useFieldArray({
    control,
    name: "vatDetails",
  })

  // Auto-calculation logic for multiple VAT rows
  const vatDetails = watch("vatDetails")
  const rsRate = watch("rsRate")
  const timbre = watch("timbre")

  // Shared calculation logic
  const calculateTotals = (currentVatDetails: any[], currentRsRate: string, currentTimbre: string) => {
    let totalHT = 0
    let totalVAT = 0
    const stamp = parseFloat(currentTimbre) || 0

    currentVatDetails.forEach((detail) => {
      const base = parseFloat(detail.base) || 0
      const amount = parseFloat(detail.amount) || 0
      totalHT += base
      totalVAT += amount
    })

    const totalTTC = totalHT + totalVAT + stamp
    const rsPercent = parseFloat(currentRsRate) || 0
    const calculatedRs = (totalHT * rsPercent) / 100
    const netPayable = totalTTC - calculatedRs

    setValue("preTaxAmount", totalHT.toFixed(3))
    setValue("vatAmount", totalVAT.toFixed(3))
    setValue("amount", totalTTC.toFixed(3))
    setValue("rsAmount", calculatedRs.toFixed(3))
    setValue("netPayable", netPayable.toFixed(3))
  }

  useEffect(() => {
    // Recalculate row amounts first if needed (kept from original logic)
    const updatedVatDetails = vatDetails.map((detail, index) => {
      const base = parseFloat(detail.base) || 0
      const rate = parseFloat(detail.rate) || 0
      const amount = (base * rate) / 100

      // Update amount if changed
      if (detail.amount !== amount.toFixed(3)) {
        setValue(`vatDetails.${index}.amount`, amount.toFixed(3))
        return { ...detail, amount: amount.toFixed(3) }
      }
      return detail
    })

    calculateTotals(updatedVatDetails, rsRate, timbre)
  }, [vatDetails, rsRate, timbre, setValue])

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

        // Handle OCR multiple VAT if available in OCR data (assuming single for now, but putting it in the array)
        if (data.amount) {
          setValue("vatDetails", [{ base: data.amount, rate: "19", amount: (parseFloat(data.amount) * 0.19).toFixed(3) }])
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
        if (key === "vatDetails") {
          formData.append(key, JSON.stringify(value))
        } else {
          formData.append(key, value.toString())
        }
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

  const handleSelectSupplier = (supplierId: string) => {
    setValue("supplier", supplierId)
    setOpen(false)
    setSearchValue("")
    setFiscalSearch("")
    setShowSuggestions(false)
  }

  const filteredSuppliers = suppliers?.filter((s: any) =>
    s.matriculeFiscale.includes(fiscalSearch) && s.matriculeFiscale !== selectedSupplier?.matriculeFiscale
  )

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
                  {/* Quick Select Section */}
                  {(topSuppliers.length > 0 || lastSupplier) && (
                    <div className="bg-accent/10 rounded-xl p-3 space-y-2 border border-border/50">
                      <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        <Zap className="h-3 w-3 text-amber-500" /> {t('invoices.new.quickAccess')}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {lastSupplier && (
                          <div
                            onClick={() => handleSelectSupplier(lastSupplier.id || lastSupplier._id)}
                            className="cursor-pointer group flex items-center gap-2 bg-background border border-border/50 hover:border-primary/50 hover:bg-primary/5 rounded-lg px-2.5 py-1.5 transition-all"
                          >
                            <div className="h-6 w-6 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                              <History className="h-3 w-3" />
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[10px] text-muted-foreground font-medium uppercase">{t('invoices.new.lastUsed')}</span>
                              <span className="text-xs font-bold text-foreground group-hover:text-primary truncate max-w-[100px]">{lastSupplier.name}</span>
                            </div>
                          </div>
                        )}
                        {topSuppliers.map((s: any) => (
                          <div
                            key={s.id || s._id}
                            onClick={() => handleSelectSupplier(s.id || s._id)}
                            className="cursor-pointer group flex items-center gap-2 bg-background border border-border/50 hover:border-primary/50 hover:bg-primary/5 rounded-lg px-2.5 py-1.5 transition-all"
                          >
                            <div className="h-6 w-6 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                              <TrendingUp className="h-3 w-3" />
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[10px] text-muted-foreground font-medium uppercase">{t('invoices.new.frequent')}</span>
                              <span className="text-xs font-bold text-foreground group-hover:text-primary truncate max-w-[100px]">{s.name}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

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

                  <Popover open={open} onOpenChange={setOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={open}
                        className="w-full justify-between h-12 rounded-xl bg-background/50 border-border/50 hover:bg-accent/10 hover:text-accent-foreground items-center px-4"
                      >
                        <div className="flex flex-col items-start gap-0.5 overflow-hidden">
                          {selectedSupplier ? (
                            <>
                              <span className="font-semibold text-sm truncate w-full text-left">{selectedSupplier.name}</span>
                              <span className="text-[10px] text-muted-foreground font-mono">{selectedSupplier.matriculeFiscale}</span>
                            </>
                          ) : (
                            <span className="text-muted-foreground">{t('invoices.new.selectSupplier')}</span>
                          )}
                        </div>
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[400px] p-0" align="start" side="bottom" avoidCollisions={false}>
                      <Command shouldFilter={false}>
                        <CommandInput placeholder={t('invoices.new.searchPlaceholder')} value={searchValue} onValueChange={setSearchValue} />
                        <CommandList>
                          <CommandEmpty>{t('invoices.new.noSupplierFound')}</CommandEmpty>

                          {/* Quick Access Group - Always Visible (filtered by search if exists) */}
                          {(lastSupplier || topSuppliers.length > 0) && (
                            <CommandGroup heading={t('invoices.new.quickAccess')}>
                              {lastSupplier && (
                                (!searchValue || lastSupplier.name.toLowerCase().includes(searchValue.toLowerCase()) || lastSupplier.matriculeFiscale.includes(searchValue)) && (
                                  <CommandItem
                                    value={`${lastSupplier.name} ${lastSupplier.matriculeFiscale} last used`}
                                    onSelect={() => {
                                      setValue("supplier", lastSupplier.id || lastSupplier._id)
                                      setOpen(false)
                                      setSearchValue("")
                                    }}
                                    className="cursor-pointer"
                                  >
                                    <History className="mr-2 h-4 w-4 text-blue-500" />
                                    <div className="flex flex-col">
                                      <span className="font-medium">{lastSupplier.name}</span>
                                      <span className="text-xs text-muted-foreground">{t('invoices.new.lastUsed')}</span>
                                    </div>
                                    <Check
                                      className={cn(
                                        "ml-auto h-4 w-4",
                                        selectedSupplierId === (lastSupplier.id || lastSupplier._id) ? "opacity-100" : "opacity-0"
                                      )}
                                    />
                                  </CommandItem>
                                )
                              )}
                              {topSuppliers.map((s: any) => {
                                // Avoid duplicate if last supplier is also in top 3
                                if (lastSupplier && (s.id || s._id) === (lastSupplier.id || lastSupplier._id)) return null;
                                if (searchValue && !s.name.toLowerCase().includes(searchValue.toLowerCase()) && !s.matriculeFiscale.includes(searchValue)) return null;

                                return (
                                  <CommandItem
                                    key={`top-${s.id || s._id}`}
                                    value={`${s.name} ${s.matriculeFiscale} frequent`}
                                    onSelect={() => {
                                      setValue("supplier", s.id || s._id)
                                      setOpen(false)
                                      setSearchValue("")
                                    }}
                                    className="cursor-pointer"
                                  >
                                    <TrendingUp className="mr-2 h-4 w-4 text-amber-500" />
                                    <div className="flex flex-col">
                                      <span className="font-medium">{s.name}</span>
                                      <span className="text-xs text-muted-foreground">{t('invoices.new.frequent')}</span>
                                    </div>
                                    <Check
                                      className={cn(
                                        "ml-auto h-4 w-4",
                                        selectedSupplierId === (s.id || s._id) ? "opacity-100" : "opacity-0"
                                      )}
                                    />
                                  </CommandItem>
                                )
                              })}
                            </CommandGroup>
                          )}

                          {/* All Suppliers Group - Only Visible When Searching */}
                          {searchValue && (
                            <>
                              <CommandSeparator />
                              <CommandGroup heading={t('invoices.new.allSuppliers')}>
                                {suppliers?.filter((s: any) => s.name.toLowerCase().includes(searchValue.toLowerCase()) || s.matriculeFiscale.includes(searchValue)).map((s: any) => (
                                  <CommandItem
                                    key={s.id || s._id}
                                    value={`${s.name} ${s.matriculeFiscale}`}
                                    onSelect={() => {
                                      setValue("supplier", s.id || s._id)
                                      setOpen(false)
                                      setSearchValue("")
                                    }}
                                    className="cursor-pointer"
                                  >
                                    <Building2 className="mr-2 h-4 w-4 opacity-50" />
                                    <div className="flex flex-col">
                                      <span className="font-medium">{s.name}</span>
                                      {s.matriculeFiscale && <span className="text-xs text-muted-foreground font-mono">{s.matriculeFiscale}</span>}
                                    </div>
                                    <Check
                                      className={cn(
                                        "ml-auto h-4 w-4",
                                        selectedSupplierId === (s.id || s._id) ? "opacity-100" : "opacity-0"
                                      )}
                                    />
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </>
                          )}
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>

                  {errors.supplier && <p className="text-xs text-destructive">{errors.supplier.message}</p>}
                </div>

                {selectedSupplier && (
                  <div className="p-3 bg-accent/20 rounded-xl space-y-1">
                    <Label className="text-xs text-muted-foreground">{t('suppliers.fiscalId')}</Label>
                    <p className="font-mono text-sm font-medium">{selectedSupplier.matriculeFiscale || "N/A"}</p>
                  </div>
                )}

                {/* Fiscal ID Search */}
                <div className="space-y-2 relative">
                  <Label className="text-xs font-semibold text-muted-foreground">{t('invoices.new.findByFiscalId')}</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder={t('invoices.new.typeToSearch')}
                      value={fiscalSearch}
                      onChange={(e) => {
                        setFiscalSearch(e.target.value)
                        setShowSuggestions(true)
                      }}
                      onFocus={() => setShowSuggestions(true)}
                      className="pl-9 h-9 text-sm rounded-xl bg-background/50"
                    />
                  </div>
                  {showSuggestions && fiscalSearch && filteredSuppliers?.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-background border border-border rounded-xl shadow-xl max-h-48 overflow-y-auto">
                      {filteredSuppliers.map((s: any) => (
                        <div
                          key={s.id || s._id}
                          onClick={() => handleSelectSupplier(s.id || s._id)}
                          className="px-3 py-2 hover:bg-accent cursor-pointer flex justify-between items-center text-sm"
                        >
                          <span className="font-medium">{s.name}</span>
                          <span className="font-mono text-xs text-muted-foreground">{s.matriculeFiscale}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-semibold">{t('invoices.new.site')}</Label>
                    <CreateSiteDialog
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
                  <Input {...register("supplierReference")} placeholder="INV-202X-..." className="rounded-xl bg-background/50" autoComplete="off" />
                  {errors.supplierReference && <p className="text-xs text-destructive">{errors.supplierReference.message}</p>}
                </div>
                <div className="space-y-2">
                  <Label>{t('invoices.new.invDate')}</Label>
                  <Input type="date" {...register("invoiceDate")} className="rounded-xl bg-background/50" />
                  {errors.invoiceDate && <p className="text-xs text-destructive">{errors.invoiceDate.message}</p>}
                </div>
              </div>

              {/* Financial calculations Info */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <Calculator className="h-5 w-5 text-primary" /> {t('invoices.new.financial')}
                </h3>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-semibold">{t('invoices.new.vatBreakdown')}</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-primary hover:text-primary hover:bg-primary/10 rounded-lg px-2"
                      onClick={() => append({ base: "", rate: "19", amount: "" })}
                    >
                      <Plus className="h-3 w-3 mr-1" /> {t('invoices.new.addRow')}
                    </Button>
                  </div>

                  {fields.map((field, index) => (
                    <div key={field.id} className="grid grid-cols-12 gap-2 items-end bg-accent/10 p-3 rounded-xl relative group">
                      <div className="col-span-4 space-y-1.5">
                        <Label className="text-[10px] uppercase font-bold text-muted-foreground">{t('invoices.new.ht')}</Label>
                        <Input
                          type="text"
                          inputMode="numeric"
                          value={watch(`vatDetails.${index}.base` as const)}
                          onChange={(e) => {
                            // Strip all non-numeric characters
                            const rawValue = e.target.value.replace(/\D/g, "")

                            // Parse as integer (handle empty string as 0)
                            const intValue = parseInt(rawValue, 10) || 0

                            // Convert to decimal (divide by 1000)
                            const floatValue = intValue / 1000

                            // Format key logic: ensure 3 decimal places
                            const formattedValue = floatValue.toFixed(3)

                            // Update form value
                            setValue(`vatDetails.${index}.base`, formattedValue)

                            // Recalculate Row VAT immediately
                            const rate = parseFloat(getValues(`vatDetails.${index}.rate`)) || 0
                            const vatAmount = (floatValue * rate) / 100
                            setValue(`vatDetails.${index}.amount`, vatAmount.toFixed(3))

                            // Recalculate ALL totals immediately (Synchronous Update)
                            const currentVatDetails = getValues("vatDetails")
                            // Manually update the current index in this temporary copy because getValues might still have old state
                            // Actually wait, setValue usually updates synchronous for check? 
                            // To be safe, we perform the update in the copy logic:
                            currentVatDetails[index] = {
                              ...currentVatDetails[index],
                              base: formattedValue,
                              amount: vatAmount.toFixed(3)
                            }
                            calculateTotals(currentVatDetails, getValues("rsRate"), getValues("timbre"))
                          }}
                          className="h-9 rounded-lg bg-background/50 text-sm font-mono tracking-wide"
                          placeholder="0.000"
                        />
                      </div>
                      <div className="col-span-3 space-y-1.5">
                        <Label className="text-[10px] uppercase font-bold text-muted-foreground">{t('invoices.new.rate')}</Label>
                        <select
                          {...register(`vatDetails.${index}.rate` as const)}
                          className="w-full h-9 rounded-lg border border-border/50 bg-background/50 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all appearance-none cursor-pointer"
                        >
                          <option value="19">19%</option>
                          <option value="13">13%</option>
                          <option value="7">7%</option>
                          <option value="0">0%</option>
                        </select>
                      </div>
                      <div className="col-span-4 space-y-1.5">
                        <Label className="text-[10px] uppercase font-bold text-muted-foreground">{t('invoices.new.vatAmountCol')}</Label>
                        <Input
                          type="number"
                          step="0.001"
                          {...register(`vatDetails.${index}.amount` as const)}
                          className="h-9 rounded-lg bg-background/20 text-sm font-medium"
                          readOnly
                        />
                      </div>
                      <div className="col-span-1 pb-1">
                        {fields.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg"
                            onClick={() => remove(index)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  {errors.vatDetails && <p className="text-xs text-destructive">{errors.vatDetails.message}</p>}
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border/50">
                  <div className="space-y-2">
                    <Label className="text-xs uppercase font-bold text-muted-foreground">{t('invoices.new.totalHt')}</Label>
                    <Input type="number" step="0.001" {...register("preTaxAmount")} className="rounded-xl bg-background/20 font-medium" readOnly />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs uppercase font-bold text-muted-foreground">{t('invoices.new.totalVat')}</Label>
                    <Input type="number" step="0.001" {...register("vatAmount")} className="rounded-xl bg-background/20 font-medium" readOnly />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs uppercase font-bold text-muted-foreground">{t('invoices.new.timbre')}</Label>
                    <Input type="number" step="0.001" {...register("timbre")} className="rounded-xl bg-background/50" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-primary font-bold">{t('invoices.new.totalTtc')}</Label>
                    <Input type="number" step="0.001" {...register("amount")} className="rounded-xl bg-accent/20 border-primary/30 font-bold text-lg" readOnly />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs uppercase font-bold text-muted-foreground">{t('invoices.new.rsRate')}</Label>
                    <Input type="number" step="0.1" {...register("rsRate")} className="rounded-xl bg-background/50 h-9" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs uppercase font-bold text-muted-foreground">{t('invoices.new.rsAmount')}</Label>
                    <Input type="number" step="0.001" {...register("rsAmount")} className="rounded-xl bg-background/20 font-medium h-9 text-xs" readOnly />
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-border/50">
                  <Label className="text-muted-foreground text-xs uppercase font-bold">{t('invoices.new.netPayable')}</Label>
                  <Input type="number" step="0.001" {...register("netPayable")} className="rounded-xl bg-accent/10 border-border/50 font-bold" readOnly />
                </div>

                <div className="space-y-2 pt-4 bg-primary/5 p-4 rounded-2xl border border-primary/20">
                  <Label className="text-primary font-extrabold text-sm uppercase tracking-wider">{t('invoices.new.totalTtc')}</Label>
                  <Input type="number" step="0.001" {...register("amount")} className="rounded-xl bg-primary/10 border-primary/40 font-black text-2xl text-primary h-14" readOnly />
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
                      <iframe
                        src={preview + "#toolbar=0"}
                        className="w-full h-[500px] bg-accent/10"
                        title="PDF Preview"
                      />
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
