"use client"

import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Languages } from "lucide-react"
import { useEffect } from "react"

export function LanguageSwitcher() {
    const { i18n, t } = useTranslation()

    const changeLanguage = (lng: string) => {
        i18n.changeLanguage(lng)
        // Update direction based on language
        document.documentElement.dir = lng === "ar" ? "rtl" : "ltr"
        document.documentElement.lang = lng
    }

    // Initialize direction on load
    useEffect(() => {
        if (i18n.language) {
            document.documentElement.dir = i18n.language === "ar" ? "rtl" : "ltr"
            document.documentElement.lang = i18n.language
        }
    }, [i18n.language])

    const languages = [
        { code: "en", label: "English" },
        { code: "fr", label: "Français" },
        { code: "ar", label: "العربية" },
    ]

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-xl hover:bg-accent/50 w-9 h-9">
                    <Languages className="h-4 w-4" />
                    <span className="sr-only">{t('common.language')}</span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {languages.map((lang) => (
                    <DropdownMenuItem
                        key={lang.code}
                        onClick={() => changeLanguage(lang.code)}
                        className={`cursor-pointer ${i18n.language === lang.code ? "bg-accent" : ""}`}
                    >
                        {lang.label}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    )
}
