import { useState } from 'react';
import { View } from 'react-native';

import { fmtClock, zoneCity } from '@/domain/time.ts';
import { deviceZone, useClock } from '@/store/store';
import { Button, Input, Row } from '@/ui/kit';
import { T } from '@/ui/text';

const ZONES = [
  'America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu',
  'America/Halifax', 'America/Toronto', 'America/Vancouver', 'America/Mexico_City', 'America/Puerto_Rico', 'America/Bogota', 'America/Sao_Paulo', 'America/Argentina/Buenos_Aires',
  'Europe/London', 'Europe/Dublin', 'Europe/Lisbon', 'Europe/Madrid', 'Europe/Paris', 'Europe/Berlin', 'Europe/Rome', 'Europe/Stockholm', 'Europe/Athens', 'Europe/Istanbul',
  'Africa/Lagos', 'Africa/Cairo', 'Africa/Johannesburg', 'Africa/Nairobi', 'Asia/Jerusalem', 'Asia/Dubai', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Dhaka', 'Asia/Bangkok',
  'Asia/Singapore', 'Asia/Manila', 'Asia/Shanghai', 'Asia/Seoul', 'Asia/Tokyo', 'Australia/Perth', 'Australia/Sydney', 'Pacific/Auckland', 'UTC',
];

/** Shows the current zone and opens a short searchable list in place. */
export function ZonePicker({ value, onChange, label = 'Time zone' }: { value: string; onChange: (zone: string) => void; label?: string }) {
  const { now } = useClock();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase().replace(/\s+/g, '_');
  const list = [...new Set([value, deviceZone(), ...ZONES])].filter((z) => z.toLowerCase().includes(q)).slice(0, 6);
  if (!open) return <Row left={label} right={`${zoneCity(value)} time`} onPress={() => setOpen(true)} last />;
  return (
    <View style={{ paddingVertical: 12, gap: 6 }}>
      <T v="strong">{label}</T>
      <Input label="Search time zones by city" value={query} onChange={setQuery} placeholder="City, like Denver or Tokyo" />
      {list.map((z) => (
        <Row
          key={z}
          left={zoneCity(z)}
          detail={`${fmtClock(now, z)} there now`}
          right={z === value ? 'Current' : ''}
          onPress={() => {
            onChange(z);
            setOpen(false);
            setQuery('');
          }}
        />
      ))}
      {list.length === 0 ? <T v="small" c="muted">No match. Try the largest city in the same zone.</T> : null}
      <Button kind="quiet" label="Close" onPress={() => setOpen(false)} />
    </View>
  );
}
