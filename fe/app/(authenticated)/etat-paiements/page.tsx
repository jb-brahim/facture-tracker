"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useSuppliers } from "@/hooks/use-invoices"
import { useTranslation } from "react-i18next"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Building2,
  BookOpen,
  Search,
  Users,
} from "lucide-react"

export default function EtatPaiementsPage() {
  const router = useRouter()
  const { t } = useTranslation()
  const [search, setSearch] = useState("")

  const { data: suppliers, isLoading: loadingSuppliers } = useSuppliers()

  const filtered = (suppliers || []).filter((s: any) => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      s.name?.toLowerCase().includes(q) ||
      s.matriculeFiscale?.toLowerCase().includes(q)
    )
  })

  const totalSuppliers = suppliers?.length || 0

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-1">
          <h1 className="text-4xl font-bold tracking-tight">État des Paiements</h1>
          <p className="text-base text-muted-foreground">
            Vue d'ensemble des chèques et traites par fournisseur
          </p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary/10 border border-primary/20">
          <Users className="h-4 w-4 text-primary" />
          <span className="text-sm font-bold text-primary">{totalSuppliers}</span>
          <span className="text-xs text-muted-foreground">fournisseurs</span>
        </div>
      </div>

      {/* ── Table Card ── */}
      <Card className="border-border/50 shadow-lg">
        <CardHeader className="pb-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher par nom ou matricule..."
              className="pl-11 h-11 rounded-xl border-border/50 bg-background/50"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loadingSuppliers ? (
            <div className="flex flex-col justify-center items-center py-16 gap-3">
              <div className="h-12 w-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
              <p className="text-sm font-medium text-muted-foreground animate-pulse">
                {t("common.loading")}
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <div className="p-4 rounded-2xl bg-primary/5">
                <Building2 className="h-10 w-10 text-primary/30" />
              </div>
              <p className="font-semibold">Aucun fournisseur trouvé</p>
            </div>
          ) : (
            <div className="rounded-b-xl overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-accent/30 hover:bg-accent/40">
                    <TableHead className="font-semibold pl-4 sm:pl-6">Fournisseur</TableHead>
                    <TableHead className="font-semibold text-right pr-4 sm:pr-6 w-[50px] sm:w-auto">Grand-Livre</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((supplier: any) => (
                    <TableRow
                      key={supplier._id}
                      className="hover:bg-accent/20 transition-colors"
                    >
                      <TableCell className="pl-4 sm:pl-6">
                        <div className="flex items-center gap-2.5">
                          <div className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-primary/10 shrink-0">
                            <Building2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-sm truncate">{supplier.name}</p>
                            <p className="text-[11px] text-muted-foreground font-mono truncate">
                              {supplier.matriculeFiscale || "—"}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right pr-4 sm:pr-6">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="rounded-xl hover:bg-primary/10 hover:text-primary sm:h-auto sm:w-auto sm:px-3 sm:py-1.5 h-8 w-8"
                          onClick={() => {
                            const name = encodeURIComponent(supplier.name || "")
                            const mf = encodeURIComponent(supplier.matriculeFiscale || "")
                            router.push(`/payments/ledger/${supplier._id}?name=${name}&mf=${mf}`)
                          }}
                        >
                          <BookOpen className="h-4 w-4 sm:mr-1.5" />
                          <span className="hidden sm:inline text-sm font-medium">Voir Grand-Livre</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* row count */}
      {!loadingSuppliers && (
        <p className="text-xs text-muted-foreground pl-1">
          {filtered.length} fournisseur(s) affiché(s)
        </p>
      )}
    </div>
  )
}
