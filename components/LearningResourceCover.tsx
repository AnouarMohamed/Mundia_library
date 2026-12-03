"use client";

import Image from "next/image";
import { useState } from "react";
import { resolveOfficialLearningResourceCover } from "@/lib/learning-resources/cover-policy";
import { formatLearningResourceText } from "@/lib/learning-resources/display-text";
import { officialSourceArtwork } from "@/lib/learning-resources/source-artwork";

interface LearningResourceCoverProps {
  title: string;
  category: string;
  sourceName: string;
  sourceUrl: string;
  coverUrl: string | null;
  coverAlt: string | null;
  size?: "list" | "detail";
}

export function LearningResourceCover({
  title,
  sourceName,
  sourceUrl,
  coverUrl,
  coverAlt,
  size = "list",
}: LearningResourceCoverProps) {
  const [failedCoverUrl, setFailedCoverUrl] = useState<string | null>(null);
  const officialCover = resolveOfficialLearningResourceCover({
    coverUrl,
    sourceName,
    sourceUrl,
  });
  const visibleCover = officialCover === failedCoverUrl ? null : officialCover;
  const sourceArtwork = visibleCover
    ? null
    : officialSourceArtwork(sourceName, sourceUrl);
  const displayTitle = formatLearningResourceText(title);
  const displaySource = formatLearningResourceText(sourceName);
  const dimensions =
    size === "detail"
      ? "aspect-[3/4] w-full max-w-56"
      : "h-28 w-20 sm:h-40 sm:w-28";

  return (
    <div
      className={`${dimensions} shrink-0 overflow-hidden border border-[var(--mundia-line)] bg-[var(--mundia-panel)]`}
    >
      {visibleCover ? (
        // The browser loads this verified official-source asset directly. Mundia
        // does not copy it into application storage or the Next.js image proxy.
        <Image
          src={visibleCover}
          alt={
            coverAlt
              ? formatLearningResourceText(coverAlt)
              : `Official cover of ${displayTitle}`
          }
          width={280}
          height={373}
          loading={size === "detail" ? "eager" : "lazy"}
          referrerPolicy="no-referrer"
          unoptimized
          onError={() => setFailedCoverUrl(visibleCover)}
          className="h-full w-full object-cover"
        />
      ) : sourceArtwork ? (
        <div className="flex h-full flex-col items-center justify-center gap-2 bg-[var(--mundia-navy-strong)] p-2 text-center text-[var(--mundia-surface)]">
          <Image
            src={sourceArtwork.image}
            alt={sourceArtwork.alt}
            width={96}
            height={96}
            className={
              size === "detail"
                ? "size-24 object-contain"
                : "size-11 object-contain sm:size-16"
            }
          />
          <span className="line-clamp-2 text-[9px] font-semibold leading-tight sm:text-xs">
            {displaySource}
          </span>
          {size === "detail" && (
            <span className="text-xs text-[var(--mundia-surface)]/70">
              Official source artwork
            </span>
          )}
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="flex h-full flex-col bg-[var(--mundia-panel)] p-2.5 text-[var(--mundia-ink)] sm:p-3.5"
        >
          <span className="line-clamp-2 text-[8px] font-semibold leading-tight tracking-wide text-[var(--mundia-muted)] uppercase sm:text-[9px]">
            {officialCover ? "Cover unavailable" : "No published cover"}
          </span>
          <span className="mt-auto line-clamp-3 font-serif text-sm leading-tight sm:text-base">
            {displayTitle}
          </span>
          <span className="mt-2 line-clamp-2 border-t border-[var(--mundia-line)] pt-2 text-[8px] leading-tight text-[var(--mundia-muted)] sm:text-[9px]">
            {displaySource}
          </span>
        </div>
      )}
    </div>
  );
}
