"use client";

import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  description?: string;
  className?: string;
  color?: "blue" | "green" | "purple" | "emerald" | "amber" | "red";
  trend?: {
    value: number;
    isPositive: boolean;
  };
}

export function StatsCard({
  title,
  value,
  icon: Icon,
  description,
  className,
  color = "blue",
  trend,
}: StatsCardProps) {
  const colorStyles = {
    blue: "bg-blue-100 text-blue-600",
    green: "bg-green-100 text-green-600",
    purple: "bg-purple-100 text-purple-600",
    emerald: "bg-emerald-100 text-emerald-600",
    amber: "bg-amber-100 text-amber-600",
    red: "bg-red-100 text-red-600",
  };

  return (
    <div
      className={cn(
        "rounded-2xl border bg-white p-4 sm:p-6 shadow-sm hover:shadow-md transition-all duration-300",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] sm:text-xs font-black text-slate-400 uppercase tracking-widest truncate">{title}</p>
          <div className="flex items-center gap-2 mt-1 sm:mt-2">
            <h3 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight truncate leading-none">{value}</h3>
            {trend && (
              <span className={cn(
                "text-[9px] sm:text-xs font-black px-1.5 py-0.5 rounded-lg flex items-center gap-0.5",
                trend.isPositive ? "bg-emerald-50 text-emerald-600 border border-emerald-100" : "bg-rose-50 text-rose-600 border border-rose-100"
              )}>
                {trend.isPositive ? "↑" : "↓"} {trend.value}%
              </span>
            )}
          </div>
          {description && (
            <p className="mt-1 sm:mt-1.5 text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-tight truncate">{description}</p>
          )}
        </div>
        <div
          className={cn(
            "flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl shrink-0 transition-transform group-hover:scale-110",
            colorStyles[color],
          )}
        >
          <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
        </div>
      </div>
    </div>
  );
}
