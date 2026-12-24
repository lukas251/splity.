import { Outfit_200ExtraLight, Outfit_300Light, Outfit_400Regular, useFonts } from '@expo-google-fonts/outfit';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useCallback, useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppProvider } from '../state';
import { color } from '../ui/theme';

SplashScreen.preventAutoHideAsync();
SystemUI.setBackgroundColorAsync(color.black).catch(() => {});

export default function Layout() {
  const [fontsReady, fontError] = useFonts({ Outfit_200ExtraLight, Outfit_300Light, Outfit_400Regular });
  const [dataReady, setDataReady] = useState(false);
  const onReady = useCallback(() => setDataReady(true), []);
  const ready = (fontsReady || !!fontError) && dataReady;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: color.black }}>
      <StatusBar style="light" />
      <AppProvider onReady={onReady}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.black } }}>
          <Stack.Screen name="processing" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="result/[id]" options={{ animation: 'fade_from_bottom' }} />
          <Stack.Screen name="player" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="pro" options={{ presentation: 'modal' }} />
          <Stack.Screen name="privacy" options={{ presentation: 'modal' }} />
        </Stack>
      </AppProvider>
    </GestureHandlerRootView>
  );
}
