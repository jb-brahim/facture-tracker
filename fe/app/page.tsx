"use client"

import { useAuth } from "@/lib/auth-context"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { Sparkles } from "lucide-react"

export default function RootPage() {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading) {
      if (user) {
        router.push(user.role === "admin" ? "/dashboard" : "/invoices")
      } else {
        router.push("/login")
      }
    }
  }, [user, loading, router])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-background via-accent/5 to-primary/5">
      <div className="relative">
        <div className="absolute inset-0 animate-ping">
          <div className="h-16 w-16 rounded-full bg-primary/20"></div>
        </div>
        <div className="relative flex items-center justify-center h-16 w-16 rounded-full bg-gradient-to-br from-primary to-primary/70 shadow-xl shadow-primary/20">
          <Sparkles className="h-7 w-7 text-primary-foreground animate-pulse" />
        </div>
      </div>
      <p className="mt-6 text-sm font-medium text-muted-foreground animate-pulse">Loading...</p>
    </div>
  )
}
