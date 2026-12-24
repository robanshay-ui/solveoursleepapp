import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openProfile } from '@/store/store';
import { Button, Input } from '@/ui/kit';
import { Logo } from '@/ui/icons';
import { Landscape } from '@/ui/landscape';
import { Column } from '@/ui/screen';
import { T } from '@/ui/text';
import { GUTTER } from '@/ui/theme';

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (kind: 'local' | 'demo') => {
    setBusy(true);
    await openProfile(kind, name.trim());
    router.replace('/');
  };
  return (
    <Column>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
        <Landscape height={390} mood="day" sun={1} topInset={insets.top}>
          <View style={{ padding: GUTTER }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Logo />
              <T v="strong" style={{ fontSize: 20, letterSpacing: -0.8 }}>daybreak</T>
            </View>
            <T v="title" heading style={{ fontSize: 42, lineHeight: 45, marginTop: 26, maxWidth: 330 }}>
              Sleep that fits the week you actually have.
            </T>
          </View>
        </Landscape>
        <View style={{ paddingHorizontal: GUTTER, paddingTop: 24, gap: 14 }}>
          <T c="muted">
            Plan back from tomorrow’s first obligation, log what really happened, and see what your road trips, late shifts and early lifts do to your nights.
          </T>
          <T v="strong" style={{ marginTop: 4 }}>Nickname, if you want one</T>
          <Input label="Nickname, optional" value={name} onChange={setName} placeholder="Optional" maxLength={20} />
          <Button label="Start my own" disabled={busy} onPress={() => go('local')} />
          <Button kind="outline" label="Explore the demo" disabled={busy} onPress={() => go('demo')} />
          <T v="small" c="muted">
            No account and no wearable needed. Your records stay on this device. The demo uses made-up people and a month of made-up nights, stored separately.
          </T>
        </View>
      </ScrollView>
    </Column>
  );
}
