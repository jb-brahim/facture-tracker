"use client"

import { useState, useRef, useEffect, useMemo } from "react"
import { Building2, Search, ChevronDown, Check, X } from "lucide-react"
import { cn } from "@/lib/utils"

export interface SupplierOption {
  _id: string
  id?: string
  name: string
  matriculeFiscale?: string
}

interface SupplierComboboxProps {
  suppliers?: SupplierOption[]
  value?: string
  onChange: (value: string) => void
  placeholder?: string
  allowEmpty?: boolean
  id?: string
}

export function SupplierCombobox({
  suppliers = [],
  value = "",
  onChange,
  placeholder = "None / No Supplier (Optional)",
  allowEmpty = true,
  id,
}: SupplierComboboxProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const selected = useMemo(
    () => suppliers.find((s) => (s._id || s.id) === value),
    [suppliers, value]
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return suppliers
    return suppliers.filter(
      (s) =>
        s.name?.toLowerCase().includes(q) ||
        s.matriculeFiscale?.toLowerCase().includes(q)
    )
  }, [suppliers, query])

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => inputRef.current?.focus(), 0)
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("mousedown", handleClickOutside)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [open])

  const handleSelect = (supplierId: string) => {
    onChange(supplierId)
    setOpen(false)
    setQuery("")
  }

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger button */}
      <button
        id={id}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "flex w-full items-center justify-between gap-2 h-10 pl-9 pr-3 rounded-xl border border-border/60 bg-background text-sm text-left transition-all cursor-pointer",
          open
            ? "border-primary ring-2 ring-primary/15"
            : "hover:border-border focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
        )}
      >
        <Building2
          className={cn(
            "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 transition-colors",
            open ? "text-primary" : "text-muted-foreground"
          )}
        />
        <span className="flex-1 min-w-0 truncate">
          {selected ? (
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="font-medium text-foreground truncate">{selected.name}</span>
              {selected.matriculeFiscale && (
                <span className="text-xs font-mono text-muted-foreground shrink-0">
                  — {selected.matriculeFiscale}
                </span>
              )}
            </span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {allowEmpty && selected && (
            <span
              role="button"
              tabIndex={-1}
              title="Clear supplier"
              onClick={(e) => {
                e.stopPropagation()
                handleSelect("")
              }}
              className="p-0.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={cn(
              "h-4 w-4 text-muted-foreground transition-transform duration-150",
              open && "rotate-180 text-primary"
            )}
          />
        </span>
      </button>

      {/* Dropdown panel with search bar + 4-item scroll window */}
      {open && (
        <div
          className="absolute left-0 right-0 z-50 mt-1.5 rounded-xl border border-border/80 bg-popover text-popover-foreground shadow-xl overflow-hidden animate-in fade-in-0 zoom-in-95 duration-100"
          onWheel={(e) => e.stopPropagation()}
        >
          {/* Search Bar */}
          <div className="flex items-center gap-2 px-3 py-2 border-b border-border/60 bg-muted/25">
            <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search supplier name or MF..."
              className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Scrollable List: exactly 4 items visible (4 × 44px = 176px) */}
          <div className="max-h-[176px] overflow-y-auto overscroll-contain divide-y divide-border/30">
            {allowEmpty && !query.trim() && (
              <button
                type="button"
                onClick={() => handleSelect("")}
                className={cn(
                  "flex w-full items-center justify-between h-11 px-3 text-left text-xs transition-colors hover:bg-accent/60 cursor-pointer",
                  !value && "bg-primary/5 text-primary font-medium"
                )}
              >
                <span className="truncate text-muted-foreground italic">{placeholder}</span>
                {!value && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
              </button>
            )}

            {filtered.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">
                No supplier matches &ldquo;{query}&rdquo;
              </div>
            ) : (
              filtered.map((s) => {
                const sid = s._id || s.id || ""
                const isSelected = sid === value
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => handleSelect(sid)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 h-11 px-3 text-left transition-colors hover:bg-accent/60 cursor-pointer",
                      isSelected && "bg-primary/10"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "text-xs truncate leading-tight",
                          isSelected ? "font-semibold text-primary" : "font-medium text-foreground"
                        )}
                      >
                        {s.name}
                      </p>
                      {s.matriculeFiscale && (
                        <p className="text-[10px] font-mono text-muted-foreground truncate mt-0.5">
                          {s.matriculeFiscale}
                        </p>
                      )}
                    </div>
                    {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
