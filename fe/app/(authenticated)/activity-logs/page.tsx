"use client"

import { useActivityLogs } from "@/hooks/use-admin"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { 
  History, 
  Loader2, 
  Search, 
  PlusCircle, 
  MinusCircle, 
  RefreshCw, 
  User, 
  TrendingUp, 
  AlertCircle,
  FileText,
  Filter
} from "lucide-react"
import { useState, useMemo } from "react"
import { format } from "date-fns"
import { useTranslation } from "react-i18next"

export default function ActivityLogsPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [actionFilter, setActionFilter] = useState<string>("all")
  const [startDate, setStartDate] = useState<string>("")
  const [endDate, setEndDate] = useState<string>("")
  const { t } = useTranslation()

  const { data, isLoading } = useActivityLogs({ 
    page, 
    limit: 100, // Fetch more logs to allow better filtering
  })

  // Filter logs client-side for instant search/filtering experience
  const filteredLogs = useMemo(() => {
    if (!data?.data) return []
    
    return data.data.filter((log: any) => {
      const matchesAction = actionFilter === "all" || log.action === actionFilter
      const matchesSearch = 
        log.invoiceRef?.toLowerCase().includes(search.toLowerCase()) ||
        log.supplierName?.toLowerCase().includes(search.toLowerCase()) ||
        log.performedByName?.toLowerCase().includes(search.toLowerCase())
      
      // Date Range Filtering
      let matchesDate = true
      if (startDate || endDate) {
        const logDateStr = log.createdAt ? log.createdAt.split("T")[0] : ""
        if (startDate && logDateStr < startDate) matchesDate = false
        if (endDate && logDateStr > endDate) matchesDate = false
      }
      
      return matchesAction && matchesSearch && matchesDate
    })
  }, [data, search, actionFilter, startDate, endDate])

  // Calculate stats from the current filtered set
  const stats = useMemo(() => {
    let createdSum = 0
    let deletedSum = 0
    let createdCount = 0
    let deletedCount = 0
    let updatedCount = 0

    filteredLogs.forEach((log: any) => {
      if (log.action === "created") {
        createdSum += log.amount || 0
        createdCount++
      } else if (log.action === "deleted") {
        deletedSum += log.amount || 0
        deletedCount++
      } else if (log.action === "updated") {
        updatedCount++
      }
    })

    return {
      createdSum,
      deletedSum,
      netTotal: createdSum - deletedSum,
      createdCount,
      deletedCount,
      updatedCount,
      totalCount: filteredLogs.length
    }
  }, [filteredLogs])

  return (
    <div className="space-y-6">
      {/* Premium Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary/10 rounded-xl">
              <History className="h-6 w-6 text-primary" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight">System Activity Logs</h1>
          </div>
          <p className="text-muted-foreground text-sm">
            Real-time audit trail of all invoice creations, updates, and deletions
          </p>
        </div>

        {/* Real-time Indicator */}
        <div className="flex items-center gap-2 bg-emerald-500/10 text-emerald-500 px-3 py-1.5 rounded-full text-xs font-semibold border border-emerald-500/20 animate-pulse">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          Live Tracking Active
        </div>
      </div>

      {/* Stats Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/50 bg-gradient-to-br from-card to-accent/5 backdrop-blur-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Net Invoiced (This view)</p>
              <p className="text-2xl font-bold tracking-tight text-primary">
                {stats.netTotal.toLocaleString(undefined, { minimumFractionDigits: 3 })}
                <span className="text-xs font-medium text-muted-foreground ml-1">TND</span>
              </p>
            </div>
            <div className="p-3 bg-primary/10 rounded-2xl">
              <TrendingUp className="h-5 w-5 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-gradient-to-br from-card to-emerald-500/5 backdrop-blur-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Invoices Added</p>
              <p className="text-2xl font-bold tracking-tight text-emerald-500">
                +{stats.createdSum.toLocaleString(undefined, { minimumFractionDigits: 3 })}
                <span className="text-xs font-medium text-muted-foreground ml-1">TND</span>
              </p>
              <p className="text-[10px] text-muted-foreground font-medium">
                {stats.createdCount} new invoices
              </p>
            </div>
            <div className="p-3 bg-emerald-500/10 rounded-2xl">
              <PlusCircle className="h-5 w-5 text-emerald-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-gradient-to-br from-card to-rose-500/5 backdrop-blur-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Amount Deleted</p>
              <p className="text-2xl font-bold tracking-tight text-rose-500">
                -{stats.deletedSum.toLocaleString(undefined, { minimumFractionDigits: 3 })}
                <span className="text-xs font-medium text-muted-foreground ml-1">TND</span>
              </p>
              <p className="text-[10px] text-muted-foreground font-medium">
                {stats.deletedCount} deletions
              </p>
            </div>
            <div className="p-3 bg-rose-500/10 rounded-2xl">
              <MinusCircle className="h-5 w-5 text-rose-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-gradient-to-br from-card to-blue-500/5 backdrop-blur-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Total Operations</p>
              <p className="text-2xl font-bold tracking-tight text-blue-500">
                {stats.totalCount}
              </p>
              <p className="text-[10px] text-muted-foreground font-medium">
                {stats.updatedCount} updates performed
              </p>
            </div>
            <div className="p-3 bg-blue-500/10 rounded-2xl">
              <RefreshCw className="h-5 w-5 text-blue-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Controls */}
      <div className="flex flex-col xl:flex-row gap-4 items-stretch xl:items-center justify-between">
        {/* Search */}
        <div className="relative w-full xl:max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by reference, supplier, or user..."
            className="pl-11 h-11 rounded-xl border-border/50 bg-background/50"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Date Range Selector */}
        <div className="flex flex-wrap items-center gap-2 bg-accent/10 p-2 rounded-xl border border-border/30">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground pl-1">From:</span>
            <Input
              type="date"
              className="h-9 rounded-lg border-border/50 bg-background/50 text-xs w-36"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">To:</span>
            <Input
              type="date"
              className="h-9 rounded-lg border-border/50 bg-background/50 text-xs w-36"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value)
                setPage(1)
              }}
            />
          </div>
          {(startDate || endDate) && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 rounded-lg font-medium"
              onClick={() => {
                setStartDate("")
                setEndDate("")
              }}
            >
              Clear
            </Button>
          )}
        </div>

        {/* Action filter buttons */}
        <div className="flex items-center gap-1.5 bg-accent/20 p-1 rounded-xl border border-border/30 w-full xl:w-auto">
          <Button
            variant={actionFilter === "all" ? "default" : "ghost"}
            size="sm"
            className="rounded-lg text-xs font-medium flex-1 xl:flex-initial h-8"
            onClick={() => setActionFilter("all")}
          >
            All
          </Button>
          <Button
            variant={actionFilter === "created" ? "default" : "ghost"}
            size="sm"
            className="rounded-lg text-xs font-medium flex-1 xl:flex-initial h-8 text-emerald-500"
            onClick={() => setActionFilter("created")}
          >
            Created
          </Button>
          <Button
            variant={actionFilter === "updated" ? "default" : "ghost"}
            size="sm"
            className="rounded-lg text-xs font-medium flex-1 xl:flex-initial h-8 text-blue-500"
            onClick={() => setActionFilter("updated")}
          >
            Updated
          </Button>
          <Button
            variant={actionFilter === "deleted" ? "default" : "ghost"}
            size="sm"
            className="rounded-lg text-xs font-medium flex-1 xl:flex-initial h-8 text-rose-500"
            onClick={() => setActionFilter("deleted")}
          >
            Deleted
          </Button>
        </div>
      </div>

      {/* Logs Table */}
      <Card className="border-border/50 bg-card/50 backdrop-blur-sm overflow-hidden shadow-xl">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex flex-col justify-center items-center py-24 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm font-medium text-muted-foreground animate-pulse">Loading activity log history...</p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="p-5 bg-accent/30 rounded-3xl mb-5">
                <AlertCircle className="h-10 w-10 text-muted-foreground" />
              </div>
              <p className="font-semibold text-lg text-foreground">No activities found</p>
              <p className="text-sm text-muted-foreground mt-1">
                No matching activities found for your search or filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-border/50 bg-accent/10">
                    <TableHead className="w-[160px] h-11 py-2 pl-6">Date & Time</TableHead>
                    <TableHead className="w-[120px] h-11 py-2">Action</TableHead>
                    <TableHead className="w-[150px] h-11 py-2">Invoice Ref</TableHead>
                    <TableHead className="h-11 py-2">Supplier</TableHead>
                    <TableHead className="w-[180px] h-11 py-2 text-right">Amount (TND)</TableHead>
                    <TableHead className="w-[150px] h-11 py-2 pr-6">Performed By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.map((log: any) => {
                    const logDate = new Date(log.createdAt)
                    return (
                      <TableRow 
                        key={log._id} 
                        className="group border-border/40 hover:bg-accent/30 transition-colors"
                      >
                        {/* Date & Time */}
                        <TableCell className="py-3 pl-6 font-medium text-[13px]">
                          <div className="flex flex-col">
                            <span className="text-foreground">{format(logDate, "dd/MM/yyyy")}</span>
                            <span className="text-[11px] text-muted-foreground font-mono">{format(logDate, "HH:mm:ss")}</span>
                          </div>
                        </TableCell>

                        {/* Action Badge */}
                        <TableCell className="py-3">
                          {log.action === "created" && (
                            <Badge className="bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/15 border-emerald-500/20 px-2 py-0.5 rounded-md text-[11px] font-bold gap-1">
                              <PlusCircle className="h-3 w-3" /> Created
                            </Badge>
                          )}
                          {log.action === "updated" && (
                            <Badge className="bg-blue-500/10 text-blue-500 hover:bg-blue-500/15 border-blue-500/20 px-2 py-0.5 rounded-md text-[11px] font-bold gap-1">
                              <RefreshCw className="h-3 w-3" /> Updated
                            </Badge>
                          )}
                          {log.action === "deleted" && (
                            <Badge className="bg-rose-500/10 text-rose-500 hover:bg-rose-500/15 border-rose-500/20 px-2 py-0.5 rounded-md text-[11px] font-bold gap-1">
                              <MinusCircle className="h-3 w-3" /> Deleted
                            </Badge>
                          )}
                        </TableCell>

                        {/* Invoice Reference */}
                        <TableCell className="py-3 font-mono text-[12px]">
                          <div className="flex items-center gap-1.5">
                            <FileText className="h-3.5 w-3.5 text-muted-foreground/70" />
                            <span className="font-semibold text-foreground bg-accent/20 px-1.5 py-0.5 rounded border border-border/50">
                              {log.invoiceRef}
                            </span>
                          </div>
                        </TableCell>

                        {/* Supplier */}
                        <TableCell className="py-3">
                          <span className="font-bold text-[13px] text-foreground">
                            {log.supplierName}
                          </span>
                        </TableCell>

                        {/* Amount */}
                        <TableCell className="py-3 text-right">
                          <div className="flex flex-col items-end">
                            {log.action === "created" && (
                              <span className="font-bold text-[13px] text-emerald-500">
                                +{Number(log.amount).toLocaleString(undefined, { minimumFractionDigits: 3 })}
                              </span>
                            )}
                            {log.action === "deleted" && (
                              <span className="font-bold text-[13px] text-rose-500">
                                -{Number(log.amount).toLocaleString(undefined, { minimumFractionDigits: 3 })}
                              </span>
                            )}
                            {log.action === "updated" && (
                              <div className="flex flex-col items-end">
                                <span className="font-bold text-[13px] text-blue-500">
                                  {Number(log.amount).toLocaleString(undefined, { minimumFractionDigits: 3 })}
                                </span>
                                {log.previousAmount !== null && log.previousAmount !== log.amount && (
                                  <span className="text-[10px] text-muted-foreground line-through">
                                    was {Number(log.previousAmount).toLocaleString(undefined, { minimumFractionDigits: 3 })}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </TableCell>

                        {/* Performed By */}
                        <TableCell className="py-3 pr-6">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-accent flex items-center justify-center text-[10px] font-bold text-muted-foreground border border-border/50">
                              <User className="h-3 w-3" />
                            </div>
                            <span className="text-[12px] font-medium text-foreground truncate max-w-[120px]" title={log.performedByName}>
                              {log.performedByName}
                            </span>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
