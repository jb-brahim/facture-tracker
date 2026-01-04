"use client"

import { useState } from "react"
import { useCreateSite } from "@/hooks/use-sites"
import { Button } from "@/components/ui/button"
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
                        <Plus className="mr-2 h-4 w-4" /> New Site
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] rounded-3xl border-border/50">
                <form onSubmit={handleSubmit}>
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Building2 className="h-5 w-5 text-primary" />
                            Add Construction Site
                        </DialogTitle>
                        <DialogDescription>
                            Create a new project site to organize your invoices.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-6 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="name">Site Name</Label>
                            <Input id="name" name="name" placeholder="e.g., Central Park Towers" required className="rounded-xl" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="location">Location</Label>
                            <Input id="location" name="location" placeholder="e.g., Downtown District" className="rounded-xl" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="description">Description (Optional)</Label>
                            <Input id="description" name="description" placeholder="Project details..." className="rounded-xl" />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="submit" disabled={createSite.isPending} className="w-full rounded-xl">
                            {createSite.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Site"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
