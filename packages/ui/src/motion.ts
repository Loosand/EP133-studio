"use client";

export { AnimatePresence, MotionConfig, motion } from "motion/react";

export const SPRING_KEYCAP = {
  type: "spring" as const,
  stiffness: 680,
  damping: 32,
  mass: 0.6,
};

export const SPRING_INDICATOR = {
  type: "spring" as const,
  stiffness: 500,
  damping: 36,
};

export const SPRING_OVERLAY = {
  type: "spring" as const,
  stiffness: 420,
  damping: 34,
};

export const TACTILE_PRESS = {
  y: 1.5,
  scale: 0.985,
};
