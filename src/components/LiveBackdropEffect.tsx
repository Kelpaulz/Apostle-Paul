"use client";

import React from "react";
import type { LiveThemeEffect } from "@/types/presenter";

const EMBER_PARTICLES = [
  { left: "8%", size: 8, delay: "0s", dur: "8s" },
  { left: "15%", size: 14, delay: "-2.1s", dur: "11s" },
  { left: "23%", size: 6, delay: "-4.5s", dur: "7.5s" },
  { left: "31%", size: 12, delay: "-1.2s", dur: "9.5s" },
  { left: "39%", size: 9, delay: "-6.0s", dur: "10.5s" },
  { left: "47%", size: 16, delay: "-3.4s", dur: "12s" },
  { left: "54%", size: 7, delay: "-5.2s", dur: "8.2s" },
  { left: "62%", size: 11, delay: "-0.8s", dur: "9.8s" },
  { left: "70%", size: 15, delay: "-4.0s", dur: "11.5s" },
  { left: "78%", size: 7, delay: "-2.6s", dur: "8.6s" },
  { left: "85%", size: 13, delay: "-6.7s", dur: "10.2s" },
  { left: "92%", size: 9, delay: "-1.9s", dur: "9.0s" },
];

const STAR_POINTS = [
  { left: "10%", top: "14%", size: 3, delay: "0s" },
  { left: "19%", top: "38%", size: 2, delay: "-1.4s" },
  { left: "27%", top: "20%", size: 4, delay: "-2.8s" },
  { left: "36%", top: "62%", size: 2, delay: "-0.7s" },
  { left: "44%", top: "12%", size: 3, delay: "-3.3s" },
  { left: "52%", top: "45%", size: 2, delay: "-1.9s" },
  { left: "59%", top: "24%", size: 4, delay: "-0.4s" },
  { left: "67%", top: "71%", size: 3, delay: "-2.5s" },
  { left: "74%", top: "17%", size: 2, delay: "-3.8s" },
  { left: "82%", top: "49%", size: 3, delay: "-1.1s" },
  { left: "89%", top: "28%", size: 4, delay: "-2.1s" },
  { left: "14%", top: "77%", size: 3, delay: "-3.1s" },
  { left: "48%", top: "82%", size: 2, delay: "-0.9s" },
  { left: "79%", top: "80%", size: 3, delay: "-2.6s" },
  { left: "94%", top: "64%", size: 2, delay: "-1.7s" },
];

const DUST_MOTES = [
  { left: "12%", top: "22%", size: 5, delay: "0s", dur: "7.5s" },
  { left: "24%", top: "65%", size: 8, delay: "-1.8s", dur: "9.2s" },
  { left: "34%", top: "38%", size: 6, delay: "-3.4s", dur: "8.4s" },
  { left: "46%", top: "72%", size: 10, delay: "-5.1s", dur: "10.6s" },
  { left: "57%", top: "28%", size: 7, delay: "-2.2s", dur: "8.8s" },
  { left: "68%", top: "58%", size: 9, delay: "-4.6s", dur: "9.5s" },
  { left: "76%", top: "34%", size: 6, delay: "-1.1s", dur: "7.9s" },
  { left: "87%", top: "69%", size: 8, delay: "-3.9s", dur: "10.1s" },
];

const SNOW_FLAKES = [
  { left: "7%", size: 5, delay: "0s", dur: "10s" },
  { left: "16%", size: 7, delay: "-3.2s", dur: "12.5s" },
  { left: "25%", size: 4, delay: "-6.1s", dur: "9.5s" },
  { left: "34%", size: 6, delay: "-1.8s", dur: "11.2s" },
  { left: "43%", size: 8, delay: "-4.9s", dur: "13s" },
  { left: "52%", size: 4, delay: "-7.5s", dur: "9.8s" },
  { left: "61%", size: 7, delay: "-2.4s", dur: "11.8s" },
  { left: "70%", size: 5, delay: "-5.6s", dur: "10.4s" },
  { left: "79%", size: 6, delay: "-0.9s", dur: "12s" },
  { left: "88%", size: 4, delay: "-4.1s", dur: "9.6s" },
  { left: "95%", size: 6, delay: "-6.8s", dur: "11.5s" },
];

interface LiveBackdropEffectProps {
  effect?: LiveThemeEffect;
  accentColor: string;
}

