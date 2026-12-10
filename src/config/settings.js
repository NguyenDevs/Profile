export const SETTINGS_COOKIE = 'nd_appearance'

export const BACKGROUND_STYLES = [
  { value: 'aurora', label: 'Aurora' },
  { value: 'ascii', label: 'ASCII' },
  { value: 'liquid', label: 'Liquid' },
  { value: 'minimal', label: 'Minimal' },
]

export const THEME_ORDER = ['violet', 'cyan', 'emerald', 'rose', 'amber', 'mono']

export const THEMES = {
  violet: {
    label: 'Violet',
    accent: '#a78bfa',
    accent2: '#7c3aed',
    accent3: '#c4b5fd',
    borderHover: 'rgba(167, 139, 250, 0.55)',
    colors: ['128,80,220', '100,50,190', '60,30,150', '120,65,200', '50,25,140', '110,60,210'],
  },
  cyan: {
    label: 'Cyan',
    accent: '#67e8f9',
    accent2: '#0891b2',
    accent3: '#a5f3fc',
    borderHover: 'rgba(103, 232, 249, 0.55)',
    colors: ['45,140,190', '30,110,170', '25,80,140', '40,160,200', '20,70,120', '46,160,200'],
  },
  emerald: {
    label: 'Emerald',
    accent: '#6ee7b7',
    accent2: '#059669',
    accent3: '#a7f3d0',
    borderHover: 'rgba(110, 231, 183, 0.55)',
    colors: ['40,160,120', '30,130,100', '20,100,80', '45,180,130', '15,80,70', '40,200,140'],
  },
  rose: {
    label: 'Rose',
    accent: '#fda4af',
    accent2: '#e11d48',
    accent3: '#fecdd3',
    borderHover: 'rgba(253, 164, 175, 0.55)',
    colors: ['190,70,110', '160,50,90', '130,35,70', '200,80,120', '120,30,60', '210,90,130'],
  },
  amber: {
    label: 'Amber',
    accent: '#fcd34d',
    accent2: '#f59e0b',
    accent3: '#fde68a',
    borderHover: 'rgba(252, 211, 77, 0.55)',
    colors: ['200,140,50', '170,110,40', '140,90,30', '210,160,60', '120,80,25', '220,170,70'],
  },
  mono: {
    label: 'Mono',
    accent: '#d4d4d8',
    accent2: '#a1a1aa',
    accent3: '#e4e4e7',
    borderHover: 'rgba(212, 212, 216, 0.55)',
    colors: ['150,150,160', '120,120,130', '90,90,100', '170,170,180', '80,80,90', '180,180,190'],
  },
}

export const DEFAULT_SETTINGS = {
  theme: 'violet',
  customColor: '#a78bfa',
  rgbMode: false,
  backgroundStyle: 'aurora',
  backgroundMotion: true,
  backgroundIntensity: 60,
  glassStrength: 60,
  glassTint: 8,
}
