import { useRouter } from 'expo-router';
import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useClock, useStore } from '@/store/store';
import { fmtDay } from '@/domain/time.ts';
import { IconButton, Note } from './kit';
import { Icon, Logo } from './icons';
import { T } from './text';
import { day, GUTTER, MAX_WIDTH, Tone, usePalette, useTextScale, type Palette } from './theme';

/** Phone-width column. On a desktop browser it sits in the middle of the page. */
export function Column({ children, palette = day }: { children: ReactNode; palette?: Palette }) {
  return (
    <Tone palette={palette}>
      <View style={{ flex: 1, backgroundColor: Platform.OS === 'web' ? '#DCDCD4' : palette.bg, alignItems: 'center' }}>
        <View style={{ flex: 1, width: '100%', maxWidth: MAX_WIDTH, backgroundColor: palette.bg }}>{children}</View>
      </View>
    </Tone>
  );
}

function StorageNotice() {
  const { saveFailed, damaged, tooNew } = useStore();
  if (!saveFailed && !damaged.length && !tooNew) return null;
  return (
    <View style={{ paddingHorizontal: GUTTER, paddingBottom: 12 }}>
      <Note tone="alert">
        {tooNew
          ? 'This data was saved by a newer version of Daybreak. Update the app to change it. Edits here will not be kept.'
          : saveFailed
            ? 'The last change could not be saved on this device. Free up storage, then make the change again.'
            : `Some saved records could not be read (${damaged.join(', ')}). A copy was kept on this device.`}
      </Note>
    </View>
  );
}

/** The four main screens share this header. */
export function TabScreen({ children, palette = day, hero }: { children: ReactNode; palette?: Palette; hero?: ReactNode }) {
  return (
    <Column palette={palette}>
      <TabBody hero={hero}>{children}</TabBody>
    </Column>
  );
}

function TabBody({ children, hero }: { children: ReactNode; hero?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const p = usePalette();
  const { kind } = useStore();
  const { today } = useClock();
  const scale = useTextScale();
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 32 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: GUTTER, paddingRight: 10, minHeight: 56 }}>
        <Logo />
        <T v="strong" style={{ fontSize: 20, lineHeight: 26, letterSpacing: -0.8, marginLeft: 8, flex: 1 }} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          daybreak
        </T>
        {kind === 'demo' ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Demo profile, ${fmtDay(today)}. Open demo controls`} onPress={() => router.push('/demo')} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }}>
            <View style={{ borderWidth: 1.5, borderColor: p.control, borderStyle: 'dashed', borderRadius: 6, paddingHorizontal: 9, paddingVertical: 4 }}>
              <T v="tiny" num maxFontSizeMultiplier={1.4}>
                {scale > 1.2 ? 'Demo' : `Demo · ${fmtDay(today)}`}
              </T>
            </View>
          </Pressable>
        ) : (
          <T v="small" c="muted" num>
            {fmtDay(today)}
          </T>
        )}
        <IconButton icon="person" label="Profile and privacy" onPress={() => router.push('/profile')} />
      </View>
      <StorageNotice />
      {hero}
      <View style={{ paddingHorizontal: GUTTER }}>{children}</View>
    </ScrollView>
  );
}

/** Secondary screens: a back control, a title and a scrolling body. */
export function SubScreen({ children, title, palette = day, footer }: { children: ReactNode; title: string; palette?: Palette; footer?: ReactNode }) {
  return (
    <Column palette={palette}>
      <SubBody title={title} footer={footer}>
        {children}
      </SubBody>
    </Column>
  );
}

export function useGoBack(fallback: '/' | '/patterns' | '/league' | '/tonight' | '/profile' = '/') {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace(fallback));
}

/** Back to Today, clearing whatever was stacked on top. Works on a page opened by link too. */
export function useGoHome() {
  const router = useRouter();
  return () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };
}

function SubBody({ children, title, footer }: { children: ReactNode; title: string; footer?: ReactNode }) {
  const p = usePalette();
  const back = useGoBack();
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ paddingHorizontal: 10, minHeight: 52, flexDirection: 'row' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={{ minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="back" color={p.ink} />
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 40 }}>
          <T v="title" heading style={{ marginBottom: 10 }}>
            {title}
          </T>
          <StorageNotice />
          {children}
        </ScrollView>
        {footer ? <View style={{ paddingHorizontal: GUTTER, paddingVertical: 12, borderTopWidth: 1, borderColor: p.line, gap: 8 }}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
