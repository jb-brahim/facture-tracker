"use client"

import { FileText, LayoutDashboard, PlusCircle, Users, LogOut, Building2, CreditCard, History } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { usePathname } from "next/navigation"
import Image from "next/image"
import { useTranslation } from "react-i18next"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
} from "@/components/ui/sidebar"
import Link from "next/link"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user, loading } = useAuth()
  const pathname = usePathname()
  const { t } = useTranslation()

  const accountantLinks = [
    { href: "/invoices", label: t("invoices.myInvoices"), icon: FileText },
    { href: "/invoices/new", label: t("invoices.newInvoice"), icon: PlusCircle },
    { href: "/suppliers", label: t("common.suppliers"), icon: Users },
    { href: "/sites", label: t("sites.title"), icon: Building2 },
    { href: "/payments", label: t("payments.title"), icon: CreditCard },
  ]

  const adminLinks = [
    { href: "/dashboard", label: t("common.dashboard"), icon: LayoutDashboard },
    { href: "/invoices/all", label: t("invoices.allInvoices"), icon: FileText },
    { href: "/suppliers", label: t("common.suppliers"), icon: Users },
    { href: "/sites", label: t("sites.title"), icon: Building2 },
    { href: "/etat-paiements", label: "État des Paiements", icon: CreditCard },
  ]

  const ownerLinks = [
    { href: "/dashboard", label: t("common.dashboard"), icon: LayoutDashboard },
    { href: "/invoices/all", label: t("invoices.allInvoices"), icon: FileText },
    { href: "/activity-logs", label: "Activity Logs", icon: History },
    { href: "/suppliers", label: t("common.suppliers"), icon: Users },
    { href: "/sites", label: t("sites.title"), icon: Building2 },
    { href: "/etat-paiements", label: "État des Paiements", icon: CreditCard },
  ]

  const { logout } = useAuth()

  const links = user?.role === "owner" ? ownerLinks : (user?.role === "admin" ? adminLinks : accountantLinks)

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="p-4 pb-6">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-white shrink-0 shadow-lg border border-border/10 overflow-hidden">
            <Image
              src="/sosab-logo.png"
              alt="SOSAB Logo"
              width={32}
              height={32}
              className="object-contain"
            />
          </div>
          <div className="flex flex-col overflow-hidden">
            <span className="font-bold text-lg text-foreground truncate leading-tight">Facture Track</span>
            <span className="text-xs text-muted-foreground truncate">by SOSAB</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-2">
            {t("common.dashboard")} {/* Using dashboard as 'Navigation' placeholder or add 'Navigation' key */}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {!loading && links.map((link) => (
                <SidebarMenuItem key={link.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === link.href}
                    tooltip={link.label}
                    className="rounded-xl data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:shadow-sm hover:bg-accent/50 transition-all duration-200"
                  >
                    <Link href={link.href}>
                      <link.icon className="h-4 w-4" />
                      <span className="font-medium">{link.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={logout}
                  tooltip={t("common.logout")}
                  className="rounded-xl text-destructive hover:bg-destructive/10 hover:text-destructive transition-all duration-200 mt-2"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="font-medium">{t("common.logout")}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-4 border-t border-border/50">
        <SidebarMenu>
          <SidebarMenuItem>
            {loading ? (
              <div className="flex items-center gap-3 mb-3 px-2 py-2 rounded-xl bg-accent/30 animate-pulse group-data-[collapsible=icon]:hidden">
                <div className="w-9 h-9 rounded-xl bg-muted shrink-0 shadow-md"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-muted rounded w-3/4"></div>
                  <div className="h-3 bg-muted rounded w-1/2"></div>
                </div>
              </div>
            ) : user ? (
              <div className="flex items-center gap-3 mb-3 px-2 py-2 rounded-xl bg-accent/30 group-data-[collapsible=icon]:hidden">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-primary-foreground font-bold text-sm shrink-0 shadow-md">
                  {user?.name?.[0] || "U"}
                </div>
                <div className="flex-1 overflow-hidden">
                  <p className="text-sm font-semibold truncate text-foreground">{user?.name}</p>
                  <p className="text-xs text-muted-foreground truncate capitalize flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-success"></span>
                    {user?.role === 'admin' ? t('common.admin') : (user?.role === 'owner' ? 'Owner' : t('common.accountant'))}
                  </p>
                </div>
              </div>
            ) : null}
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
