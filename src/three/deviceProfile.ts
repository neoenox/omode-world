export type QualityTier = "A" | "B" | "C";

export interface DeviceProfile {
  tier: QualityTier;
  isTouch: boolean;
  maxDpr: number;
  shadows: boolean;
}

export function detectDeviceProfile(): DeviceProfile {
  if (typeof window === "undefined") {
    return { tier: "B", isTouch: false, maxDpr: 1.5, shadows: false };
  }

  const isTouch = window.matchMedia("(pointer: coarse)").matches;
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;

  let tier: QualityTier = "C";
  if (!isTouch && cores >= 8 && memory >= 8) tier = "A";
  else if (cores >= 6) tier = "B";

  return {
    tier,
    isTouch,
    maxDpr: tier === "A" ? 2 : tier === "B" ? 1.5 : 1,
    shadows: tier === "A" && !isTouch,
  };
}