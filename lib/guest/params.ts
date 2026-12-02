export const GUEST_PAGE_SIZE = 12;
export const GUEST_MAX_PAGE = 100;
const MAX_CURSOR_LENGTH = 600;

type Value = string | string[] | undefined;

type GuestCursor = { kind: "books" | "resources"; title: string; id: string };

function parseCursor(value: Value): GuestCursor | null {
  if (typeof value !== "string" || value.length > MAX_CURSOR_LENGTH) return null;
  try {
    const decoded = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Record<
      string,
      unknown
    >;
    return (decoded.kind === "books" || decoded.kind === "resources") &&
      typeof decoded.title === "string" &&
      decoded.title.length <= 255 &&
      typeof decoded.id === "string" &&
      isGuestId(decoded.id)
      ? { kind: decoded.kind, title: decoded.title, id: decoded.id }
      : null;
  } catch {
    return null;
  }
}

export function guestCursor(kind: GuestCursor["kind"], title: string, id: string) {
  return Buffer.from(JSON.stringify({ kind, title, id }), "utf8").toString("base64url");
}

export function parseGuestParams(params: Record<string, Value>) {
  const search =
    typeof params.search === "string" ? params.search.trim().slice(0, 100) : "";
  const number = typeof params.page === "string" ? Number(params.page) : 1;
  const page =
    Number.isSafeInteger(number) && number >= 1
      ? Math.min(number, GUEST_MAX_PAGE)
      : 1;
  const category =
    typeof params.category === "string" ? params.category.trim().slice(0, 128) : "";
  return {
    search,
    page,
    category,
    available: params.available === "true",
    cursor: parseCursor(params.cursor),
    kind: params.kind === "resources"
      ? ("resources" as const)
      : params.kind === "all"
        ? ("all" as const)
        : (params.kind === undefined ? ("all" as const) : ("books" as const)),
  };
}

export type GuestParams = ReturnType<typeof parseGuestParams>;

export function guestPageHref(params: GuestParams, page: number) {
  const query = new URLSearchParams();
  if (params.kind !== "books") query.set("kind", params.kind);
  if (params.search) query.set("search", params.search);
  if (params.category) query.set("category", params.category);
  if (params.available) query.set("available", "true");
  if (page > 1) query.set("page", String(page));
  return query.size ? `/guest?${query}` : "/guest";
}

export function guestCursorHref(params: GuestParams, cursor: string) {
  const query = new URLSearchParams();
  if (params.kind !== "books") query.set("kind", params.kind);
  if (params.search) query.set("search", params.search);
  if (params.category) query.set("category", params.category);
  if (params.available) query.set("available", "true");
  query.set("cursor", cursor);
  return `/guest?${query}`;
}

export const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

export const isGuestId = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

/** Guest covers cannot reference private local assets or arbitrary URLs. */
export function guestCover(value: string | null) {
  if (!value || value.length > 2048 || /[\s\\]/.test(value)) return "";
  if (/^\/images\/[a-z0-9/_\-.]+$/i.test(value) && !value.includes(".."))
    return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      ["ik.imagekit.io", "m.media-amazon.com", "placehold.co"].includes(
        url.hostname,
      )
      ? url.href
      : "";
  } catch {
    return "";
  }
}

export function guestExternalHref(value: string | null) {
  if (!value || value.length > 2048 || /[\s\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port
      ? url.href
      : null;
  } catch {
    return null;
  }
}
