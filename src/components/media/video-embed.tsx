import { ExternalLink, Play } from "lucide-react";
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
      className="group flex aspect-video flex-col items-center justify-center gap-3 rounded-card bg-slate-deep p-6 text-center text-white shadow-lg"
    >
      <span className="flex size-16 items-center justify-center rounded-full bg-crimson transition-transform group-hover:scale-110">
        <Play className="ml-1 size-7 fill-current" aria-hidden />
      </span>
      <span className="font-semibold text-balance">{title}</span>
      <span className="inline-flex items-center gap-1.5 text-sm text-slate-300 underline underline-offset-4">
        {watchLabel}
        <ExternalLink className="size-3.5" aria-hidden />
      </span>
    </a>
  );
}
