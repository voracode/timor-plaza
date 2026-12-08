"use client";

import { MapPin } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { PHOTOS } from "@/config/photos";
import { cn } from "@/lib/utils";

/**
 * Interactive map that loads only on request: no Google request (and no
 * tracking) until the visitor presses the button, which also keeps the page light.
 * Until then a photograph of the building sits behind a glass card with the address.
 */
export function MapEmbed({
  embedUrl,
  title,
  loadLabel,
  privacyNote,
  address,
  heading,
}: {
  embedUrl: string;
  /** Accessible title of the iframe. */
  title: string;
  loadLabel: string;
  privacyNote: string;
  address: string;
  /** Place name shown on the card before the map is loaded. */
  heading: string;
}) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="relative isolate aspect-[4/5] overflow-hidden rounded-3xl border border-line bg-slate-deep shadow-lg sm:aspect-[16/9] lg:aspect-[16/7]">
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
        <>
          <Image src={PHOTOS.mall.src} alt="" fill sizes="(min-width: 1280px) 1216px, 100vw" className="-z-20 object-cover" style={{ objectPosition: "50% 40%" }} />
          <div className="absolute inset-0 -z-10 bg-slate-deep/60" aria-hidden />
          <div className="flex size-full items-center justify-center p-5">
            <div className="w-full max-w-md rounded-3xl border border-white/20 bg-slate-deep/60 p-7 text-center text-white shadow-2xl backdrop-blur-xl sm:p-9">
              <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-mark-red shadow-lg">
                <MapPin className="size-7" aria-hidden />
              </span>
              <p className="mt-5 font-display text-2xl leading-snug font-bold text-balance">{heading}</p>
              <p className="mt-2 text-sm text-slate-200">{address}</p>
              <button type="button" onClick={() => setLoaded(true)} className={cn(buttonVariants({ variant: "hero", size: "lg" }), "mt-6")}>
                {loadLabel}
              </button>
              <p className="mx-auto mt-4 max-w-xs text-xs text-slate-300">{privacyNote}</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
