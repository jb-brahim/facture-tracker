"use client"

import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Search, TrendingUp, Building2, Trash2, BookOpen, Pencil } from "lucide-react"
import { useSuppliers, useDeleteSupplier } from "@/hooks/use-invoices"
import { toast } from "react-hot-toast"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { useTranslation } from "react-i18next"
import { CreateSupplierDialog } from "@/components/create-supplier-dialog"
import { EditSupplierDialog } from "@/components/edit-supplier-dialog"
import { Input } from "@/components/ui/input"
import { SupplierDetailsSheet } from "@/components/supplier-details-sheet"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

/*
### Authentication Stability
- **Refresh Fix**: Implemented a robust loading state in the sidebar to prevent UI flickering on browser refresh.
- **Data Integrity Fix**: Resolved a nesting bug in the Auth context where API response metadata was incorrectly overwriting user profile data on refresh.
- **Loading Skeleton**: Added a pulse animation to the user profile section while authentication is in progress.
- **Persistent Role Enforcement**: Ensured navigation links only render after the user's role is confirmed, preventing Accountants from seeing Admin links (or vice versa) during the loading phase.
*/
export default function SuppliersPage() {
  const { data: suppliers, isLoading } = useSuppliers()
  const { user } = useAuth()
  const [search, setSearch] = useState("")
  const [selectedSupplier, setSelectedSupplier] = useState<any>(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [editingSupplier, setEditingSupplier] = useState<any>(null)
  const deleteSupplier = useDeleteSupplier()
  const router = useRouter()
  const { t } = useTranslation()

  const handleDelete = async (id: string, name: string) => {
    try {
      await deleteSupplier.mutateAsync(id)
      toast.success("Supplier deleted successfully")
    } catch (error) {
      toast.error("Failed to delete supplier")
    }
  }

  const handleViewDetails = (supplier: any) => {
    setSelectedSupplier(supplier)
    setIsDetailsOpen(true)
  }

  const filtered = suppliers?.filter(
    (s: any) =>
      s.name.toLowerCase().includes(search.toLowerCase()) || s.matriculeFiscale?.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight text-balance">{t('suppliers.title')}</h1>
          <p className="text-base text-muted-foreground text-pretty">{t('suppliers.subtitle')}</p>
        </div>
        {user?.role === "accountant" && <CreateSupplierDialog />}
      </div>

      <Card className="border-border/50 shadow-lg">
        <CardHeader className="pb-4">
          <div className="relative max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t('suppliers.filterPlaceholder')}
              className="pl-11 h-11 rounded-xl border-border/50 bg-background/50"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex flex-col justify-center items-center py-16 gap-3">
              <div className="relative">
                <div className="h-12 w-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin"></div>
              </div>
              <p className="text-sm font-medium text-muted-foreground animate-pulse">{t('common.loading')}</p>
            </div>
          ) : (
            <div className="rounded-xl border border-border/50 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-accent/30 hover:bg-accent/40">
                    <TableHead className="font-semibold">{t('suppliers.name')}</TableHead>
                    <TableHead className="font-semibold">{t('suppliers.fiscalId')}</TableHead>
                    <TableHead className="font-semibold">{t('suppliers.totalInvoices')}</TableHead>
                    <TableHead className="text-right font-semibold">{t('suppliers.totalSpent')}</TableHead>
                    <TableHead className="text-right font-semibold">{t('suppliers.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered?.map((supplier: any, idx: number) => (
                    <TableRow key={supplier._id || idx} className="hover:bg-accent/20 transition-colors">
                      <TableCell className="font-semibold">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-xl bg-primary/10">
                            <Building2 className="h-4 w-4 text-primary" />
                          </div>
                          {supplier.name}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-xs bg-accent/50 px-2 py-1 rounded-lg">
                          {supplier.matriculeFiscale || "N/A"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <TrendingUp className="h-3 w-3 text-success" />
                          <span className="font-medium">{supplier.invoiceCount || 0}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="font-bold text-lg text-primary">
                          TND {Number(supplier.totalAmount || 0).toLocaleString()}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="rounded-lg hover:bg-primary/10 hover:text-primary font-medium"
                            onClick={() => handleViewDetails(supplier)}
                          >
                            {t('suppliers.details')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="rounded-lg hover:bg-emerald-500/10 hover:text-emerald-600 font-medium gap-1 text-muted-foreground"
                            onClick={() => {
                              const name = encodeURIComponent(supplier.name || "")
                              const mf = encodeURIComponent(supplier.matriculeFiscale || "")
                              router.push(`/payments/ledger/${supplier._id}?name=${name}&mf=${mf}`)
                            }}
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            {t('payments.ledger')}
                          </Button>
                          {user?.role === "accountant" && (
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:bg-accent hover:text-foreground"
                                onClick={() => setEditingSupplier(supplier)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10">
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent className="rounded-3xl border-border/50">
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>{t('suppliers.deleteTitle')}</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      {t('suppliers.deleteDescription', { name: supplier.name })}
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel className="rounded-xl">{t('suppliers.cancel')}</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => handleDelete(supplier._id, supplier.name)}
                                      className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    >
                                      {t('suppliers.deleteConfirm')}
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <SupplierDetailsSheet
        supplier={selectedSupplier}
        open={isDetailsOpen}
        onOpenChange={setIsDetailsOpen}
      />

      <EditSupplierDialog
        supplier={editingSupplier}
        open={!!editingSupplier}
        onOpenChange={(open) => {
          if (!open) setEditingSupplier(null)
        }}
      />
    </div>
  )
}
