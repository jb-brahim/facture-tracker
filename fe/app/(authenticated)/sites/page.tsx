"use client"

import { useState } from "react"
import { useSites } from "@/hooks/use-sites"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Building2, Plus, MapPin, FileText, Loader2, ArrowRight, Trash2 } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { CreateSiteDialog } from "@/components/create-site-dialog"
import Link from "next/link"
import { useDeleteSite } from "@/hooks/use-sites"
import { toast } from "react-hot-toast"
import { useTranslation } from "react-i18next"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger
} from "@/components/ui/alert-dialog"

export default function SitesPage() {
    const { user } = useAuth()
    const { data: sites, isLoading } = useSites()
    const deleteSite = useDeleteSite()
    const { t } = useTranslation()

    const handleDelete = async (id: string) => {
        try {
            await deleteSite.mutateAsync(id)
            toast.success("Site deleted successfully")
        } catch (error) {
            toast.error("Failed to delete site")
        }
    }

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-[60vh]">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        )
    }

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">{t('sites.title')}</h1>
                    <p className="text-muted-foreground">{t('sites.subtitle')}</p>
                </div>
                {user?.role === "accountant" && (
                    <CreateSiteDialog
                        trigger={
                            <Button className="rounded-xl shadow-lg shadow-primary/20 transition-all hover:shadow-xl hover:shadow-primary/30">
                                <Plus className="mr-2 h-4 w-4" /> {t('sites.addSite')}
                            </Button>
                        }
                    />
                )}
            </div>

            <Card className="rounded-2xl border-border/50 overflow-hidden shadow-sm">
                <CardContent className="p-0">
                    {!sites || sites.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20 text-center">
                            <div className="mb-4 rounded-3xl bg-primary/5 p-6 ring-1 ring-primary/10">
                                <Building2 className="h-12 w-12 text-primary/40" />
                            </div>
                            <h3 className="text-xl font-bold">{t('sites.emptyTitle')}</h3>
                            <p className="mt-2 max-w-xs text-muted-foreground">
                                {user?.role === "accountant"
                                    ? t('sites.emptyDescriptionAccountant')
                                    : t('sites.emptyDescription')}
                            </p>
                        </div>
                    ) : (
                        <Table>
                            <TableHeader className="bg-accent/30">
                                <TableRow className="hover:bg-transparent border-border/50">
                                    <TableHead className="font-bold h-12">{t('sites.project')}</TableHead>
                                    <TableHead className="font-bold h-12">{t('sites.location')}</TableHead>
                                    <TableHead className="font-bold h-12 text-center">{t('sites.status')}</TableHead>
                                    <TableHead className="font-bold h-12 text-right">{t('sites.invoices')}</TableHead>
                                    <TableHead className="font-bold h-12 text-right">{t('sites.expenses')}</TableHead>
                                    <TableHead className="font-bold h-12 text-right">{t('sites.actions')}</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {sites.map((site: any) => (
                                    <TableRow key={site._id} className="group border-border/40 hover:bg-accent/20 transition-colors h-16">
                                        <TableCell className="font-semibold">
                                            <div className="flex items-center gap-3">
                                                <div className="rounded-xl bg-primary/5 p-2 transition-colors group-hover:bg-primary/10">
                                                    <Building2 className="h-4 w-4 text-primary" />
                                                </div>
                                                {site.name}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-2 text-muted-foreground">
                                                {site.location && <MapPin className="h-3.5 w-3.5" />}
                                                <span className="text-sm">{site.location || "N/A"}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <Badge
                                                variant={site.status === "active" ? "secondary" : "outline"}
                                                className="rounded-lg capitalize font-medium"
                                            >
                                                {site.status}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex items-center justify-end gap-1.5 text-muted-foreground">
                                                <FileText className="h-3.5 w-3.5" />
                                                <span className="font-medium">{site.invoiceCount || 0}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right font-bold text-primary">
                                            {Number(site.totalAmount || 0).toLocaleString()} <span className="text-[10px] opacity-70">TND</span>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex justify-end gap-2">
                                                <Button variant="ghost" size="sm" asChild className="rounded-xl hover:bg-primary hover:text-primary-foreground group/btn transition-all">
                                                    <Link href={`/sites/${site._id}`} className="flex items-center gap-2">
                                                        {t('sites.details')}
                                                        <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" />
                                                    </Link>
                                                </Button>
                                                {user?.role === "accountant" && (
                                                    <AlertDialog>
                                                        <AlertDialogTrigger asChild>
                                                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10">
                                                                <Trash2 className="h-4 w-4" />
                                                            </Button>
                                                        </AlertDialogTrigger>
                                                        <AlertDialogContent className="rounded-3xl border-border/50">
                                                            <AlertDialogHeader>
                                                                <AlertDialogTitle>{t('sites.deleteTitle')}</AlertDialogTitle>
                                                                <AlertDialogDescription>
                                                                    {t('sites.deleteDescription')}
                                                                </AlertDialogDescription>
                                                            </AlertDialogHeader>
                                                            <AlertDialogFooter>
                                                                <AlertDialogCancel className="rounded-xl">{t('sites.delete.cancel')}</AlertDialogCancel>
                                                                <AlertDialogAction
                                                                    onClick={() => handleDelete(site._id)}
                                                                    className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                                                >
                                                                    {t('sites.deleteConfirm')}
                                                                </AlertDialogAction>
                                                            </AlertDialogFooter>
                                                        </AlertDialogContent>
                                                    </AlertDialog>
                                                )}
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}
