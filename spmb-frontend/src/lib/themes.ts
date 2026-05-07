/**
 * Theme configuration and utilities
 */

export const THEMES = {
  TECH: 'tech',
  LUXURY: 'luxury',
  MODERN: 'modern',
  MODERN_UI: 'modern-ui',
  SIMPLE: 'simple'
} as const

export type ThemeType = typeof THEMES[keyof typeof THEMES]

export interface ThemeConfig {
  id: ThemeType
  name: string
  icon: string
  description: string
}

export const THEME_CONFIGS: Record<ThemeType, ThemeConfig> = {
  [THEMES.TECH]: {
    id: THEMES.TECH,
    name: 'Tech',
    icon: '💻',
    description: 'Modern tech theme dengan glassmorphism'
  },
  [THEMES.LUXURY]: {
    id: THEMES.LUXURY,
    name: 'Luxury',
    icon: '💎',
    description: 'Elegant dan premium design'
  },
  [THEMES.MODERN]: {
    id: THEMES.MODERN,
    name: 'Modern',
    icon: '✨',
    description: 'Bersih dan minimalis'
  },
  [THEMES.MODERN_UI]: {
    id: THEMES.MODERN_UI,
    name: 'Modern UI',
    icon: '🎨',
    description: 'UI modern yang menarik'
  },
  [THEMES.SIMPLE]: {
    id: THEMES.SIMPLE,
    name: 'Simple',
    icon: '🎯',
    description: 'Simpel dan fokus fungsi'
  }
}
