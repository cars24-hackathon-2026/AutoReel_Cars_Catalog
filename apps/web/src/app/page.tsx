"use client";

import { motion } from "framer-motion";
import { AppShell } from "@/components/layout/AppShell";
import { ResponsivePanels } from "@/components/layout/ResponsivePanels";
import { ChatComposer } from "@/components/chat/ChatComposer";
import { ChatThread } from "@/components/chat/ChatThread";
import { GalleryStrip } from "@/components/gallery/GalleryStrip";
import { VideoPreview } from "@/components/output/VideoPreview";
import { VehiclePanel } from "@/components/vehicle/VehiclePanel";
import { Toast } from "@/components/ui/Toast";
import { useReelStore } from "@/store/useReelStore";
import { fadeUp, stagger } from "@/lib/motion";

export default function Page() {
  const { car, resolveError } = useReelStore();
  return (
    <AppShell>
      <motion.div className="h-full" variants={stagger} initial="initial" animate="animate">
        <ResponsivePanels
          main={
            <div className="flex h-full min-h-0 flex-col">
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-4 pr-1">
                {car || resolveError ? (
                  <motion.div variants={fadeUp}>
                    <VehiclePanel />
                  </motion.div>
                ) : null}
                <motion.div variants={fadeUp}>
                  <ChatThread />
                </motion.div>
              </div>
              <motion.div variants={fadeUp} className="sticky bottom-0 z-20 space-y-3 border-t border-white/10 bg-background/80 py-3 backdrop-blur-xl">
                <GalleryStrip />
                <ChatComposer />
              </motion.div>
            </div>
          }
          side={
            <motion.div variants={fadeUp} className="flex h-full items-center justify-center">
              <VideoPreview />
            </motion.div>
          }
        />
      </motion.div>
      <Toast message={resolveError} />
    </AppShell>
  );
}
