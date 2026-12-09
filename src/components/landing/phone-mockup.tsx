"use client";

import { motion, useReducedMotion } from "motion/react";

/**
 * Animated phone mockup for the landing hero section.
 * Shows a stylized phone with a story "opening" animation.
 */
export function PhoneMockup() {
  const shouldReduce = useReducedMotion();

  return (
    <div className="relative mx-auto w-[220px] sm:w-[260px]" aria-hidden="true">
      {/* Phone frame */}
      <div className="relative overflow-hidden rounded-[2rem] border-[6px] border-[#1C1917] bg-[#1C1917] shadow-2xl">
        {/* Notch */}
        <div className="absolute left-1/2 top-0 z-20 h-5 w-24 -translate-x-1/2 rounded-b-xl bg-[#1C1917]" />

        {/* Screen */}
        <div className="relative overflow-hidden rounded-[1.5rem] bg-[#FAF6F0]">
          <div className="flex flex-col items-center gap-3 px-5 pb-6 pt-8">
            {/* Envelope opening */}
            <motion.div
              initial={shouldReduce ? {} : { rotateX: 0 }}
              animate={shouldReduce ? {} : { rotateX: [0, -180, -180, 0] }}
              transition={{
                duration: 3,
                delay: 0.8,
                repeat: Infinity,
                repeatDelay: 4,
                times: [0, 0.3, 0.7, 1],
              }}
              style={{ perspective: 200, transformOrigin: "top center" }}
              className="flex h-12 w-16 items-end justify-center rounded-b-lg bg-gradient-to-br from-[#E5D9C8] to-[#D4C4AE]"
            >
              <div className="h-6 w-12 rounded-t-sm bg-white/80" />
            </motion.div>

            {/* Title placeholder */}
            <motion.div
              initial={shouldReduce ? { opacity: 1 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 1.5 }}
              className="mt-1 flex flex-col items-center gap-1.5"
            >
              <div className="h-2.5 w-28 rounded-full bg-[#8B2635]/20" />
              <div className="h-4 w-36 rounded-full bg-[#231B15]/15" />
            </motion.div>

            {/* Photo placeholder */}
            <motion.div
              initial={shouldReduce ? { opacity: 1 } : { opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 2 }}
              className="mt-1 aspect-[4/3] w-full overflow-hidden rounded-xl bg-gradient-to-br from-[#E5D9C8] via-[#D4C4AE] to-[#C4B49E]"
            >
              <div className="flex h-full items-center justify-center">
                <div className="h-8 w-8 rounded-full bg-white/40" />
              </div>
            </motion.div>

            {/* Text lines */}
            <motion.div
              initial={shouldReduce ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 2.5 }}
              className="mt-1 flex w-full flex-col gap-1.5"
            >
              <div className="h-2 w-full rounded-full bg-[#231B15]/8" />
              <div className="h-2 w-4/5 rounded-full bg-[#231B15]/8" />
              <div className="h-2 w-3/5 rounded-full bg-[#231B15]/8" />
            </motion.div>

            {/* Counter placeholder */}
            <motion.div
              initial={shouldReduce ? { opacity: 1 } : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 3 }}
              className="mt-2 flex gap-2"
            >
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="flex h-10 w-12 flex-col items-center justify-center rounded-lg border border-[#E5D9C8] bg-white"
                >
                  <div className="h-3 w-5 rounded-sm bg-[#8B2635]/25" />
                  <div className="mt-0.5 h-1.5 w-6 rounded-full bg-[#231B15]/10" />
                </div>
              ))}
            </motion.div>
          </div>
        </div>
      </div>

      {/* Glow effect */}
      <div className="absolute -inset-4 -z-10 rounded-[3rem] bg-gradient-to-b from-[#8B2635]/10 to-transparent blur-2xl" />
    </div>
  );
}
