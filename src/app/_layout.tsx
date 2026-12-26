import Newsreader300 from '@expo-google-fonts/newsreader/300Light/Newsreader_300Light.ttf';
import Newsreader400 from '@expo-google-fonts/newsreader/400Regular/Newsreader_400Regular.ttf';
import Instrument400 from '@expo-google-fonts/instrument-sans/400Regular/InstrumentSans_400Regular.ttf';
import Instrument500 from '@expo-google-fonts/instrument-sans/500Medium/InstrumentSans_500Medium.ttf';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { boot, useStore } from '@/store/store';
import { font } from '@/ui/theme';
import { inArtifact } from '@/features/host.ts';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { status, data } = useStore();
  const [loaded, fontError] = useFonts({
    [font.serifLight]: Newsreader300,
    [font.serif]: Newsreader400,
    [font.sans]: Instrument400,
    [font.sansMedium]: Instrument500,
  });
  const ready = status === 'ready' && (loaded || !!fontError);

  useEffect(() => {
    void boot();
    // Keeps the exported browser preview usable offline.
    if (Platform.OS === 'web' && !__DEV__ && !inArtifact && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: '#F8F6EE' }} />;
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F8F6EE' } }}>
        <Stack.Protected guard={!data}>
          <Stack.Screen name="welcome" options={{ title: 'Daybreak', animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={!!data}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="log" options={{ presentation: 'modal', title: 'Morning log' }} />
          <Stack.Screen name="demo" options={{ presentation: 'modal', title: 'Demo controls' }} />
          <Stack.Screen name="profile" options={{ title: 'Profile and privacy' }} />
          <Stack.Screen name="health" options={{ title: 'Apple Health' }} />
          <Stack.Screen name="compare" options={{ title: 'Compare nights' }} />
          <Stack.Screen name="concept" options={{ title: 'Plus concept' }} />
          <Stack.Screen name="night/[id]" options={{ title: 'Night' }} />
          <Stack.Screen name="experiment/new" options={{ title: 'New experiment' }} />
          <Stack.Screen name="experiment/[id]" options={{ title: 'Experiment' }} />
          <Stack.Screen name="league/new" options={{ title: 'New week' }} />
          <Stack.Screen name="league/[id]" options={{ title: 'League week' }} />
          <Stack.Screen name="league/slate" options={{ title: 'Pick five nights' }} />
        </Stack.Protected>
      </Stack>
    </SafeAreaProvider>
  );
}
