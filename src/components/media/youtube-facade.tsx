"use client";

import { Play } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { youtubeEmbedUrl, youtubeThumbnail } from "@/lib/youtube";

/**
 * Lazy YouTube player. Only a thumbnail is loaded until the visitor presses
 * play, so the page stays fast and no third-party cookies are set up front;
 * the player itself comes from youtube-nocookie.com.
 */
export function YouTubeFacade({ videoId, title, playLabel }: { videoId: string; title: string; playLabel: string }) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="relative aspect-video overflow-hidden rounded-card bg-slate-deep shadow-lg">
      {playing ? (
        <iframe
          src={youtubeEmbedUrl(videoId)}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 size-full border-0"
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} aria-label={`${playLabel}: ${title}`} className="group absolute inset-0 size-full">
          <Image src={youtubeThumbnail(videoId)} alt="" fill unoptimized sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover opacity-90 transition group-hover:opacity-100" />
          <span className="absolute inset-0 bg-gradient-to-t from-slate-deep/70 to-transparent" aria-hidden />
          <span className="absolute top-1/2 left-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-crimson text-white shadow-xl transition-transform group-hover:scale-110">
            <Play className="ml-1 size-7 fill-current" aria-hidden />
          </span>
          <span className="absolute right-4 bottom-3 left-4 text-left text-sm font-semibold text-white drop-shadow">{title}</span>
        </button>
      )}
    </div>
  );
}
