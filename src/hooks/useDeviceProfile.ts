import { useEffect, useState } from "react";
import { detectDeviceProfile, type DeviceProfile } from "@/three/deviceProfile";

export function useDeviceProfile(): DeviceProfile {
  const [profile, setProfile] = useState<DeviceProfile>(() => detectDeviceProfile());

  useEffect(() => {
    const onResize = () => setProfile(detectDeviceProfile());
    window.addEventListener("resize", onOrientationChange);
    function onOrientationChange() {
      onResize();
    }
    return () => window.removeEventListener("resize", onOrientationChange);
  }, []);

  return profile;
}