export function LiveBackdropEffect({
  effect,
  accentColor,
}: LiveBackdropEffectProps) {
  if (!effect || effect === "none") return null;

  if (effect === "aurora") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute -inset-[22%] opacity-60 animate-aurora blur-2xl"
          style={{
            background: `radial-gradient(ellipse at 65% 30%, ${accentColor}44, transparent 48%), radial-gradient(ellipse at 25% 75%, rgba(56, 189, 248, 0.28), transparent 50%)`,
          }}
        />
        <div
          className="absolute -inset-[20%] opacity-45 animate-aurora-slow blur-3xl"
          style={{
            background: `radial-gradient(ellipse at 32% 28%, rgba(167, 139, 250, 0.26), transparent 46%), radial-gradient(ellipse at 72% 72%, ${accentColor}33, transparent 48%)`,
          }}
        />
      </div>
    );
  }

  if (effect === "embers") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute inset-0 opacity-45 animate-aurora"
          style={{
            background: `radial-gradient(circle at 50% 88%, ${accentColor}38, transparent 58%)`,
          }}
        />
        {EMBER_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="absolute bottom-[-8%] rounded-full animate-ember blur-[1px]"
            style={{
              left: p.left,
              width: `${p.size}px`,
              height: `${p.size}px`,
              animationDelay: p.delay,
              animationDuration: p.dur,
              backgroundColor: accentColor,
              boxShadow: `0 0 ${p.size * 1.8}px ${accentColor}`,
            }}
          />
        ))}
      </div>
    );
  }

  if (effect === "stars") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute -inset-[18%] opacity-40 animate-aurora-slow blur-2xl"
          style={{
            background: `radial-gradient(ellipse at 50% 25%, ${accentColor}30, transparent 55%)`,
          }}
        />
        {STAR_POINTS.map((s, idx) => (
          <span
            key={idx}
            className="absolute rounded-full animate-star bg-white"
            style={{
              left: s.left,
              top: s.top,
              width: `${s.size}px`,
              height: `${s.size}px`,
              animationDelay: s.delay,
              boxShadow: `0 0 ${s.size * 3}px ${accentColor}`,
            }}
          />
        ))}
      </div>
    );
  }

  if (effect === "beams") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-[40%] -left-[25%] w-[150%] h-[160%] animate-beam origin-top"
          style={{
            background: `conic-gradient(from 165deg at 50% 10%, transparent 0deg, ${accentColor}2e 16deg, transparent 34deg, ${accentColor}1e 50deg, transparent 70deg)`,
          }}
        />
      </div>
    );
  }

  if (effect === "ripples") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {[0, 1, 2, 3].map((ring) => (
          <div
            key={ring}
            className="absolute left-1/2 top-1/2 w-[78%] aspect-square rounded-full border animate-ripple"
            style={{
              borderColor: `${accentColor}44`,
              boxShadow: `inset 0 0 36px ${accentColor}18`,
              animationDelay: `${ring * -1.75}s`,
            }}
          />
        ))}
      </div>
    );
  }

  if (effect === "dust") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute inset-0 opacity-45 animate-aurora-slow"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${accentColor}2c, transparent 62%)`,
          }}
        />
        {DUST_MOTES.map((m, idx) => (
          <span
            key={idx}
            className="absolute rounded-full animate-dust blur-[1px]"
            style={{
              left: m.left,
              top: m.top,
              width: `${m.size}px`,
              height: `${m.size}px`,
              animationDelay: m.delay,
              animationDuration: m.dur,
              backgroundColor: accentColor,
              boxShadow: `0 0 ${m.size * 2.4}px ${accentColor}`,
            }}
          />
        ))}
      </div>
    );
  }

  if (effect === "snow") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {SNOW_FLAKES.map((f, idx) => (
          <span
            key={idx}
            className="absolute top-[-10%] rounded-full bg-white/85 animate-snow blur-[0.5px]"
            style={{
              left: f.left,
              width: `${f.size}px`,
              height: `${f.size}px`,
              animationDelay: f.delay,
              animationDuration: f.dur,
              boxShadow: `0 0 ${f.size * 2}px ${accentColor}`,
            }}
          />
        ))}
      </div>
    );
  }

  if (effect === "horizon") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute -bottom-[28%] left-[-15%] w-[130%] h-[85%] rounded-full animate-horizon blur-3xl"
          style={{
            background: `radial-gradient(ellipse at 50% 35%, ${accentColor}45, transparent 68%)`,
          }}
        />
      </div>
    );
  }

  return null;
}
