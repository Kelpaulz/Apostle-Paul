"use client";

import React, { useEffect, useState } from "react";
import { isIndexedDbAssetUrl, resolveMediaUrl } from "@/lib/mediaStorage";

export function useResolvedMediaUrl(url?: string | null): string | undefined {
  const [resolved, setResolved] = useState<string | undefined>(() =>
    url && !isIndexedDbAssetUrl(url) ? url : undefined
  );

  useEffect(() => {
    let cancelled = false;
    if (!url) {
      setResolved(undefined);
      return;
    }
    if (!isIndexedDbAssetUrl(url)) {
      setResolved(url);
      return;
    }
    resolveMediaUrl(url).then((nextUrl) => {
      if (!cancelled) {
        setResolved(nextUrl);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return resolved;
}

export function ResolvedImage({
  src,
  alt = "",
  className = "",
  style,
}: {
  src?: string | null;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const resolved = useResolvedMediaUrl(src);
  if (!resolved) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={resolved} alt={alt} className={className} style={style} />
  );
}

export function ResolvedVideo({
  src,
  className = "",
}: {
  src?: string | null;
  className?: string;
}) {
  const resolved = useResolvedMediaUrl(src);
  if (!resolved) return null;
  return (
    <video
      src={resolved}
      autoPlay
      loop
      muted
      playsInline
      className={className}
    />
  );
}
