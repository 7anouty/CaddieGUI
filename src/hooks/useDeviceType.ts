import * as Device from "expo-device";
import { useState } from "react";
import { Dimensions } from "react-native";

function checkIsTablet(): boolean {
  // Détection principale via expo-device
  if (
    Device.deviceType !== null &&
    Device.deviceType !== Device.DeviceType.UNKNOWN
  ) {
    return Device.deviceType === Device.DeviceType.TABLET;
  }
  // Fallback sur les dimensions si deviceType est indisponible
  const { width, height } = Dimensions.get("window");
  return Math.min(width, height) >= 768;
}

export function useDeviceType() {
  const [isTablet, setIsTablet] = useState<boolean>(false);

  /**useEffect(() => {
    const sub = Dimensions.addEventListener("change", () => {
      setIsTablet(checkIsTablet());
    });
    return () => sub.remove();
  }, []); */

  return { isTablet };
}
