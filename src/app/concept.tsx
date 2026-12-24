import { patchSettings, useData } from '@/store/store';
import { Button, Note, Section } from '@/ui/kit';
import { SubScreen } from '@/ui/screen';
import { T } from '@/ui/text';

export default function Concept() {
  const { settings } = useData();
  return (
    <SubScreen title="Plan the whole trip once">
      <Note tone="alert">This is a concept. It isn’t built, and nothing here is for sale.</Note>
      <Section first>
        <T>You reused a past routine by hand. Daybreak Plus would draft a week of plans around the obligations you enter, using timing you’ve already picked, and keep templates for trips you repeat.</T>
        <T c="muted">We’re weighing $4.99 a month or $34.99 a year. Logging, planning, comparisons, group weeks, export and privacy would stay free.</T>
      </Section>
      <Section>
        <T v="head" heading>Would you want it?</T>
        <Button kind={settings.conceptInterest === 'interested' ? 'primary' : 'outline'} label="I’d want this" onPress={() => patchSettings({ conceptInterest: 'interested' })} />
        <Button kind={settings.conceptInterest === 'not-interested' ? 'primary' : 'outline'} label="Not for me" onPress={() => patchSettings({ conceptInterest: 'not-interested' })} />
        <T v="small" c="muted" role="status">{settings.conceptInterest ? 'Noted on this device only. Nothing was sent, and it isn’t a purchase.' : 'Your answer stays on this device.'}</T>
      </Section>
    </SubScreen>
  );
}
