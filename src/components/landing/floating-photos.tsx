"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";

interface FloatingPhoto {
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  width: string;
  height: string;
  rotate: number;
  speed: number;
  opacity: number;
}

const PHOTOS: FloatingPhoto[] = [
  { top: "10%", left: "5%", width: "90px", height: "65px", rotate: -8, speed: -60, opacity: 0.85 },
  { top: "12%", right: "6%", width: "75px", height: "95px", rotate: 5, speed: -30, opacity: 0.8 },
  { bottom: "15%", left: "8%", width: "70px", height: "70px", rotate: 3, speed: -45, opacity: 0.7 },
  { bottom: "10%", right: "10%", width: "60px", height: "45px", rotate: -4, speed: -20, opacity: 0.65 },
  { top: "40%", right: "3%", width: "50px", height: "38px", rotate: 6, speed: -50, opacity: 0.6 },
];

function Photo({ photo, index }: { photo: FloatingPhoto; index: number }) {
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 500], [0, photo.speed]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: photo.opacity, scale: 1 }}
      transition={{ duration: 0.6, delay: 0.1 * index, ease: "easeOut" }}
      style={{
        position: "absolute",
        top: photo.top,
        bottom: photo.bottom,
        left: photo.left,
        right: photo.right,
        width: photo.width,
        height: photo.height,
        y,
      }}
      className="rounded-lg bg-white shadow-[0_4px_20px_rgba(139,38,53,0.12)]"
    >
      <div
        className="h-full w-full rounded-md bg-gradient-to-br from-[#E5D9C8] to-[#FAF6F0]"
        style={{ transform: `rotate(${photo.rotate}deg)` }}
      />
    </motion.div>
  );
}

export function FloatingPhotos() {
  const shouldReduce = useReducedMotion();

  if (shouldReduce) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {PHOTOS.map((photo, i) => (
        <Photo key={i} photo={photo} index={i} />
      ))}
    </div>
  );
}
