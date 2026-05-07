import * as React from "react"
import { cn } from "@/lib/utils"

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "gradient" | "bordered"
  hover?: boolean
}

const GlassCard = React.forwardRef<HTMLDivElement, GlassCardProps>(
  ({ className, variant = "default", hover = true, children, ...props }, ref) => {
    const variantStyles = {
      default: "glass-card",
      gradient: "bg-gradient-to-br from-primary/5 to-accent/5 backdrop-blur-md border border-primary/20",
      bordered: "bg-card/80 backdrop-blur-sm border-2 border-primary/30",
    }

    return (
      <div
        ref={ref}
        className={cn(
          "rounded-2xl p-6 transition-all duration-300",
          variantStyles[variant],
          hover && "hover:scale-[1.02] hover:shadow-2xl cursor-pointer",
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  }
)
GlassCard.displayName = "GlassCard"

export { GlassCard }
