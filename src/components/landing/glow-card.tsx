"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

interface GlowCardProps {
  children: ReactNode;
  className?: string;
}

export function GlowCard({ children, className }: GlowCardProps) {
  const shouldReduce = useReducedMotion();

  if (shouldReduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, boxShadow: "0 0 0px rgba(139,38,53,0)" }}
      whileInView={{
        opacity: 1,
        y: 0,
        boxShadow: [
          "0 0 0px rgba(139,38,53,0)",
          "0 0 30px rgba(139,38,53,0.25)",
          "0 0 20px rgba(139,38,53,0.15)",
          "0 0 30px rgba(139,38,53,0.25)",
          "0 0 20px rgba(139,38,53,0.15)",
        ],
      }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 2, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
