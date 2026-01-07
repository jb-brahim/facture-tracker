"use client"

import { useState } from "react"
import { useCreateSite } from "@/hooks/use-sites"
import { Button } from "@/components/ui/button"
import { useTranslation } from "react-i18next"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Plus, Loader2, Building2 } from "lucide-react"
import { toast } from "sonner"

interface CreateSiteDialogProps {
    onSuccess?: (site: any) => void
    trigger?: React.ReactNode
}

export function CreateSiteDialog({ onSuccess, trigger }: CreateSiteDialogProps) {
    const [open, setOpen] = useState(false)
    const createSite = useCreateSite()
    const { t } = useTranslation()

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const formData = new FormData(e.currentTarget)
        const name = formData.get("name") as string
        const location = formData.get("location") as string
        const description = formData.get("description") as string

        try {
            const newSite = await createSite.mutateAsync({ name, location, description })
            toast.success("Construction site created successfully")
            setOpen(false)
            if (onSuccess) onSuccess(newSite)
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to create site")
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {trigger || (
                    <Button variant="outline" size="sm" className="rounded-xl">
                        <Plus className="mr-2 h-4 w-4" /> {t('sites.addSite')}
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] rounded-3xl border-border/50">
                <form onSubmit={handleSubmit}>
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Building2 className="h-5 w-5 text-primary" />
                            {t('sites.createTitle')}
                        </DialogTitle>
                        <DialogDescription>
                            {t('sites.createDescription')}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-6 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="name">{t('sites.name')}</Label>
                            <Input id="name" name="name" placeholder={t('sites.namePlaceholder')} required className="rounded-xl" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="location">{t('sites.location')}</Label>
                            <Input id="location" name="location" placeholder={t('sites.locationPlaceholder')} className="rounded-xl" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="description">{t('sites.desc')}</Label>
                            <Input id="description" name="description" placeholder={t('sites.descPlaceholder')} className="rounded-xl" />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="submit" disabled={createSite.isPending} className="w-full rounded-xl">
                            {createSite.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t('sites.submit')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
