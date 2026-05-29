"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { Button } from "./Button";

export function Modal({
  open,
  title,
  children,
  onClose
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-3 backdrop-blur-sm sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          onClick={onClose}
        >
          <motion.div
            className="glass-card max-h-[85vh] w-full max-w-3xl overflow-hidden rounded-card shadow-lift sm:rounded-xl"
            initial={{ opacity: 0, scale: 0.96, y: 40 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 40 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-surface/50 px-4 py-3 backdrop-blur-sm sm:px-5 sm:py-4">
              <h2 className="text-base font-bold text-ink sm:text-lg">{title}</h2>
              <Button variant="ghost" aria-label="Close modal" onClick={onClose} icon={<X size={18} />} />
            </div>
            <div className="max-h-[calc(85vh-56px)] overflow-y-auto p-4 sm:max-h-[calc(85vh-64px)] sm:p-5">{children}</div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
