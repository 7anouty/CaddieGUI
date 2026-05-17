import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect } from 'react';

export function useOrientationLock(isTablet: boolean) {
  useEffect(() => {
    async function DisplayMode() {
      if (isTablet) {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
      } else {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
      }
    }

    DisplayMode();
  }, [isTablet]);
}