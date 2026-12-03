const SOURCE_ARTWORK = {
  "OWASP Cheat Sheet Series": {
    host: "cheatsheetseries.owasp.org",
    image: "/images/learning-sources/owasp.webp",
    alt: "OWASP Cheat Sheet Series logo",
  },
  "Kubernetes Documentation": {
    host: "kubernetes.io",
    image: "/images/learning-sources/kubernetes.webp",
    alt: "Kubernetes logo",
  },
  "Rocky Linux Documentation": {
    host: "rocky-linux.github.io",
    image: "/images/learning-sources/rocky.webp",
    alt: "Rocky Linux logo",
  },
} as const;

export function officialSourceArtwork(sourceName: string, sourceUrl: string) {
  const artwork = SOURCE_ARTWORK[sourceName as keyof typeof SOURCE_ARTWORK];
  if (!artwork) return null;
  try {
    const url = new URL(sourceUrl);
    if (
      url.protocol !== "https:" ||
      url.hostname !== artwork.host ||
      url.username ||
      url.password ||
      url.port
    ) {
      return null;
    }
    return artwork;
  } catch {
    return null;
  }
}
