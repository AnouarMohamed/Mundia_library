ALTER TABLE "public"."users"
  ALTER COLUMN "university_card" DROP NOT NULL;

ALTER TABLE "public"."users"
  ADD COLUMN "email_verified_at" timestamptz;

CREATE TABLE "public"."student_registration_verifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "email" text NOT NULL,
  "token_hash" varchar(64),
  "session_hash" varchar(64),
  "verified_at" timestamptz,
  "expires_at" timestamptz NOT NULL,
  "last_sent_at" timestamptz DEFAULT now() NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "student_registration_verifications_token_hash_valid"
    CHECK ("token_hash" IS NULL OR "token_hash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "student_registration_verifications_session_hash_valid"
    CHECK ("session_hash" IS NULL OR "session_hash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "student_registration_verifications_state_valid"
    CHECK (
      ("token_hash" IS NOT NULL AND "session_hash" IS NULL AND "verified_at" IS NULL)
      OR ("token_hash" IS NULL AND "session_hash" IS NOT NULL AND "verified_at" IS NOT NULL)
    ),
  CONSTRAINT "student_registration_verifications_expiry_valid"
    CHECK ("expires_at" > "created_at")
);

CREATE UNIQUE INDEX "student_registration_verifications_email_unique"
  ON "public"."student_registration_verifications" ("email");
CREATE UNIQUE INDEX "student_registration_verifications_token_hash_unique"
  ON "public"."student_registration_verifications" ("token_hash")
  WHERE "token_hash" IS NOT NULL;
CREATE UNIQUE INDEX "student_registration_verifications_session_hash_unique"
  ON "public"."student_registration_verifications" ("session_hash")
  WHERE "session_hash" IS NOT NULL;
CREATE INDEX "student_registration_verifications_expires_at_idx"
  ON "public"."student_registration_verifications" ("expires_at");
