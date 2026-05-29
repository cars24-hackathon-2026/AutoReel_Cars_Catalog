"use client";

import { useState } from "react";
import { Code2 } from "lucide-react";
import { useReelStore } from "@/store/useReelStore";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function DebugPlanDrawer() {
  const [open, setOpen] = useState(false);
  const { output } = useReelStore();
  if (!output?.videos[0]) return null;
  return (
    <>
      <Button variant="secondary" icon={<Code2 size={18} />} onClick={() => setOpen(true)}>
        View plan
      </Button>
      <Modal open={open} title="Reel plan" onClose={() => setOpen(false)}>
        <pre className="max-h-[70vh] overflow-auto rounded-card bg-slate-950 p-4 text-xs leading-5 text-slate-100">
          {JSON.stringify(output.videos[0].plan, null, 2)}
        </pre>
      </Modal>
    </>
  );
}
