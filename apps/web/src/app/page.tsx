"use client";

import { motion } from "framer-motion";
import { AppShell } from "@/components/layout/AppShell";
import { ResponsivePanels } from "@/components/layout/ResponsivePanels";
import { ChatComposer } from "@/components/chat/ChatComposer";
import { ModeAwarePromptBox } from "@/components/chat/ModeAwarePromptBox";
import { ControlsPanel } from "@/components/controls/ControlsPanel";
import { GenerationProgress } from "@/components/generation/GenerationProgress";
import { ImageGallery } from "@/components/gallery/ImageGallery";
import { VideoPreview } from "@/components/output/VideoPreview";
import { VehiclePanel } from "@/components/vehicle/VehiclePanel";
import { Toast } from "@/components/ui/Toast";
import { useReelStore } from "@/store/useReelStore";
import { fadeUp, stagger } from "@/lib/motion";

export default function Page() {
  const { resolveError } = useReelStore();
  return (
    <AppShell>
      <motion.div variants={stagger} initial="initial" animate="animate">
        <ResponsivePanels
          main={
            <>
              <motion.div variants={fadeUp}>
                <ChatComposer />
              </motion.div>
              <motion.div variants={fadeUp}>
                <ControlsPanel />
              </motion.div>
              <motion.div variants={fadeUp}>
                <ModeAwarePromptBox />
              </motion.div>
              <motion.div variants={fadeUp}>
                <GenerationProgress />
              </motion.div>
              <motion.div variants={fadeUp}>
                <VideoPreview />
              </motion.div>
            </>
          }
          side={
            <>
              <motion.div variants={fadeUp}>
                <VehiclePanel />
              </motion.div>
              <motion.div variants={fadeUp}>
                <ImageGallery />
              </motion.div>
            </>
          }
        />
      </motion.div>
      <Toast message={resolveError} />
    </AppShell>
  );
}
