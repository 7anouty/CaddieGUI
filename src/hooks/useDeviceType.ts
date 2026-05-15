import { useEffect, useState } from "react";
import { Dimensions } from "react-native";

let cachedIsTabletByServer: boolean | null = null;

async function checkServer(): Promise<boolean> {
  if (cachedIsTabletByServer !== null) return cachedIsTabletByServer;
  try {
    const res = await fetch("http://192.168.219.235/value");
    const text = await res.text();
    cachedIsTabletByServer = text.trim() === "1234567890";
  } catch {
    cachedIsTabletByServer = false;
  }
  return cachedIsTabletByServer;
}

export function useDeviceType() {
  const { width, height } = Dimensions.get("window");
  const isTabletByDimensions = Math.min(width, height) >= 600;

  const [isTabletByServer, setIsTabletByServer] = useState<boolean | null>(
    cachedIsTabletByServer // if already cached (e.g. hot reload), use it immediately
  );

  useEffect(() => {
    if (cachedIsTabletByServer !== null) return; // already resolved, skip
    checkServer().then(setIsTabletByServer);
  }, []);

  // While server check is pending, fall back to dimensions only
  if (isTabletByServer === null) {
    return { isTablet: isTabletByDimensions };
  }

  return { isTablet: isTabletByServer || isTabletByDimensions };
}