import React from 'react';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';
import { rootNavigationRef } from './src/navigation/navigationRef';
import { colors } from './src/theme/tokens';

const FlavorDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.portalAccent,
    background: colors.bgBase,
    card: colors.bgSurface,
    text: colors.text1,
    border: colors.border,
    notification: colors.red,
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationContainer ref={rootNavigationRef} theme={FlavorDarkTheme}>
        <StatusBar style="light" />
        <AppNavigator />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
