import { useMemo } from "react";
import { useWindowDimensions } from "react-native";

export type Breakpoint = "compact" | "tablet" | "desktop";

export function useResponsive() {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const breakpoint: Breakpoint =
      width >= 1024 ? "desktop" : width >= 640 ? "tablet" : "compact";
    const isCompact = breakpoint === "compact";
    const isTablet = breakpoint === "tablet";
    const isDesktop = breakpoint === "desktop";
    const isSmallPhone = width < 360;
    const isLandscape = width > height;

    // Smooth responsive scaling clamped so text stays legible on 320px and crisp on 1440px+
    const baseRatio = Math.min(Math.max(width / 390, 0.86), 1.18);
    const scale = (size: number) => Math.round(size * baseRatio);

    const horizontalPadding = isDesktop ? 36 : isTablet ? 24 : isSmallPhone ? 12 : 16;
    const contentMaxWidth = isDesktop ? 1120 : isTablet ? 820 : 540;
    const formMaxWidth = isDesktop ? 760 : isTablet ? 660 : 520;

    return {
      width,
      height,
      breakpoint,
      isCompact,
      isTablet,
      isDesktop,
      isSmallPhone,
      isLandscape,
      scale,
      horizontalPadding,
      contentMaxWidth,
      formMaxWidth,
      gameColumns: isDesktop ? 4 : isTablet || isLandscape ? 2 : 2,
      relaxColumns: isDesktop || isTablet ? 3 : 1,
      cohortColumns: isDesktop ? 3 : isTablet ? 2 : 1,
    };
  }, [width, height]);
}
