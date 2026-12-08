import { ExternalLink, Play } from "lucide-react";
import Image from "next/image";
import { PHOTOS } from "@/config/photos";
import { youtubeSearchUrl } from "@/lib/youtube";
import { YouTubeFacade } from "./youtube-facade";

/**
 * A branded video. With a video id configured (Admin → Settings → videos) it
 * shows the lazy player; until then it links to YouTube for the video's title
 * instead of inventing an id.
 */
export function VideoEmbed({
  videoId,
  title,
  playLabel,
  watchLabel,
}: {
  videoId: string | null;
  title: string;
  playLabel: string;
  watchLabel: string;
}) {
  if (videoId) return <YouTubeFacade videoId={videoId} title={title} playLabel={playLabel} />;

  return (
    <a
      href={youtubeSearchUrl(title)}
      target="_blank"
      rel="noopener noreferrer"
      className="group relative isolate flex aspect-video flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl bg-slate-deep p-6 text-center text-white shadow-xl"
    >
      <Image src={PHOTOS.market.src} alt="" fill sizes="(min-width: 1024px) 560px, 100vw" className="-z-20 object-cover transition-transform duration-700 group-hover:scale-105" style={{ objectPosition: PHOTOS.market.position }} />
      <div className="absolute inset-0 -z-10 bg-slate-deep/70" aria-hidden />
      <span className="flex size-16 items-center justify-center rounded-full bg-gradient-to-br from-[#d9263b] to-[#d9480f] shadow-lg shadow-[#d9263b]/40 transition-transform group-hover:scale-110">
        <Play className="ml-1 size-7 fill-current" aria-hidden />
      </span>
      <span className="font-display text-xl font-bold text-balance sm:text-2xl">{title}</span>
      <span className="inline-flex items-center gap-1.5 text-sm text-slate-200 underline underline-offset-4">
        {watchLabel}
        <ExternalLink className="size-3.5" aria-hidden />
      </span>
    </a>
  );
}
