"use client"

import { useState } from "react"
import { useUsers, useUpdateUser } from "@/hooks/use-admin"
import { useAuth } from "@/lib/auth-context"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { User, Shield, Key, Loader2, CheckCircle2, AlertTriangle } from "lucide-react"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"

export default function SettingsPage() {
    const { user } = useAuth()
    const router = useRouter()
    const { t } = useTranslation()
    const { data: users, isLoading } = useUsers()
    const updateUser = useUpdateUser()
    const [updatingId, setUpdatingId] = useState<string | null>(null)

    if (user && user.role !== "admin") {
        return (
            <div className="flex flex-col items-center justify-center h-[60vh] space-y-4">
                <AlertTriangle className="h-12 w-12 text-destructive" />
                <h2 className="text-2xl font-bold">{t('common.settingsPage.accessDenied')}</h2>
                <p className="text-muted-foreground">{t('common.settingsPage.accessDeniedMsg')}</p>
                <Button onClick={() => router.push("/dashboard")}>{t('common.settingsPage.return')}</Button>
            </div>
        )
    }

    const handleUpdate = async (id: string, e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setUpdatingId(id)
        const formData = new FormData(e.currentTarget)
        const name = formData.get("name") as string
        const password = formData.get("password") as string
        const email = formData.get("email") as string

        const data: any = { name, email }
        if (password) data.password = password

        try {
            await updateUser(id, data)
            toast.success(t('common.settingsPage.success'))
        } catch (error) {
            toast.error(t('common.settingsPage.error'))
        } finally {
            setUpdatingId(null)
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
        <div className="max-w-4xl mx-auto space-y-8">
            <div className="space-y-2">
                <h1 className="text-3xl font-bold tracking-tight">{t('common.settingsPage.title')}</h1>
                <p className="text-muted-foreground">{t('common.settingsPage.subtitle')}</p>
            </div>

            <div className="grid gap-6">
                {users?.map((user: any) => (
                    <Card key={user._id} className="border-border/50 shadow-md">
                        <CardHeader className="flex flex-row items-center gap-4 space-y-0">
                            <div className="p-3 rounded-2xl bg-primary/10">
                                {user.role === "admin" ? (
                                    <Shield className="h-6 w-6 text-primary" />
                                ) : (
                                    <User className="h-6 w-6 text-primary" />
                                )}
                            </div>
                            <div>
                                <CardTitle className="capitalize">{user.role === "admin" ? t('common.admin') : t('common.accountant')} {t('common.settingsPage.account')}</CardTitle>
                                <CardDescription>{t('common.settingsPage.updateDesc')}</CardDescription>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={(e) => handleUpdate(user._id, e)} className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor={`name-${user._id}`}>{t('common.settingsPage.name')}</Label>
                                        <Input id={`name-${user._id}`} name="name" defaultValue={user.name} required />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor={`email-${user._id}`}>{t('common.settingsPage.email')}</Label>
                                        <Input id={`email-${user._id}`} name="email" type="email" defaultValue={user.email} required />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor={`password-${user._id}`}>{t('common.settingsPage.password')}</Label>
                                    <div className="relative">
                                        <Key className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            id={`password-${user._id}`}
                                            name="password"
                                            type="password"
                                            className="pl-10"
                                            placeholder="••••••••"
                                        />
                                    </div>
                                </div>
                                <Button type="submit" disabled={updatingId === user._id} className="w-full md:w-auto">
                                    {updatingId === user._id ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            {t('common.settingsPage.save')}
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 className="mr-2 h-4 w-4" />
                                            {t('common.settingsPage.update')} {user.role === "admin" ? t('common.admin') : t('common.accountant')}
                                        </>
                                    )}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    )
}
