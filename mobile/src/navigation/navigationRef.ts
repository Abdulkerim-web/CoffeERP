import { createNavigationContainerRef } from '@react-navigation/native';

export const rootNavigationRef = createNavigationContainerRef<Record<string, object | undefined>>();

export function navigateRoot(name: string, params?: Record<string, unknown>): void {
  if (rootNavigationRef.isReady()) {
    rootNavigationRef.navigate(name, params);
  }
}

