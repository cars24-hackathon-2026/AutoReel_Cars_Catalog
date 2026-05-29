import { Download } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function DownloadActions({ url }: { url: string }) {
  return (
    <a href={url} download>
      <Button variant="secondary" icon={<Download size={18} />}>
        Download MP4
      </Button>
    </a>
  );
}
