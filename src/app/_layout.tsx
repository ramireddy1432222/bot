import '@/global.css';
import '@/lib/nativewind-interop';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { useIsSignedIn } from '@/lib/session';

SplashScreen.preventAutoHideAsync();

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const isSignedIn = useIsSignedIn();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }}>
        {/* Signed out only: once signed in, going back to any of these lands on the dashboard. */}
        <Stack.Protected guard={!isSignedIn} redirectTo="/admin-dashboard">
          <Stack.Screen name="index" />
          <Stack.Screen name="explore" />
          <Stack.Screen name="login" />
          <Stack.Screen name="forgot-password" />
        </Stack.Protected>

        {/* Signed in only: the way out is Logout. */}
        <Stack.Protected guard={isSignedIn} redirectTo="/login">
          <Stack.Screen name="admin-dashboard" options={{ gestureEnabled: false }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
