import { FileText, LayoutDashboard, PlusCircle, Users, Menu, Sparkles } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { usePathname } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { useState } from "react"
import { useTranslation } from "react-i18next"

export function MobileNav() {
  const { user } = useAuth()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const { t } = useTranslation()

  const accountantLinks = [
    { href: "/invoices", label: t("invoices.myInvoices"), icon: FileText },
    { href: "/invoices/new", label: t("invoices.newInvoice"), icon: PlusCircle },
  ]

  const adminLinks = [
    { href: "/dashboard", label: t("common.dashboard"), icon: LayoutDashboard },
    { href: "/invoices/all", label: t("invoices.allInvoices"), icon: FileText },
    { href: "/suppliers", label: t("common.suppliers"), icon: Users },
  ]

  const links = user?.role === "admin" ? adminLinks : accountantLinks

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden rounded-xl hover:bg-accent/50">
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-0">
        <SheetHeader className="p-6 pb-4 border-b border-border/50">
          <SheetTitle className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-primary via-primary to-primary/80 shrink-0 shadow-lg shadow-primary/20">
              <Sparkles className="h-5 w-5 text-primary-foreground" />
            </div>
            <div className="flex flex-col items-start">
              <span className="font-bold text-base text-foreground leading-tight">Facture Track</span>
              <span className="text-xs text-muted-foreground">by SOSAB</span>
            </div>
          </SheetTitle>
        </SheetHeader>
        <nav className="flex flex-col gap-1 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-3 mb-2">
            {t("common.dashboard")}
          </p>
          {links.map((link) => {
            const isActive = pathname === link.href
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-all duration-200 ${isActive ? "bg-primary/10 text-primary shadow-sm" : "text-foreground hover:bg-accent/50"
                  }`}
              >
                <link.icon className="h-4 w-4" />
                <span>{link.label}</span>
              </Link>
            )
          })}
        </nav>
      </SheetContent>
    </Sheet>
  )
}
