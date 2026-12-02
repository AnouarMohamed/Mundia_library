-- Keep keyset navigation of the complete active catalogue bounded as it grows.
CREATE INDEX "books_guest_title_id_idx"
  ON "public"."books" ("title", "id")
  WHERE "is_active" = true;

CREATE INDEX "books_guest_genre_title_id_idx"
  ON "public"."books" ("genre", "title", "id")
  WHERE "is_active" = true;
