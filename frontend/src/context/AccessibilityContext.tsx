import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type TextSize = "normal" | "large" | "xlarge";

interface AccessibilityContextValue {
  textSize: TextSize;
  setTextSize: (size: TextSize) => void;
  highContrast: boolean;
  setHighContrast: (v: boolean) => void;
  micConsented: boolean;
  grantMicConsent: () => void;
  walkthroughSeen: boolean;
  markWalkthroughSeen: () => void;
  replayWalkthrough: () => void;
}

const AccessibilityContext = createContext<AccessibilityContextValue | undefined>(undefined);

export function AccessibilityProvider({ children }: { children: ReactNode }) {
  const [textSize, setTextSize] = useState<TextSize>(() => {
    try {
      const s = localStorage.getItem("kamaisetu_text_size");
      return s === "large" || s === "xlarge" ? s : "normal";
    } catch {
      return "normal";
    }
  });

  const [highContrast, setHighContrast] = useState<boolean>(() => {
    try {
      return localStorage.getItem("kamaisetu_high_contrast") === "1";
    } catch {
      return false;
    }
  });

  const [micConsented, setMicConsented] = useState<boolean>(() => {
    try {
      return localStorage.getItem("kamaisetu_mic_consent") === "1";
    } catch {
      return false;
    }
  });

  const [walkthroughSeen, setWalkthroughSeen] = useState<boolean>(() => {
    try {
      return localStorage.getItem("kamaisetu_walkthrough_seen") === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("text-size-normal", "text-size-large", "text-size-xlarge");
    root.classList.add(`text-size-${textSize}`);
    try {
      localStorage.setItem("kamaisetu_text_size", textSize);
    } catch {
      // ignore
    }
  }, [textSize]);

  useEffect(() => {
    const root = document.documentElement;
    if (highContrast) {
      root.classList.add("high-contrast");
    } else {
      root.classList.remove("high-contrast");
    }
    try {
      localStorage.setItem("kamaisetu_high_contrast", highContrast ? "1" : "0");
    } catch {
      // ignore
    }
  }, [highContrast]);

  const grantMicConsent = () => {
    setMicConsented(true);
    try {
      localStorage.setItem("kamaisetu_mic_consent", "1");
    } catch {
      // ignore
    }
  };

  const markWalkthroughSeen = () => {
    setWalkthroughSeen(true);
    try {
      localStorage.setItem("kamaisetu_walkthrough_seen", "1");
    } catch {
      // ignore
    }
  };

  const replayWalkthrough = () => {
    setWalkthroughSeen(false);
    try {
      localStorage.setItem("kamaisetu_walkthrough_seen", "0");
    } catch {
      // ignore
    }
  };

  return (
    <AccessibilityContext.Provider
      value={{
        textSize,
        setTextSize,
        highContrast,
        setHighContrast,
        micConsented,
        grantMicConsent,
        walkthroughSeen,
        markWalkthroughSeen,
        replayWalkthrough,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) throw new Error("useAccessibility must be used inside AccessibilityProvider");
  return ctx;
}
