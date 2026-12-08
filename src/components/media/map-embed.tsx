"use client";

import { MapPin } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * Interactive map that loads only on request: no Google request (and no
 * tracking) until the visitor presses the button, which also keeps the page light.
 */
export function MapEmbed({
  embedUrl,
  title,
  loadLabel,
  privacyNote,
}: {
  embedUrl: string;
  title: string;
  loadLabel: string;
  privacyNote: string;
}) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="relative aspect-[16/10] overflow-hidden rounded-card border border-line bg-line/40 sm:aspect-[16/7]">
      {loaded ? (
        <iframe
          src={embedUrl}
          title={title}
          loading="lazy"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
          className="absolute inset-0 size-full border-0"
        />
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-surface text-ocean-ink shadow">
            <MapPin className="size-6" aria-hidden />
          </span>
          <Button onClick={() => setLoaded(true)}>{loadLabel}</Button>
          <p className="max-w-sm text-xs text-muted">{privacyNote}</p>
        </div>
      )}
    </div>
  );
}
