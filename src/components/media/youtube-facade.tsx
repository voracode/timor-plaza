"use client";

import { Play } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { youtubeEmbedUrl, youtubeThumbnail } from "@/lib/youtube";

/**
 * Video as a lightbox: the page shows only a thumbnail (nothing from YouTube loads, no cookies are set);
 * pressing play opens a large dark dialog over the page and starts the video from youtube-nocookie.com.
 * Esc, the close button or a click on the backdrop closes it and stops playback.
 */
export function YouTubeFacade({ videoId, title, playLabel }: { videoId: string; title: string; playLabel: string }) {
  const t = useTranslations("Common");
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${playLabel}: ${title}`}
        aria-haspopup="dialog"
        className="group relative block aspect-video w-full overflow-hidden rounded-3xl bg-slate-deep shadow-xl"
      >
        <Image
          src={youtubeThumbnail(videoId)}
          alt=""
          fill
          unoptimized
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover opacity-90 transition duration-700 group-hover:scale-105 group-hover:opacity-100"
        />
        <span className="absolute inset-0 bg-gradient-to-t from-slate-deep/80 via-slate-deep/10 to-transparent" aria-hidden />
        <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" aria-hidden>
          <span className="absolute inset-0 animate-ping rounded-full bg-white/40 motion-reduce:animate-none" />
          <span className="relative flex size-[4.5rem] items-center justify-center rounded-full bg-gradient-to-br from-[#d9263b] to-[#d9480f] text-white shadow-2xl shadow-[#d9263b]/40 transition-transform duration-300 group-hover:scale-110">
            <Play className="ml-1 size-8 fill-current" />
          </span>
        </span>
        <span className="absolute right-5 bottom-4 left-5 text-left font-display text-lg font-bold text-white drop-shadow sm:text-xl">{title}</span>
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        label={title}
        closeLabel={t("close")}
        className="w-[min(94vw,72rem)] max-w-none rounded-3xl border-white/10 bg-black shadow-[0_30px_120px_rgba(0,0,0,0.65)] backdrop:bg-black/85"
      >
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
