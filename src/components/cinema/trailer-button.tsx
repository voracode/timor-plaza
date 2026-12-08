"use client";

import { Play } from "lucide-react";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { youtubeEmbedUrl } from "@/lib/youtube";

/** "Watch trailer" button that opens the YouTube trailer in an accessible modal player. */
export function TrailerButton({ videoId, title, label, closeLabel }: { videoId: string; title: string; label: string; closeLabel: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:bg-line/60"
      >
        <Play className="size-4 fill-current" aria-hidden />
        {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} label={title} closeLabel={closeLabel} className="max-w-4xl bg-slate-deep">
        <div className="aspect-video w-full">
          <iframe
            src={youtubeEmbedUrl(videoId)}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="size-full border-0"
          />
        </div>
      </Modal>
    </>
  );
}
