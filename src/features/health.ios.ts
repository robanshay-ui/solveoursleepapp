import { CategoryValueSleepAnalysis, isHealthDataAvailable, queryCategorySamples, requestAuthorization } from '@kingstinct/react-native-healthkit';

import type { HealthSample } from '@/domain/health.ts';

const SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis';

export function healthAvailable(): boolean {
  try {
    return isHealthDataAvailable();
  } catch {
    // A build without the native module, such as Expo Go.
    return false;
  }
}

const kindOf = (value: number): HealthSample['kind'] =>
  value === CategoryValueSleepAnalysis.inBed ? 'in-bed' : value === CategoryValueSleepAnalysis.awake ? 'awake' : 'asleep';

/**
 * Read only: nothing is ever written to Health. iOS doesn't say whether reading was refused,
 * so an empty result must never be reported as a refusal.
 */
export async function readSleep(from: number, to: number): Promise<HealthSample[]> {
  await requestAuthorization({ toRead: [SLEEP] });
  const samples = await queryCategorySamples(SLEEP, { limit: 0, ascending: true, filter: { date: { startDate: new Date(from), endDate: new Date(to) } } });
  return samples.map((s) => ({
    start: s.startDate.getTime(),
    end: s.endDate.getTime(),
    kind: kindOf(s.value),
    sourceId: s.sourceRevision.source.bundleIdentifier,
    sourceName: s.sourceRevision.source.name,
    zone: typeof s.metadata.HKTimeZone === 'string' ? s.metadata.HKTimeZone : null,
  }));
}
