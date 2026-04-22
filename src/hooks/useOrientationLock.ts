import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect } from 'react';
import { useDeviceType } from './useDeviceType';

export function useOrientationLock() {
  const { isTablet } = useDeviceType();
  useEffect(() => {
    async function DisplayMode() {
      if (isTablet) {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
      } else {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
      }
    }

    DisplayMode();
  }, []);
}