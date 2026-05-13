import { use } from "react";

const fetchIsTablet = fetch("http://10.165.143.193/value")
  .then((res) => res.text())
  .then((text) => text.trim() === "1234567890")
  .catch(() => false);

// ts should be false gng

export function useDeviceType() {
  const isTablet = use(fetchIsTablet);

  return { isTablet };
}