"use client"

import { Bell, CheckCheck, Loader2, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useInvoices } from "@/hooks/use-invoices"
import { useNotifications, useMarkAllNotificationsRead, useMarkNotificationRead } from "@/hooks/use-notifications"
import { useAuth } from "@/lib/auth-context"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useRouter } from "next/navigation"
import { formatDistanceToNow } from "date-fns"

export function Notifications() {
    const { user } = useAuth()
    const isAdmin = user?.role === 'admin'

    const { data: invoices } = useInvoices()
    const { data: dbNotifications, isLoading: loadingNotifs } = useNotifications(isAdmin)
    const markAllRead = useMarkAllNotificationsRead()
    const markAsRead = useMarkNotificationRead()
    const router = useRouter()

    // Logic for Accountant: Count pending invoices
    const pendingInvoicesCount = invoices?.filter((inv: any) => inv.status === 'pending').length || 0

    // Logic for Admin: Real notifications from DB
    const unreadCount = dbNotifications?.filter((n: any) => !n.read).length || 0

    const displayCount = isAdmin ? unreadCount : pendingInvoicesCount

    const handleMarkAllRead = async () => {
        if (isAdmin) {
            await markAllRead.mutateAsync()
        }
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="group relative rounded-xl hover:bg-accent/50 w-9 h-9">
                    <Bell className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                    {displayCount > 0 && (
                        <span className="absolute top-2 right-2 flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-destructive"></span>
                        </span>
                    )}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 max-h-[400px] overflow-y-auto rounded-xl shadow-2xl border-border/50">
                <div className="flex items-center justify-between p-2">
                    <DropdownMenuLabel className="font-bold">Notifications</DropdownMenuLabel>
                    {isAdmin && unreadCount > 0 && (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-[10px] text-primary hover:bg-primary/10 rounded-lg"
                            onClick={handleMarkAllRead}
                        >
                            <CheckCheck className="h-3 w-3 mr-1" />
                            Mark all read
                        </Button>
                    )}
                </div>
                <DropdownMenuSeparator />

                {isAdmin ? (
                    loadingNotifs ? (
                        <div className="p-8 flex justify-center">
                            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                        </div>
                    ) : dbNotifications?.length === 0 ? (
                        <div className="p-8 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
                            <Info className="h-8 w-8 opacity-20" />
                            No new notifications
                        </div>
                    ) : (
                        dbNotifications.map((notif: any) => (
                            <DropdownMenuItem
                                key={notif._id}
                                className={`cursor-pointer p-3 border-b border-border/10 last:border-0 ${!notif.read ? 'bg-primary/5' : ''}`}
                                onClick={async () => {
                                    if (!notif.read) {
                                        await markAsRead.mutateAsync(notif._id)
                                    }
                                    router.push(notif.type === 'invoice' ? '/invoices/all' : '/suppliers')
                                }}
                            >
                                <div className="flex flex-col gap-1 w-full">
                                    <div className="flex justify-between items-start gap-2">
                                        <span className={`text-[13px] leading-tight ${!notif.read ? 'font-bold' : 'font-medium'}`}>
                                            {notif.message}
                                        </span>
                                        {!notif.read && <div className="w-2 h-2 rounded-full bg-primary mt-1 shrink-0"></div>}
                                    </div>
                                    <span className="text-[10px] text-muted-foreground">
                                        {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}
                                    </span>
                                </div>
                            </DropdownMenuItem>
                        ))
                    )
                ) : (
                    /* Accountant View */
                    pendingInvoicesCount === 0 ? (
                        <div className="p-8 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
                            <Info className="h-8 w-8 opacity-20" />
                            No new notifications
                        </div>
                    ) : (
                        <DropdownMenuItem onClick={() => router.push('/invoices')} className="cursor-pointer p-4 hover:bg-primary/5">
                            <div className="flex flex-col gap-1 w-full">
                                <span className="font-bold text-[13px]">New Invoices</span>
                                <span className="text-[11px] text-muted-foreground">
                                    You have {pendingInvoicesCount} pending invoices waiting for review.
                                </span>
                            </div>
                        </DropdownMenuItem>
                    )
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    )
}
