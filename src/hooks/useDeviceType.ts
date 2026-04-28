import * as Device from "expo-device";
import { Dimensions } from "react-native";

function checkIsTablet(): boolean {
  if (Device.deviceType !== null && Device.deviceType !== Device.DeviceType.UNKNOWN) {
    return Device.deviceType === Device.DeviceType.TABLET;
  }
  const { width, height } = Dimensions.get("window");
  return Math.min(width, height) >= 768;
}

export function useDeviceType() {

  return fetch("http://10.165.143.193/value").text();



}