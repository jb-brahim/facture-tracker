"use client"

import type React from "react"
import { useAuth } from "@/lib/auth-context"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { useTranslation } from "react-i18next"
import { AppSidebar } from "@/components/app-sidebar"
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"
import { LogOut, ArrowLeft } from "lucide-react"
import { ModeToggle } from "@/components/mode-toggle"
import { Notifications } from "@/components/notifications"
import { LanguageSwitcher } from "@/components/language-switcher"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import Image from "next/image"

export const dynamic = "force-dynamic"

export default function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth()
  const router = useRouter()
  const { i18n } = useTranslation()

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login")
    }
  }, [user, loading, router])

  if (loading || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-background via-accent/5 to-primary/5">
        <div className="relative">
          <div className="absolute inset-0 animate-ping">
            <div className="h-16 w-16 rounded-full bg-primary/20"></div>
          </div>
          <div className="relative flex items-center justify-center h-20 w-20 rounded-full bg-white shadow-xl border border-border/10 overflow-hidden backdrop-blur-sm">
            <Image
              src="/sosab-logo.png"
              alt="SOSAB Logo"
              width={56}
              height={56}
              className="object-contain animate-pulse"
            />
          </div>
        </div>
        <p className="mt-6 text-sm font-medium text-muted-foreground animate-pulse">Loading...</p>
      </div>
    )
  }

  return (
    <SidebarProvider>
      <AppSidebar side={i18n.dir() === "rtl" ? "right" : "left"} />
      <SidebarInset className="min-w-0 overflow-x-hidden">
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b border-border/50 bg-background/80 backdrop-blur-xl px-4 shadow-sm">
          <SidebarTrigger className="-ml-1 hover:bg-accent/50 rounded-lg transition-colors" />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.back()}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl hover:bg-accent/30 transition-all text-muted-foreground hover:text-foreground text-xs font-medium"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </Button>
          <div className="flex-1" />
          <div className="flex items-center gap-2 text-sm">
            {user?.role === "admin" ? (
              <Link
                href="/settings"
                className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent/30 border border-border/50 mr-2 hover:bg-accent/50 transition-colors"
                title="Account Settings"
              >
                <div className="w-2 h-2 rounded-full bg-success animate-pulse"></div>
                <span className="text-xs font-medium text-muted-foreground capitalize">{user?.role}</span>
              </Link>
            ) : (
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent/30 border border-border/50 mr-2">
                <div className="w-2 h-2 rounded-full bg-success animate-pulse"></div>
                <span className="text-xs font-medium text-muted-foreground capitalize">{user?.role}</span>
              </div>
            )}

            <div className="flex items-center gap-1 border-l border-border/50 pl-2">
              <LanguageSwitcher />
              <ModeToggle />
              <Notifications />
            </div>
          </div>
        </header>
        <main className="flex-1 min-w-0 p-4 md:p-6 overflow-y-auto overflow-x-hidden bg-gradient-to-br from-background via-accent/5 to-transparent">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
