import { useEffect, useState } from "react";
import { detectDeviceProfile, type DeviceProfile } from "@/three/deviceProfile";

/** 端末の入力方式・性能を監視する。画面回転やタッチ切替にも追随する。 */
export function useDeviceProfile(): DeviceProfile {
  const [profile, setProfile] = useState<DeviceProfile>(() => detectDeviceProfile());

  useEffect(() => {
    const update = () => setProfile(detectDeviceProfile());

    window.addEventListener("resize", update);
    const coarse = window.matchMedia("(pointer: coarse)");
    coarse.addEventListener?.("change", update);
    const memory = window.matchMedia("(any-pointer: coarse)");
    memory.addEventListener?.("change", update);

    return () => {
      window.removeEventListener("resize", update);
      coarse.removeEventListener?.("change", update);
      memory.removeEventListener?.("change", update);
    };
  }, []);

  return profile;
}