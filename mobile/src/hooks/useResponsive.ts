import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { computeResponsiveMetrics, ResponsiveMetrics } from '../utils/responsive';

export type { ResponsiveMetrics };

export function useResponsive(): ResponsiveMetrics {
  const { width, height } = useWindowDimensions();
  return useMemo(() => computeResponsiveMetrics(width, height), [width, height]);
}
