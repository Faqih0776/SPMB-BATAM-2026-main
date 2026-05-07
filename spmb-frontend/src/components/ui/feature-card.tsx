import * as React from "react"
import { cn } from "@/lib/utils"
import { GlassCard } from "@/components/ui/glass-card"
import { ModernBadge } from "@/components/ui/modern-badge"

export interface FeatureCardProps {
  icon: React.ReactNode
  title: string
  description: string
  badge?: string
  badgeVariant?: "default" | "success" | "warning" | "destructive" | "glow"
  variant?: "default" | "gradient" | "bordered"
  className?: string
}

export function FeatureCard({
  icon,
  title,
  description,
  badge,
  badgeVariant = "default",
  variant = "default",
  className,
}: FeatureCardProps) {
  return (
    <GlassCard variant={variant} className={cn("group relative overflow-hidden", className)}>
      {/* Background gradient on hover */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/0 via-accent/0 to-primary/0 opacity-0 transition-opacity duration-500 group-hover:from-primary/5 group-hover:via-accent/5 group-hover:to-primary/5 group-hover:opacity-100" />

      <div className="relative">
        {/* Icon */}
        <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/10 to-accent/10 text-primary transition-all duration-300 group-hover:scale-110 group-hover:from-primary/20 group-hover:to-accent/20">
          {icon}
        </div>

        {/* Badge */}
        {badge && (
          <div className="mb-3">
            <ModernBadge variant={badgeVariant}>{badge}</ModernBadge>
          </div>
        )}

        {/* Content */}
        <h3 className="mb-2 text-xl font-bold text-foreground group-hover:text-primary transition-colors">
          {title}
        </h3>
        <p className="text-muted-foreground leading-relaxed">
          {description}
        </p>
      </div>

      {/* Decorative elements */}
      <div className="absolute -right-8 -bottom-8 h-24 w-24 rounded-full bg-gradient-to-br from-primary/5 to-accent/5 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
    </GlassCard>
  )
}
