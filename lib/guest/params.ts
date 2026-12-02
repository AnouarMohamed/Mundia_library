export const GUEST_PAGE_SIZE = 12;
export const GUEST_MAX_PAGE = 100;

type Value = string | string[] | undefined;

export function parseGuestParams(params: Record<string, Value>) {
  const search =
    typeof params.search === "string" ? params.search.trim().slice(0, 100) : "";
  const number = typeof params.page === "string" ? Number(params.page) : 1;
  const page =
    Number.isSafeInteger(number) && number >= 1
      ? Math.min(number, GUEST_MAX_PAGE)
      : 1;
  return {
    search,
    page,
    kind:
      params.kind === "resources" ? ("resources" as const) : ("books" as const),
  };
}

export type GuestParams = ReturnType<typeof parseGuestParams>;

export function guestPageHref(params: GuestParams, page: number) {
  const query = new URLSearchParams();
  if (params.kind === "resources") query.set("kind", "resources");
  if (params.search) query.set("search", params.search);
  if (page > 1) query.set("page", String(page));
  return query.size ? `/guest?${query}` : "/guest";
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
