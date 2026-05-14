import { use } from "react";
import { Dimensions } from "react-native";

const fetchIsTablet = fetch("http://192.168.219.235/value")
  .then((res) => res.text())
  .then((text) => text.trim() === "1234567890")
  .catch(() => true);

// ts should be false gng

export function useDeviceType() {
  const { width, height } = Dimensions.get("window");
  const isTabletByFile = use(fetchIsTablet);

  // Tablet dimensions: shortest side >= 600
  const isTabletByDimensions = Math.min(width, height) >= 600;

  const isTablet = isTabletByFile && isTabletByDimensions;

  return { isTablet };
}