"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import { FloatingPhotos } from "./floating-photos";
import { PhoneMockup } from "./phone-mockup";

const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

export function HeroAnimated() {
  return (
    <MotionConfig reducedMotion="user">
      <section className="relative mx-auto flex max-w-4xl flex-col items-center gap-8 overflow-hidden rounded-3xl border border-[#E5D9C8]/70 bg-gradient-to-br from-[#FAF6F0] via-[#F0E8DC] to-[#E5D9C8] px-6 py-16 text-center shadow-sm sm:flex-row sm:gap-12 sm:px-12 sm:text-left">
        <FloatingPhotos />

        <div className="relative z-10 flex flex-1 flex-col items-center sm:items-start">
          <motion.p
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5D9C8] bg-white/95 px-3 py-1 text-xs font-medium text-[#8B2635] shadow-2xs"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Presente digital personalizado em minutos
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: EASE_EDITORIAL }}
            className="mt-4 text-3xl font-bold tracking-tight text-[#231B15] sm:text-5xl"
          >
            Transforme suas lembranças em uma história emocionante de presente
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.52, delay: 0.16, ease: EASE_EDITORIAL }}
            className="mt-4 text-base leading-relaxed text-[#5C4D42] sm:text-lg"
          >
            Reúna fotos, linha do tempo, música e uma carta especial em uma
            página exclusiva com QR Code para surpreender quem você ama — sem
            precisar saber escrever bem.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24, ease: EASE_EDITORIAL }}
            className="mt-7 flex flex-wrap items-center justify-center gap-3 sm:justify-start"
          >
            <motion.a
              href="#ocasioes"
              whileHover={{ scale: 1.025, y: -1 }}
              whileTap={{ scale: 0.98 }}
              className="group inline-flex items-center gap-2 rounded-xl bg-[#8B2635] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#731E2B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
            >
              <span>Escolher ocasião e criar grátis</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </motion.a>

            <motion.a
              href="#planos"
              whileHover={{ scale: 1.02, y: -1 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex items-center rounded-xl border border-[#E5D9C8] bg-white px-5 py-3 text-sm font-semibold text-[#231B15] shadow-2xs transition hover:border-[#8B2635]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
            >
              Ver planos a partir de R$ 19,90
            </motion.a>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.18, ease: EASE_EDITORIAL }}
          className="relative z-10 hidden shrink-0 sm:block"
        >
          <motion.div
            animate={{ y: [0, -7, 0] }}
            transition={{
              duration: 5.5,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            <PhoneMockup />
          </motion.div>
        </motion.div>
      </section>
    </MotionConfig>
  );
}
