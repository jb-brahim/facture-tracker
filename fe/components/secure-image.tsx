"use client"

import { useEffect, useState } from "react"
import api from "@/lib/api"
import { Loader2, FileWarning } from "lucide-react"

interface SecureImageProps {
  imageId: string
  className?: string
  alt?: string
}

export function SecureImage({ imageId, className, alt = "Invoice image" }: SecureImageProps) {
  const [src, setSrc] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [contentType, setContentType] = useState<string | null>(null)

  useEffect(() => {
    let objectUrl: string | null = null

    const fetchImage = async () => {
      if (!imageId || imageId === "undefined") {
        setLoading(false)
        return
      }
      try {
        const response = await api.get(`/invoices/image/${imageId}`, {
          responseType: "blob",
        })
        const type = response.data.type
        setContentType(type)
        objectUrl = URL.createObjectURL(response.data)
        setSrc(objectUrl)
      } catch (err) {
        console.error("Failed to load secure image", err)
        setError(true)
      } finally {
        setLoading(false)
      }
    }

    fetchImage()

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [imageId])

  if (loading) {
    return (
      <div className={`flex items-center justify-center bg-muted rounded ${className}`}>
        <Loader2 className="h-4 w-4 animate-spin text-primary" />
      </div>
    )
  }

  if (error) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-muted rounded text-muted-foreground p-2 ${className}`}
      >
        <FileWarning className="h-4 w-4 mb-1" />
        <span className="text-[10px]">Failed to load</span>
      </div>
    )
  }

  if (contentType?.includes("pdf")) {
    return (
      <iframe
        src={src + "#toolbar=0"}
        className={className}
        title={alt}
        style={{ border: "none" }}
      />
    )
  }

  return src ? <img src={src || "/placeholder.svg"} alt={alt} className={className} /> : null
}
