import { Platform } from "react-native";

export const COLORS = {
  // Primary Medical Calm Palette
  sage: "#2A7B76",
  sageDark: "#1D5A56",
  sageLight: "#3E9892",
  mint: "#E6F4F1",
  mintBorder: "#C5E2DC",

  // Surfaces & Canvas
  canvas: "#F4F8F7",
  surface: "#FFFFFF",
  surfaceTint: "#F9FCFB",
  border: "#DCE7E4",
  borderSoft: "#EAF1EF",

  // Typography
  ink: "#162436",
  inkSecondary: "#3E5063",
  muted: "#64748B",
  mutedLight: "#94A3B8",

  // Therapeutic Accents
  coral: "#E07A5F",
  coralSoft: "#FDF1EE",
  coralBorder: "#F5D4CB",

  amber: "#D99B26",
  amberSoft: "#FEF7E8",
  amberBorder: "#F7DFAA",

  lavender: "#7F73B5",
  lavenderSoft: "#F2EFFA",

  sky: "#4B8FB0",
  skySoft: "#EBF5FA",

  success: "#218358",
  successSoft: "#E9F7F0",
  danger: "#C84B4B",
  dangerSoft: "#FDEEEE",
};

export const RADII = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const SHADOWS = {
  card: Platform.select({
    ios: {
      shadowColor: "#162436",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.06,
      shadowRadius: 20,
    },
    android: {
      elevation: 3,
    },
    default: {
      shadowColor: "#162436",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.06,
      shadowRadius: 20,
    },
  }),
  soft: Platform.select({
    ios: {
      shadowColor: "#2A7B76",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
    },
    android: {
      elevation: 2,
    },
    default: {
      shadowColor: "#2A7B76",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
    },
  }),
};
