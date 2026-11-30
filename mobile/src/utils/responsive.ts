export interface ResponsiveMetrics {
  width: number;
  height: number;
  isCompact: boolean;
  isTablet: boolean;
  isWide: boolean;
  isLandscape: boolean;
  horizontalPadding: number;
  contentMaxWidth: number;
  kpiColumns: 1 | 2 | 4;
  cardColumns: 1 | 2;
  metaColumns: 1 | 2 | 3 | 4;
  drawerWidth: number;
}

export function computeResponsiveMetrics(width: number, height: number): ResponsiveMetrics {
  const isCompact = width < 380;
  const isTablet = width >= 720;
  const isWide = width >= 960;
  const isLandscape = width > height;

  const horizontalPadding = isTablet ? 24 : isCompact ? 12 : 16;
  const kpiColumns: 1 | 2 | 4 =
    isTablet || (isLandscape && width >= 660) ? 4 : width < 310 ? 1 : 2;
  const cardColumns: 1 | 2 = isTablet ? 2 : 1;
  const metaColumns: 1 | 2 | 3 | 4 =
    width >= 900 ? 4 : width >= 620 ? 3 : width < 320 ? 1 : 2;
  const drawerWidth = isWide ? 272 : Math.min(312, Math.round(width * 0.84));

  return {
    width,
    height,
    isCompact,
    isTablet,
    isWide,
    isLandscape,
    horizontalPadding,
    contentMaxWidth: 1080,
    kpiColumns,
    cardColumns,
    metaColumns,
    drawerWidth,
  };
}

