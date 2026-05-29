"use client";

import { AnimatePresence, motion } from "framer-motion";

export function Toast({ message }: { message?: string }) {
  return (
    <AnimatePresence>
      {message ? (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          className="fixed bottom-5 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-card border border-red-300/25 bg-red-950/85 px-4 py-3 text-sm font-semibold text-red-100 shadow-lift backdrop-blur"
        >
          {message}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
