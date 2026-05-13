export const C = {
  // Brand & Core Colors
  brand: '#064e3b',     // Forest Green (Organic)
  brandDeep: '#064E3B', // Deep Woods
  brandSoft: '#F0FDF4', // Fresh Mint
  gold: '#F59E0B',
  danger: '#EF4444',
  white: '#FFFFFF',
  black: '#000000',
  slateDefault: '#64748B',
  slateSoft: 'rgba(148, 163, 184, 0.1)',
  goldSoft: 'rgba(245, 158, 11, 0.15)',
  dangerSoft: 'rgba(239, 68, 68, 0.15)',

  // Light Mode Palette (Garden Fresh)
  light: {
    screen: '#FDFCF6',    // Buttermilk Parchment
    card: '#FFFFFF',
    border: '#EBE8D8',    // Warm Stone
    ink: '#0F1F1A',      // Forest Black
    muted: '#6B746B',    // Sage Muted
    brandSoft: '#F1F5F2', // Botanical Soft
    accent: '#D97706',    // Burnt Honey
    brand: '#1E4D3E',     // Deep Juniper Green
    glass: 'rgba(255, 255, 255, 0.75)',
    glassDeep: 'rgba(253, 252, 246, 0.95)',
    cardGradient: ['#FFFFFF', '#FDFCF6'],
    mutedSubtle: 'rgba(15, 31, 26, 0.03)',
    goldSoft: 'rgba(217, 119, 6, 0.06)',
    dangerSoft: 'rgba(239, 68, 68, 0.06)',
  },

  // Dark Mode Palette (Forest Shadows)
  dark: {
    screen: '#0F1713',
    card: '#19211D',
    surfaceElevated: '#223029',
    border: '#223029',
    input: '#1C2621',
    ink: '#F1F5F9',
    muted: '#94A3B8',
    brandSoft: 'rgba(5, 150, 105, 0.1)',
    accent: '#34D399',
    glass: 'rgba(10, 15, 13, 0.5)',
    glassDeep: 'rgba(15, 23, 42, 0.9)',
    cardGradient: ['#19211D', '#0F1713'],
    mutedSubtle: 'rgba(255,255,255,0.05)',
    goldSoft: 'rgba(245, 158, 11, 0.15)',
    dangerSoft: 'rgba(239, 68, 68, 0.15)',
  },

  // Legacy/System Palettes
  slate: {
    50: '#F8FAFC',
    100: '#F1F5F9',
    200: '#E2E8F0',
    300: '#CBD5E1',
    400: '#94A3B8',
    500: '#64748B',
    600: '#475569',
    700: '#334155',
    800: '#1E293B',
    900: '#0F172A',
    950: '#0A0F0D',
  }
} as const;