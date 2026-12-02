CREATE TABLE "public"."course_reading_lists" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "course_code" varchar(32) NOT NULL,
  "course_name" varchar(160) NOT NULL,
  "term" varchar(80) NOT NULL,
  "title" varchar(255) NOT NULL,
  "description" varchar(1500) DEFAULT '' NOT NULL,
  "status" varchar(16) DEFAULT 'DRAFT' NOT NULL,
  "created_by" uuid NOT NULL REFERENCES "public"."users"("id") ON DELETE RESTRICT,
  "published_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "course_reading_lists_status_valid"
    CHECK ("status" IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  CONSTRAINT "course_reading_lists_metadata_valid"
    CHECK (
      char_length(btrim("course_code")) BETWEEN 2 AND 32
      AND char_length(btrim("course_name")) BETWEEN 2 AND 160
      AND char_length(btrim("term")) BETWEEN 2 AND 80
      AND char_length(btrim("title")) BETWEEN 2 AND 255
    ),
  CONSTRAINT "course_reading_lists_publish_valid"
    CHECK ("status" <> 'PUBLISHED' OR "published_at" IS NOT NULL),
  CONSTRAINT "course_reading_lists_timestamps_valid"
    CHECK ("updated_at" >= "created_at")
);

CREATE INDEX "course_reading_lists_public_idx"
  ON "public"."course_reading_lists" ("status", "course_code", "term", "title");

CREATE TABLE "public"."course_reading_list_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "list_id" uuid NOT NULL REFERENCES "public"."course_reading_lists"("id") ON DELETE CASCADE,
  "book_id" uuid REFERENCES "public"."books"("id") ON DELETE RESTRICT,
  "resource_id" uuid REFERENCES "public"."learning_resources"("id") ON DELETE RESTRICT,
  "designation" varchar(16) NOT NULL,
  "display_order" integer NOT NULL,
  "note" varchar(500) DEFAULT '' NOT NULL,
  CONSTRAINT "course_reading_list_items_target_valid"
    CHECK (("book_id" IS NULL) <> ("resource_id" IS NULL)),
  CONSTRAINT "course_reading_list_items_designation_valid"
    CHECK ("designation" IN ('REQUIRED', 'RECOMMENDED')),
  CONSTRAINT "course_reading_list_items_order_valid"
    CHECK ("display_order" BETWEEN 0 AND 250),
  CONSTRAINT "course_reading_list_items_order_unique"
    UNIQUE ("list_id", "display_order")
);

CREATE INDEX "course_reading_list_items_list_idx"
  ON "public"."course_reading_list_items" ("list_id", "display_order");

CREATE TABLE "public"."missing_title_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "requester_id" uuid NOT NULL REFERENCES "public"."users"("id") ON DELETE CASCADE,
  "title" varchar(255) NOT NULL,
  "normalized_title" varchar(255) NOT NULL,
  "author" varchar(255),
  "isbn" varchar(20),
  "course_code" varchar(32),
  "reason" varchar(1000) DEFAULT '' NOT NULL,
  "status" varchar(16) DEFAULT 'PENDING' NOT NULL,
  "staff_note" varchar(1000),
  "alternative_book_id" uuid REFERENCES "public"."books"("id") ON DELETE RESTRICT,
  "reviewed_by" uuid REFERENCES "public"."users"("id") ON DELETE RESTRICT,
  "reviewed_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "missing_title_requests_status_valid"
    CHECK ("status" IN ('PENDING', 'ALTERNATIVE', 'ACQUIRED', 'DECLINED')),
  CONSTRAINT "missing_title_requests_title_valid"
    CHECK (
      char_length(btrim("title")) BETWEEN 2 AND 255
      AND char_length(btrim("normalized_title")) BETWEEN 2 AND 255
    ),
  CONSTRAINT "missing_title_requests_review_valid"
    CHECK (
      ("status" = 'PENDING' AND "reviewed_by" IS NULL AND "reviewed_at" IS NULL)
      OR ("status" <> 'PENDING' AND "reviewed_by" IS NOT NULL AND "reviewed_at" IS NOT NULL)
    ),
  CONSTRAINT "missing_title_requests_alternative_valid"
    CHECK ("status" <> 'ALTERNATIVE' OR "alternative_book_id" IS NOT NULL)
);

CREATE INDEX "missing_title_requests_member_idx"
  ON "public"."missing_title_requests" ("requester_id", "created_at");
CREATE INDEX "missing_title_requests_queue_idx"
  ON "public"."missing_title_requests" ("status", "created_at");
CREATE UNIQUE INDEX "missing_title_requests_open_title_unique"
  ON "public"."missing_title_requests" ("requester_id", "normalized_title")
  WHERE "status" IN ('PENDING', 'ALTERNATIVE');

CREATE TABLE "public"."saved_titles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "public"."users"("id") ON DELETE CASCADE,
  "book_id" uuid REFERENCES "public"."books"("id") ON DELETE CASCADE,
  "resource_id" uuid REFERENCES "public"."learning_resources"("id") ON DELETE CASCADE,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "saved_titles_target_valid"
    CHECK (("book_id" IS NULL) <> ("resource_id" IS NULL))
);

CREATE INDEX "saved_titles_member_idx"
  ON "public"."saved_titles" ("user_id", "created_at");
CREATE UNIQUE INDEX "saved_titles_book_unique"
  ON "public"."saved_titles" ("user_id", "book_id") WHERE "book_id" IS NOT NULL;
CREATE UNIQUE INDEX "saved_titles_resource_unique"
  ON "public"."saved_titles" ("user_id", "resource_id") WHERE "resource_id" IS NOT NULL;

CREATE TABLE "public"."resource_link_reports" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "resource_id" uuid NOT NULL REFERENCES "public"."learning_resources"("id") ON DELETE RESTRICT,
  "reporter_id" uuid NOT NULL REFERENCES "public"."users"("id") ON DELETE CASCADE,
  "reason" varchar(24) NOT NULL,
  "details" varchar(500) DEFAULT '' NOT NULL,
  "status" varchar(16) DEFAULT 'OPEN' NOT NULL,
  "resolution" varchar(500),
  "reviewed_by" uuid REFERENCES "public"."users"("id") ON DELETE RESTRICT,
  "reviewed_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "resource_link_reports_reason_valid"
    CHECK ("reason" IN ('BROKEN', 'WRONG_ITEM', 'OTHER')),
  CONSTRAINT "resource_link_reports_status_valid"
    CHECK ("status" IN ('OPEN', 'RESOLVED', 'DISMISSED')),
  CONSTRAINT "resource_link_reports_review_valid"
    CHECK (
      ("status" = 'OPEN' AND "reviewed_by" IS NULL AND "reviewed_at" IS NULL)
      OR ("status" <> 'OPEN' AND "reviewed_by" IS NOT NULL AND "reviewed_at" IS NOT NULL)
    )
);

CREATE INDEX "resource_link_reports_queue_idx"
  ON "public"."resource_link_reports" ("status", "created_at");
CREATE INDEX "resource_link_reports_resource_idx"
  ON "public"."resource_link_reports" ("resource_id", "status");
CREATE UNIQUE INDEX "resource_link_reports_open_unique"
  ON "public"."resource_link_reports" ("resource_id", "reporter_id")
  WHERE "status" = 'OPEN';
