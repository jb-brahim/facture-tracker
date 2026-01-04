"use client"

import { useSite } from "@/hooks/use-sites"
import { useParams } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Building2, MapPin, FileText, Loader2, Calendar, User, DollarSign } from "lucide-react"
import { format } from "date-fns"

export default function SiteDetailPage() {
    const params = useParams()
    const id = params.id as string
    const { data: site, isLoading } = useSite(id)

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-[60vh]">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        )
    }

    if (!site) {
        return (
            <div className="flex flex-col items-center justify-center h-[60vh] text-center">
                <Building2 className="h-12 w-12 text-muted-foreground mb-4" />
                <h2 className="text-2xl font-bold">Site Not Found</h2>
                <p className="text-muted-foreground">The construction site you are looking for does not exist.</p>
            </div>
        )
    }

    return (
        <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2">
                    <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="rounded-full shadow-sm">
                            {site.status}
                        </Badge>
                        <span className="text-sm text-muted-foreground">Created {format(new Date(site.createdAt), "PPP")}</span>
                    </div>
                    <h1 className="text-4xl font-bold tracking-tight flex items-center gap-3">
                        <Building2 className="h-8 w-8 text-primary" /> {site.name}
                    </h1>
                    <p className="text-muted-foreground flex items-center gap-1.5 border-l-2 border-primary/20 pl-3">
                        {site.location ? (
                            <><MapPin className="h-4 w-4" /> {site.location}</>
                        ) : (
                            "No location specified"
                        )}
                    </p>
                </div>

                <Card className="bg-primary/5 border-primary/20 rounded-3xl min-w-[240px]">
                    <CardContent className="p-6">
                        <div className="flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
                                <DollarSign className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Total Invested</p>
                                <p className="text-2xl font-bold text-primary">{site.totalAmount?.toLocaleString()} TND</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {site.description && (
                <Card className="border-border/50 bg-card/50 backdrop-blur-sm rounded-3xl">
                    <CardHeader>
                        <CardTitle className="text-lg">Project Description</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-muted-foreground leading-relaxed italic border-l-4 border-accent pl-4">
                            "{site.description}"
                        </p>
                    </CardContent>
                </Card>
            )}

            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-bold flex items-center gap-2">
                        <FileText className="h-6 w-6 text-primary" /> Associated Invoices
                    </h2>
                    <Badge variant="outline" className="rounded-full px-4 border-primary/20">
                        {site.invoiceCount} Total Invoices
                    </Badge>
                </div>

                <div className="border border-border/50 rounded-3xl overflow-hidden bg-card shadow-xl">
                    <Table>
                        <TableHeader className="bg-muted/50">
                            <TableRow>
                                <TableHead className="font-bold">Date</TableHead>
                                <TableHead className="font-bold">Reference</TableHead>
                                <TableHead className="font-bold">Supplier</TableHead>
                                <TableHead className="text-right font-bold">Amount (TTC)</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {site.invoices?.map((invoice: any) => (
                                <TableRow key={invoice._id} className="hover:bg-accent/50 transition-colors">
                                    <TableCell className="font-medium">
                                        <div className="flex items-center gap-2">
                                            <Calendar className="h-4 w-4 text-muted-foreground" />
                                            {format(new Date(invoice.invoiceDate), "PP")}
                                        </div>
                                    </TableCell>
                                    <TableCell className="font-mono text-sm leading-none bg-accent/30 rounded-lg px-2 py-1 inline-block mt-3">
                                        {invoice.supplierReference}
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-col">
                                            <span className="font-semibold text-foreground">{invoice.supplier?.name}</span>
                                            <span className="text-xs text-muted-foreground">{invoice.supplier?.matriculeFiscale}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-right font-bold text-primary">
                                        {invoice.amount?.toLocaleString()} TND
                                    </TableCell>
                                </TableRow>
                            ))}
                            {site.invoices?.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                                        No invoices recorded for this construction site yet.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>
        </div>
    )
}
