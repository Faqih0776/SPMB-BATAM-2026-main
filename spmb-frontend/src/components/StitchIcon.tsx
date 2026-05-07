import React from "react";
import Image from "next/image";

interface StitchIconProps {
  name: string;
  size?: number;
  color?: string;
  className?: string;
  style?: React.CSSProperties;
}

// Icon name to asset mapping
const ICON_MAP: Record<string, string> = {
  home: "/assets/stitch-icons/82f2f5a766224f809fa2ae7ff94b8667_Halaman_Utama.webp",
  school: "/assets/stitch-icons/945104f76964453ea0635ead70514ce_Pemilihan_Sekolah.webp",
  user: "/assets/stitch-icons/user_icon.webp",
  maps: "/assets/stitch-icons/maps_icon.webp",
  notification: "/assets/stitch-icons/notification_icon.webp",
  settings: "/assets/stitch-icons/settings_icon.webp",
  mail: "/assets/stitch-icons/mail_icon.webp",
  phone: "/assets/stitch-icons/phone_icon.webp",
  shield: "/assets/stitch-icons/shield_icon.webp",
  bell: "/assets/stitch-icons/bell_icon.webp",
  calendar: "/assets/stitch-icons/calendar_icon.webp",
  trophy: "/assets/stitch-icons/trophy_icon.webp",
  download: "/assets/stitch-icons/download_icon.webp",
  alert: "/assets/stitch-icons/alert_icon.webp",
  help: "/assets/stitch-icons/help_icon.webp",
  key: "/assets/stitch-icons/key_icon.webp",
  search: "/assets/stitch-icons/search_icon.webp",
  achievement: "/assets/stitch-icons/achievement_icon.webp",
  dashboard: "/assets/stitch-icons/dashboard_icon.webp",
  document: "/assets/stitch-icons/document_icon.webp",
  upload: "/assets/stitch-icons/upload_icon.webp",
  check: "/assets/stitch-icons/check_icon.webp",
  close: "/assets/stitch-icons/close_icon.webp",
  edit: "/assets/stitch-icons/edit_icon.webp",
  delete: "/assets/stitch-icons/delete_icon.webp",
};

export default function StitchIcon({
  name,
  size = 24,
  color = "#000000",
  className = "",
  style,
}: StitchIconProps) {
  const iconSrc = ICON_MAP[name];

  if (!iconSrc) {
    // Fallback for unmapped icons
    return (
      <div
        className={className}
        style={{
          width: size,
          height: size,
          backgroundColor: "#e5e7eb",
          borderRadius: "4px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          ...style,
        }}
      >
        <span
          style={{
            fontSize: size / 2,
            color: "#9ca3af",
          }}
        >
          ?
        </span>
      </div>
    );
  }

  return (
    <div
      className={`stitch-icon ${className}`}
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      <Image
        src={iconSrc}
        alt={name}
        width={size}
        height={size}
        style={{
          filter: color !== "#000000" ? `brightness(0) saturate(100%) hue-rotate(${getColorHue(color)}deg)` : undefined,
          maxWidth: "100%",
          maxHeight: "100%",
        }}
        className="stitch-icon-img"
      />
    </div>
  );
}

// Helper function to approximate hue rotation for color tinting
function getColorHue(color: string): number {
  const colorMap: Record<string, number> = {
    "#ffffff": 0,
    "#2463eb": 217, // primary blue
    "#6366f1": 238, // secondary indigo
    "#f59e0b": 45, // accent yellow
    "#22d3ee": 180, // cyan
    "#f472b6": 330, // pink
    "#a3e635": 84, // lime
    "#3b82f6": 217, // blue
    "#10b981": 150, // green
    "#ef4444": 0, // red
  };
  return colorMap[color.toLowerCase()] || 0;
}
