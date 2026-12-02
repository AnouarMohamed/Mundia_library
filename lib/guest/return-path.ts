const GUEST_DETAIL_PATH =
  /^\/guest\/(?:books|resources)\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const COURSE_DETAIL_PATH =
  /^\/courses\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

export function safeGuestReturnPath(value: unknown) {
  if (typeof value !== "string" || value.length > 512) return "/";
  try {
    const url = new URL(value, "https://mundialibrary.tech");
    const fixedLocalPath = ["/guest", "/my-library", "/courses"].includes(url.pathname);
    return url.origin === "https://mundialibrary.tech" &&
      (fixedLocalPath || GUEST_DETAIL_PATH.test(url.pathname) || COURSE_DETAIL_PATH.test(url.pathname))
      ? url.pathname
      : "/";
  } catch {
    return "/";
  }
}
