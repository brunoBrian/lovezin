"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

interface ScrollRevealProps {
  children: ReactNode;
  delay?: number;
  /** Seconds. Short by default so landing content never lingers half-faded. */
  duration?: number;
  className?: string;
}

export function ScrollReveal({
  children,
  delay = 0,
  duration = 0.3,
  className,
}: ScrollRevealProps) {
  const shouldReduce = useReducedMotion();

  if (shouldReduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      // Start as soon as the block peeks into view, and keep it short so
      // content is never left half-transparent while the user reads it.
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration, delay: Math.min(delay, 0.15), ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
