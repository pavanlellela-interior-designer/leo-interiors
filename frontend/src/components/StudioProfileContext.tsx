import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { DEFAULT_PROFILE, getPublicProfile, type StudioProfile } from "../content/publicApi";

interface StudioProfileState {
  profile: StudioProfile;
  error: string;
}

const StudioProfileContext = createContext<StudioProfileState>({
  profile: DEFAULT_PROFILE,
  error: "",
});

export function StudioProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getPublicProfile()
      .then((result) => {
        if (active) {
          setProfile(result);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Profile information could not be loaded.");
        }
      });
    return () => { active = false; };
  }, []);

  return (
    <StudioProfileContext.Provider value={{ profile, error }}>
      {children}
    </StudioProfileContext.Provider>
  );
}

export function useStudioProfile() {
  return useContext(StudioProfileContext);
}
