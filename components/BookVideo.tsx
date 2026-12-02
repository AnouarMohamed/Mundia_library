/** Native playback also supports ImageKit delivery URLs without a client SDK. */
const BookVideo = ({ videoUrl }: { videoUrl: string }) => {
  let valid = videoUrl.startsWith("data:video/");
  if (!valid) {
    try {
      const url = new URL(videoUrl);
      valid =
        url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        (/\.(mp4|webm|ogg|avi|mov)$/i.test(url.pathname) ||
          url.pathname.includes("/video/") ||
          (url.hostname === "ik.imagekit.io" &&
            url.pathname.includes("/books/videos/")));
    } catch {
      valid = false;
    }
  }
  return valid ? (
    <video
      src={videoUrl}
      controls
      preload="none"
      className="h-auto w-full max-w-full rounded-lg"
    />
  ) : (
    <p className="py-6 text-sm text-[var(--mundia-muted)]">
      No video available.
    </p>
  );
};

export default BookVideo;
