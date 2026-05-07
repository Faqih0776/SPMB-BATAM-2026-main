"use client"

import { ReactNode } from "react"
import { Separator } from "@/components/ui/separator"

interface AdminLayoutProps {
  children: ReactNode
  title?: string
  description?: string
}

export function AdminLayout({ children, title, description }: AdminLayoutProps) {
  return (
    <div className="flex-1 space-y-4 p-3 sm:p-4 pt-4 sm:pt-6 min-w-0 overflow-x-hidden">
      {(title || description) && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 min-w-0">
          <div className="min-w-0">
            {title && <h2 className="text-2xl sm:text-3xl font-bold tracking-tight break-words">{title}</h2>}
            {description && <p className="text-muted-foreground">{description}</p>}
          </div>
        </div>
      )}
      {children}
    </div>
  )
}
