import { Tabs } from 'expo-router/js-tabs';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/ui/icons';
import { T } from '@/ui/text';
import { day, dusk, MAX_WIDTH, sheet, Tone } from '@/ui/theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Today', icon: 'today' },
  { name: 'patterns', title: 'Patterns', icon: 'patterns' },
  { name: 'league', title: 'League', icon: 'league' },
  { name: 'tonight', title: 'Tonight', icon: 'tonight' },
];

type BarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

function TabBar({ state, navigateToTab }: BarProps) {
  const insets = useSafeAreaInsets();
  const active = state.routes[state.index]?.name;
  // The bar takes the tone of the screen above it.
  const p = active === 'tonight' ? dusk : active === 'league' ? sheet : day;
  return (
    <Tone palette={p}>
      <View style={{ backgroundColor: Platform.OS === 'web' ? '#DCDCD4' : p.bg, alignItems: 'center' }}>
        <View accessibilityRole="tablist" style={{ width: '100%', maxWidth: MAX_WIDTH, flexDirection: 'row', backgroundColor: p.bg, borderTopWidth: 1, borderColor: p.line, paddingBottom: Math.max(6, insets.bottom), paddingTop: 6 }}>
          {TABS.map((t) => {
            const route = state.routes.find((r) => r.name === t.name)!;
            const on = active === t.name;
            return (
              <Pressable
                key={t.name}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                aria-selected={on}
                accessibilityLabel={t.title}
                onPress={() => navigateToTab(route.key)}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 50 }}>
                <Icon name={t.icon} color={on ? p.accent : p.muted} weight={on ? 2.2 : 1.7} />
                <T v="tiny" c={on ? 'accent' : 'muted'} maxFontSizeMultiplier={1.2} numberOfLines={1}>
                  {t.title}
                </T>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Tone>
  );
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title, sceneStyle: { backgroundColor: (t.name === 'tonight' ? dusk : t.name === 'league' ? sheet : day).bg } }} />
      ))}
    </Tabs>
  );
}
