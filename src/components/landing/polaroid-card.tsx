"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

interface PolaroidCardProps {
  rotation: number;
  accentColor: string;
  bgColor: string;
  label: string;
  delay?: number;
  children: ReactNode;
}

export function PolaroidCardContainer({
  children,
}: {
  children: ReactNode;
}) {
  const shouldReduce = useReducedMotion();

  if (shouldReduce) {
    return (
      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {children}
      </ul>
    );
  }

  return (
    <motion.ul
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-50px" }}
      variants={{ show: { transition: { staggerChildren: 0.1 } } }}
      className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
    >
      {children}
    </motion.ul>
  );
}

export function PolaroidCard({
  rotation,
  accentColor,
  bgColor,
  label,
  delay = 0,
  children,
}: PolaroidCardProps) {
  const shouldReduce = useReducedMotion();

  const polaroid = (
    <div
      className="mx-auto mb-3 w-fit rounded bg-white p-1.5 shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition-transform duration-300 ease-out group-hover:rotate-0 group-hover:scale-[1.02] group-hover:shadow-md"
      style={{
        border: "1px solid #E5D9C8",
        transform: shouldReduce ? undefined : `rotate(${rotation}deg)`,
      }}
    >
      <div
        className="h-16 w-24 rounded-sm sm:h-20 sm:w-28"
        style={{
          background: `linear-gradient(135deg, ${accentColor}, ${bgColor})`,
        }}
      />
      <p className="mt-1 text-center text-[10px] italic text-[#5C4D42]">
        {label}
      </p>
    </div>
  );

  if (shouldReduce) {
    return (
      <li className="group flex">
        <article className="flex w-full flex-col justify-between rounded-2xl border border-[#E5D9C8] bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-[#8B2635]/40 hover:shadow-md">
          {polaroid}
          {children}
        </article>
      </li>
    );
  }

  return (
    <motion.li
      className="group flex"
      variants={{
        hidden: { opacity: 0, y: 20 },
        show: { opacity: 1, y: 0, transition: { duration: 0.5, delay } },
      }}
    >
      <article className="flex w-full flex-col justify-between rounded-2xl border border-[#E5D9C8] bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-[#8B2635]/40 hover:shadow-md">
        {polaroid}
        {children}
      </article>
    </motion.li>
  );
}
