"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { BRAND_PRIMARY_SLOGAN } from "@/lib/brand-copy";

const SPLASH_SEEN_KEY = "lcb-splash-seen";

type SplashPhase = "visible" | "fading" | "hidden";

export default function AppSplashScreen() {
  const [phase, setPhase] = useState<SplashPhase>("visible");
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.localStorage.getItem(SPLASH_SEEN_KEY) === "1") {
      setPhase("hidden");
      return;
    }

    const fadeTimer = window.setTimeout(() => setPhase("fading"), 220);
    const hideTimer = window.setTimeout(() => {
      setPhase("hidden");
      try {
        window.localStorage.setItem(SPLASH_SEEN_KEY, "1");
      } catch {
        // ignore storage failures
      }
    }, 480);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (phase === "hidden") {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[9999] flex items-center justify-center bg-[#0A1628] transition-opacity duration-[260ms] ease-out ${
        phase === "fading" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <div className="splash-content flex flex-col items-center px-8 text-center">
        {logoFailed ? (
          <p className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            LCB <span className="text-[#52B788]">Training</span>
          </p>
        ) : (
          <Image
            src="/logo/lcb-training-logo.png"
            alt="LCB Training"
            width={440}
            height={120}
            className="splash-logo-pulse h-20 w-auto max-w-[220px] object-contain"
            priority
            onError={() => setLogoFailed(true)}
          />
        )}

        <p className="mt-5 text-base font-medium text-white/90 sm:text-lg">
          {BRAND_PRIMARY_SLOGAN}
        </p>

        <div className="mt-8 flex items-center gap-2" aria-hidden="true">
          <span className="splash-dot h-1.5 w-1.5 rounded-full bg-[#52B788]" />
          <span className="splash-dot splash-dot-delay-1 h-1.5 w-1.5 rounded-full bg-[#52B788]" />
          <span className="splash-dot splash-dot-delay-2 h-1.5 w-1.5 rounded-full bg-[#52B788]" />
        </div>
      </div>
    </div>
  );
}
