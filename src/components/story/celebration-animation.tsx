"use client";

import { useEffect, useState } from "react";
import type { ThemeId } from "@/themes";

const THEME_PARTICLES: Record<string, string[]> = {
  natalino: ["❄", "✦", "⁎"],
  "noite-estrelada": ["✦", "★", "✧"],
  galaxia: ["✦", "★", "✧", "·"],
  jardim: ["✿", "❀", "🌸"],
  lavanda: ["✿", "❀", "·"],
  oceano: ["~", "≈", "✧"],
  aurora: ["✦", "✧", "·"],
};

const DEFAULT_PARTICLES = ["♥", "✦", "·"];

interface Particle {
  id: number;
  char: string;
  left: number;
  delay: number;
  duration: number;
  size: number;
}

function generateParticles(themeId: ThemeId, count: number): Particle[] {
  const chars = THEME_PARTICLES[themeId] ?? DEFAULT_PARTICLES;
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    char: chars[i % chars.length]!,
    left: Math.random() * 100,
    delay: Math.random() * 2,
    duration: 3 + Math.random() * 3,
    size: 10 + Math.random() * 14,
  }));
}

export function CelebrationAnimation({ themeId }: { themeId: ThemeId }) {
  const [particles, setParticles] = useState<Particle[]>([]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;
    setParticles(generateParticles(themeId, 20));
  }, [themeId]);

  if (particles.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {particles.map((p) => (
        <span
          key={p.id}
          className="absolute opacity-0"
          style={{
            left: `${p.left}%`,
            top: "-5%",
            fontSize: `${p.size}px`,
            color: "var(--accent)",
            animation: `celebration-fall ${p.duration}s ease-in ${p.delay}s forwards`,
          }}
        >
          {p.char}
        </span>
      ))}
      <style>{`
        @keyframes celebration-fall {
          0% {
            opacity: 0;
            transform: translateY(0) rotate(0deg);
          }
          10% {
            opacity: 0.8;
          }
          90% {
            opacity: 0.6;
          }
          100% {
            opacity: 0;
            transform: translateY(100vh) rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}
