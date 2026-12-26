import type { HealthSample } from '@/domain/health.ts';

/** Apple Health only exists on iPhone. health.ios.ts replaces this file there. */
export const healthAvailable = (): boolean => false;
export async function readSleep(_from: number, _to: number): Promise<HealthSample[]> {
  throw new Error('Apple Health is not available here');
}
