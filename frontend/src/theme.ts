// FinnSol Brutalist Mobile theme tokens - stark, high-contrast industrial palette.
export const colors = {
  surface: "#FFFFFF",
  onSurface: "#111111",
  surfaceSecondary: "#F5F5F5",
  onSurfaceSecondary: "#111111",
  surfaceTertiary: "#E0E0E0",
  onSurfaceTertiary: "#444444",
  surfaceInverse: "#111111",
  onSurfaceInverse: "#FFFFFF",
  brand: "#FF4500",
  onBrand: "#FFFFFF",
  brandTertiary: "#FFEAE3",
  success: "#0B8A00",
  warning: "#FFB800",
  error: "#E60000",
  border: "#E0E0E0",
  borderStrong: "#111111",
  divider: "#E0E0E0",
  muted: "#6B6B6B",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const fonts = {
  regular: "System",
  mono: "Courier",
} as const;

export const type = {
  sm: 12,
  base: 14,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;
