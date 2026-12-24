import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { useStore } from '@/store/store';

/** True when the device or the in-app setting asks for less movement. */
export function useReducedMotion(): boolean {
  const setting = useStore().data?.settings.reduceMotion ?? false;
  const [system, setSystem] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => live && setSystem(v));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystem);
    return () => {
      live = false;
      sub?.remove();
    };
  }, []);
  return setting || system;
}
