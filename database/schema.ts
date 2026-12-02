import { sql } from "drizzle-orm";
import {
  pgEnum,
  pgTable,
  varchar,
  integer,
  text,
  date,
  boolean,
  numeric,
  timestamp,
  uuid,
  check,
  index,
  primaryKey,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Enumeration of possible user account statuses.
 * - PENDING: Initial state after registration, awaiting approval.
 * - APPROVED: Active account allowed to use the library.
 * - REJECTED: Account denied by an administrator.
 */
export const userStatusEnum = pgEnum("status", [
  "PENDING",
  "APPROVED",
  "REJECTED",
]);

/**
 * Enumeration of user roles within the system.
 * - USER: Standard student access (borrow, return, review).
 * - ADMIN: Operational access (catalog, circulation, analytics).
 * - SUPER_ADMIN: Security governance access (administrator lifecycle).
 */
export const userRoleEnum = pgEnum("role", ["USER", "ADMIN", "SUPER_ADMIN"]);

/**
 * High-risk administrative capabilities enforced in addition to the ADMIN
 * role. The values are stored as constrained text so adding a capability is a
 * reviewed schema change without PostgreSQL enum deployment restrictions.
 */
export const adminCapabilityValues = [
  "identity_evidence.read",
  "users.manage_status",
  "roles.manage_admin",
  "exports.read",
  "fines.manage_policy",
  "fines.recalculate",
  "automation.execute",
  "bulk.execute",
  "capabilities.manage",
] as const;

export type AdminCapability = (typeof adminCapabilityValues)[number];

/**
 * Enumeration of borrow record statuses.
 * - PENDING: Request submitted by a user, awaiting admin approval.
 * - BORROWED: Request approved, book is currently with the user.
 * - RETURNED: Book has been successfully returned.
 */
export const borrowStatusEnum = pgEnum("borrow_status", [
  "PENDING",
  "BORROWED",
  "RETURNED",
]);

/**
 * Enumeration for generic administrative request statuses (e.g., admin role requests, renewal requests).
 * - PENDING: Initial state of the request.
 * - APPROVED: Request granted by an administrator.
 * - REJECTED: Request denied by an administrator.
 */
export const requestStatusEnum = userStatusEnum;

/**
 * Enumeration of notification types for UI display and categorization.
 */
export const notificationTypeEnum = pgEnum("notification_type", [
  "INFO",
  "SUCCESS",
  "WARNING",
  "ERROR",
]);

/**
 * Users table storing both student and administrator accounts.
 */
export const users = pgTable("users", {
  /** Unique identifier for the user (UUID v4). */
  id: uuid("id").notNull().primaryKey().defaultRandom(),
  /** Full legal name of the user. */
  fullName: varchar("full_name", { length: 255 }).notNull(),
  /** Email address used for login and notifications. */
  email: text("email").notNull().unique(),
  /** Unique university identification number. */
  universityId: integer("university_id").notNull().unique(),
  /** Hashed password. */
  password: text("password").notNull(),
  /** URL or reference to the user's university ID card image. */
  universityCard: text("university_card"),
  /** Current account approval status. */
  status: userStatusEnum("status").notNull().default("PENDING"),
  /** Assigned role determining access levels. */
  role: userRoleEnum("role").notNull().default("USER"),
  /** Date of the user's last interaction with the platform. */
  lastActivityDate: date("last_activity_date", { mode: "string" }).default(
    sql`CURRENT_DATE`,
  ),
  /** Timestamp of the last successful login. */
  lastLogin: timestamp("last_login", { mode: "date", withTimezone: true }),
  /** Mailbox verification time for accounts created through self-service signup. */
  emailVerifiedAt: timestamp("email_verified_at", {
    mode: "date",
    withTimezone: true,
  }),
  /** Timestamp when the user record was created. */
  createdAt: timestamp("created_at", {
    mode: "date",
    withTimezone: true,
  }).defaultNow(),
});

/** Short-lived, privacy-minimized email and signup session challenges. */
export const studentRegistrationVerifications = pgTable(
  "student_registration_verifications",
  {
    id: uuid("id").notNull().primaryKey().defaultRandom(),
    email: text("email").notNull(),
    /** SHA-256 digest only; the raw bearer token is never persisted. */
    tokenHash: varchar("token_hash", { length: 64 }),
    /** Verified-browser session, also stored only as a digest. */
    sessionHash: varchar("session_hash", { length: 64 }),
    verifiedAt: timestamp("verified_at", {
      mode: "date",
      withTimezone: true,
    }),
    expiresAt: timestamp("expires_at", {
      mode: "date",
      withTimezone: true,
    }).notNull(),
    lastSentAt: timestamp("last_sent_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (registration) => [
    uniqueIndex("student_registration_verifications_email_unique").on(
      registration.email,
    ),
    uniqueIndex("student_registration_verifications_token_hash_unique")
      .on(registration.tokenHash)
      .where(sql`${registration.tokenHash} is not null`),
    uniqueIndex("student_registration_verifications_session_hash_unique")
      .on(registration.sessionHash)
      .where(sql`${registration.sessionHash} is not null`),
    index("student_registration_verifications_expires_at_idx").on(
      registration.expiresAt,
    ),
    check(
      "student_registration_verifications_token_hash_valid",
      sql`${registration.tokenHash} is null or ${registration.tokenHash} ~ '^[0-9a-f]{64}$'`,
    ),
    check(
      "student_registration_verifications_session_hash_valid",
      sql`${registration.sessionHash} is null or ${registration.sessionHash} ~ '^[0-9a-f]{64}$'`,
    ),
    check(
      "student_registration_verifications_state_valid",
      sql`(${registration.tokenHash} is not null and ${registration.sessionHash} is null and ${registration.verifiedAt} is null) or (${registration.tokenHash} is null and ${registration.sessionHash} is not null and ${registration.verifiedAt} is not null)`,
    ),
    check(
      "student_registration_verifications_expiry_valid",
      sql`${registration.expiresAt} > ${registration.createdAt}`,
    ),
  ],
);

/**
 * Pre-provisioned institutional identities.
 *
 * The OIDC issuer and subject are the only lookup key. Email is deliberately
 * not a key and provider tokens are never stored in this table.
 */
export const federatedIdentities = pgTable(
  "federated_identities",
  {
    /** Opaque revocable session binding carried in encrypted BFF sessions. */
    bindingId: uuid("binding_id")
      .notNull()
      .defaultRandom()
      .unique("federated_identities_binding_id_unique"),
    /** Exact OIDC issuer string; never normalized by the application. */
    issuer: text("issuer").notNull(),
    /** Provider-stable OIDC subject scoped to the exact issuer. */
    subject: text("subject").notNull(),
    /** Stable local account used for application authorization. */
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Provisioning timestamp. Provider credentials and tokens are not stored. */
    createdAt: timestamp("created_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (identity) => [
    primaryKey({
      columns: [identity.issuer, identity.subject],
      name: "federated_identities_issuer_subject_pk",
    }),
    unique("federated_identities_issuer_user_unique").on(
      identity.issuer,
      identity.userId,
    ),
    index("federated_identities_user_idx").on(identity.userId),
    check(
      "federated_identities_issuer_length",
      sql`char_length(${identity.issuer}) between 1 and 2048`,
    ),
    check(
      "federated_identities_subject_length",
      sql`char_length(${identity.subject}) between 1 and 1024`,
    ),
  ],
);

/**
 * Append-only grants for high-risk administrative capabilities.
 *
 * A grant may only transition once from active to revoked. Database triggers
 * enforce that lifecycle and append the corresponding audit event.
 */
export const adminCapabilityAssignments = pgTable(
  "admin_capability_assignments",
  {
    id: uuid("id").notNull().primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    capability: varchar("capability", { length: 64 })
      .$type<AdminCapability>()
      .notNull(),
    grantedBy: uuid("granted_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    grantReason: varchar("grant_reason", { length: 500 }).notNull(),
    grantedAt: timestamp("granted_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", {
      mode: "date",
      withTimezone: true,
    }),
    revokedAt: timestamp("revoked_at", {
      mode: "date",
      withTimezone: true,
    }),
    revokedBy: uuid("revoked_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    revokeReason: varchar("revoke_reason", { length: 500 }),
  },
  (assignment) => [
    check(
      "admin_capability_assignments_capability_valid",
      sql`${assignment.capability} IN (${sql.raw(
        adminCapabilityValues
          .map((capability) => `'${capability.replaceAll("'", "''")}'`)
          .join(", "),
      )})`,
    ),
    check(
      "admin_capability_assignments_grant_reason_valid",
      sql`char_length(btrim(${assignment.grantReason})) BETWEEN 10 AND 500`,
    ),
    check(
      "admin_capability_assignments_expiry_valid",
      sql`${assignment.expiresAt} IS NULL OR ${assignment.expiresAt} > ${assignment.grantedAt}`,
    ),
    check(
      "admin_capability_assignments_revocation_valid",
      sql`(
        ${assignment.revokedAt} IS NULL
        AND ${assignment.revokedBy} IS NULL
        AND ${assignment.revokeReason} IS NULL
      ) OR (
        ${assignment.revokedAt} IS NOT NULL
        AND ${assignment.revokedBy} IS NOT NULL
        AND char_length(btrim(${assignment.revokeReason})) BETWEEN 10 AND 500
        AND ${assignment.revokedAt} >= ${assignment.grantedAt}
      )`,
    ),
    index("admin_capability_assignments_user_lookup_idx").on(
      assignment.userId,
      assignment.capability,
      assignment.expiresAt,
    ),
  ],
);

/**
 * Distributed fixed-window security budgets for deployments without Redis.
 * Identifiers are SHA-256 digests; raw account names and client addresses are
 * never persisted.
 */
export const rateLimitBuckets = pgTable(
  "rate_limit_buckets",
  {
    scope: varchar("scope", { length: 64 }).notNull(),
    identifierHash: varchar("identifier_hash", { length: 64 }).notNull(),
    requestCount: integer("request_count").notNull().default(1),
    windowStartedAt: timestamp("window_started_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", {
      mode: "date",
      withTimezone: true,
    }).notNull(),
  },
  (bucket) => [
    primaryKey({
      columns: [bucket.scope, bucket.identifierHash],
      name: "rate_limit_buckets_pkey",
    }),
    check(
      "rate_limit_buckets_identifier_hash_valid",
      sql`char_length(${bucket.identifierHash}) = 64`,
    ),
    check(
      "rate_limit_buckets_request_count_positive",
      sql`${bucket.requestCount} > 0`,
    ),
    check(
      "rate_limit_buckets_window_valid",
      sql`${bucket.expiresAt} > ${bucket.windowStartedAt}`,
    ),
    index("rate_limit_buckets_expiry_idx").on(bucket.expiresAt),
  ],
);

/**
 * Books table containing the library's catalog.
 */
export const books = pgTable("books", {
  /** Unique identifier for the book (UUID v4). */
  id: uuid("id").notNull().primaryKey().defaultRandom(),
  /** Title of the book. */
  title: varchar("title", { length: 255 }).notNull(),
  /** Author(s) of the book. */
  author: varchar("author", { length: 255 }).notNull(),
  /** Genre(s) or category of the book. */
  genre: text("genre").notNull(),
  /** Average user rating (stored as integer for simplicity, e.g., 1-5). */
  rating: integer("rating").notNull(),
  /** URL to the book's cover image. */
  coverUrl: text("cover_url").notNull(),
  /** Dominant color of the cover for UI placeholder/theming. */
  coverColor: varchar("cover_color", { length: 7 }).notNull(),
  /** Long-form description or blurb of the book. */
  description: text("description").notNull(),
  /** Total number of physical copies owned by the library. */
  totalCopies: integer("total_copies").notNull().default(1),
  /** Number of copies currently available on the shelf. */
  availableCopies: integer("available_copies").notNull().default(0),
  /** URL to a video trailer or related content. */
  videoUrl: text("video_url").notNull(),
  /** Short summary or tagline of the book. */
  summary: varchar("summary").notNull(),
  /** International Standard Book Number. */
  isbn: varchar("isbn", { length: 20 }),
  /** Year of publication. */
  publicationYear: integer("publication_year"),
  /** Publishing house. */
  publisher: varchar("publisher", { length: 255 }),
  /** Primary language of the text. */
  language: varchar("language", { length: 50 }).default("English"),
  /** Total number of pages. */
  pageCount: integer("page_count"),
  /** Edition information (e.g., "3rd Edition"). */
  edition: varchar("edition", { length: 50 }),
  /** Flag to soft-delete or hide books from the catalog. */
  isActive: boolean("is_active").notNull().default(true),
  /** Timestamp of the last update to the book record. */
  updatedAt: timestamp("updated_at", {
    mode: "date",
    withTimezone: true,
  }).defaultNow(),
  /** ID of the user (admin) who last updated the record. */
  updatedBy: uuid("updated_by").references(() => users.id),
  /** Timestamp when the book was added to the catalog. */
  createdAt: timestamp("created_at", {
    mode: "date",
    withTimezone: true,
  }).defaultNow(),
}, (table) => [
  index("books_guest_title_id_idx")
    .on(table.title, table.id)
    .where(sql`${table.isActive} = true`),
  index("books_guest_genre_title_id_idx")
    .on(table.genre, table.title, table.id)
    .where(sql`${table.isActive} = true`),
]);

/**
 * Borrow records tracking the lifecycle of a book loan.
 */
export const borrowRecords = pgTable("borrow_records", {
  /** Unique identifier for the borrow record (UUID v4). */
  id: uuid("id").notNull().primaryKey().defaultRandom(),
  /** ID of the user who borrowed the book. */
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  /** ID of the book being borrowed. */
  bookId: uuid("book_id")
    .notNull()
    .references(() => books.id),
  /** Timestamp when the borrow request was initially made or approved. */
  borrowDate: timestamp("borrow_date", {
    mode: "date",
    withTimezone: true,
  })
    .notNull()
    .defaultNow(),
  /** Expected return date. */
  dueDate: date("due_date", { mode: "string" }),
  /** Actual return date. */
  returnDate: date("return_date", { mode: "string" }),
  /** Current status of the borrow lifecycle. */
  status: borrowStatusEnum("status").notNull().default("BORROWED"),
  /** Name or ID of the person who authorized the borrow (if applicable). */
  borrowedBy: text("borrowed_by"),
  /** Name or ID of the person who processed the return (if applicable). */
  returnedBy: text("returned_by"),
  /** Accumulated fine amount for overdue returns. */
  fineAmount: numeric("fine_amount", { precision: 10, scale: 2 }).default(
    "0.00",
  ),
  /** Administrative or student notes regarding the loan. */
  notes: text("notes"),
  /** Number of times the due date has been extended. */
  renewalCount: integer("renewal_count").notNull().default(0),
  /** Timestamp when the last automated reminder email was sent. */
  lastReminderSent: timestamp("last_reminder_sent", {
    mode: "date",
    withTimezone: true,
  }),
  /** Timestamp of the last record update. */
  updatedAt: timestamp("updated_at", {
    mode: "date",
    withTimezone: true,
  }).defaultNow(),
  /** Identifier for the person/system that last updated the record. */
  updatedBy: text("updated_by"),
  /** Timestamp when the record was created. */
  createdAt: timestamp("created_at", {
    mode: "date",
    withTimezone: true,
  }).defaultNow(),
});

/**
 * System configuration table for storing application-wide settings (e.g., fine rates).
 */
export const systemConfig = pgTable("system_config", {
  /** Unique identifier for the config entry. */
  id: uuid("id").notNull().primaryKey().defaultRandom(),
  /** Configuration key (e.g., "DAILY_FINE_RATE"). */
  key: varchar("key", { length: 100 }).notNull().unique(),
  /** Serialized configuration value. */
  value: text("value").notNull(),
  /** Human-readable description of what this setting controls. */
  description: text("description"),
  /** Last update timestamp. */
  updatedAt: timestamp("updated_at", {
    mode: "date",
    withTimezone: true,
  }).defaultNow(),
  /** Identifier for who last changed the setting. */
  updatedBy: text("updated_by"),
  /** Creation timestamp. */
  createdAt: timestamp("created_at", {
    mode: "date",
    withTimezone: true,
  }).defaultNow(),
});

/**
 * User-submitted reviews for books.
 */
export const bookReviews = pgTable("book_reviews", {
  /** Unique identifier for the review. */
  id: uuid("id").notNull().primaryKey().defaultRandom(),
  /** ID of the book being reviewed. */
  bookId: uuid("book_id")
    .notNull()
    .references(() => books.id),
  /** ID of the user who wrote the review. */
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  /** Star rating (e.g., 1-5). */
  rating: integer("rating").notNull(),
  /** Detailed written feedback. */
  comment: text("comment").notNull(),
  /** Creation timestamp. */
  createdAt: timestamp("created_at", {
    mode: "date",
    withTimezone: true,
  }).defaultNow(),
  /** Last update timestamp. */
  updatedAt: timestamp("updated_at", {
    mode: "date",
    withTimezone: true,
  }).defaultNow(),
});

/**
 * Requests for administrative privileges or account status changes.
 */
export const adminRequests = pgTable("admin_requests", {
  /** Unique identifier for the request. */
  id: uuid("id").notNull().primaryKey().defaultRandom(),
  /** ID of the user making the request. */
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  /** Reason provided by the user for why they need admin access. */
  requestReason: text("request_reason").notNull(),
  /** Current status of the request. */
  status: requestStatusEnum("status").notNull().default("PENDING"),
  /** ID of the administrator who reviewed this request. */
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  /** Timestamp of when the review occurred. */
  reviewedAt: timestamp("reviewed_at", { mode: "date", withTimezone: true }),
  /** Feedback provided by the reviewer if the request was rejected. */
  rejectionReason: text("rejection_reason"),
  /** Creation timestamp. */
  createdAt: timestamp("created_at", {
    mode: "date",
    withTimezone: true,
  }).defaultNow(),
  /** Last update timestamp. */
  updatedAt: timestamp("updated_at", {
    mode: "date",
    withTimezone: true,
  }).defaultNow(),
});

/**
 * Audit logs tracking sensitive or critical actions performed in the system.
 */
export const auditLogs = pgTable("audit_logs", {
  /** Unique identifier for the log entry. */
  id: uuid("id").notNull().primaryKey().defaultRandom(),
  /** ID of the user who performed the action. */
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  /** Short name of the action performed (e.g., "DELETE_BOOK"). */
  action: varchar("action", { length: 100 }).notNull(),
  /** ID of the entity affected by the action (if applicable). */
  targetId: text("target_id"),
  /** Type of the entity affected (e.g., "BOOK", "USER"). */
  targetType: varchar("target_type", { length: 50 }),
  /** Detailed JSON-serialized information about the change. */
  details: text("details"),
  /** Timestamp of the action. */
  createdAt: timestamp("created_at", {
    mode: "date",
    withTimezone: true,
  })
    .notNull()
    .defaultNow(),
});

/**
 * Requests from users to extend the due date of a borrowed book.
 */
export const renewalRequests = pgTable("renewal_requests", {
  /** Unique identifier for the renewal request. */
  id: uuid("id").notNull().primaryKey().defaultRandom(),
  /** ID of the original borrow record. */
  borrowRecordId: uuid("borrow_record_id")
    .notNull()
    .references(() => borrowRecords.id),
  /** ID of the user requesting the renewal. */
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  /** Status of the renewal request. */
  status: requestStatusEnum("status").notNull().default("PENDING"),
  /** Reason provided by the student for needing more time. */
  requestReason: text("request_reason"),
  /** Feedback from the admin if the renewal was denied. */
  rejectionReason: text("rejection_reason"),
  /** Creation timestamp. */
  createdAt: timestamp("created_at", {
    mode: "date",
    withTimezone: true,
  })
    .notNull()
    .defaultNow(),
  /** Last update timestamp. */
  updatedAt: timestamp("updated_at", {
    mode: "date",
    withTimezone: true,
  })
    .notNull()
    .defaultNow(),
});

/**
 * In-app notifications sent to users regarding their account or loans.
 */
export const notifications = pgTable("notifications", {
  /** Unique identifier for the notification. */
  id: uuid("id").notNull().primaryKey().defaultRandom(),
  /** Recipient of the notification. */
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  /** Brief title of the notification. */
  title: varchar("title", { length: 255 }).notNull(),
  /** Detailed notification message. */
  message: text("message").notNull(),
  /** Categorization for UI styling (INFO, SUCCESS, etc.). */
  type: notificationTypeEnum("type").notNull().default("INFO"),
  /** Flag indicating if the user has seen the notification. */
  isRead: boolean("is_read").notNull().default(false),
  /** Creation timestamp. */
  createdAt: timestamp("created_at", {
    mode: "date",
    withTimezone: true,
  })
    .notNull()
    .defaultNow(),
});

/**
 * Metadata-only learning resources imported from rights-reviewed open catalogs.
 * Files remain at their authoritative source unless a separate, explicit
 * hosting workflow proves redistribution rights and storage eligibility.
 */
export const learningResources = pgTable(
  "learning_resources",
  {
    id: uuid("id").notNull().primaryKey().defaultRandom(),
    sourceName: varchar("source_name", { length: 64 }).notNull(),
    sourceRecordKey: varchar("source_record_key", { length: 512 }).notNull(),
    title: varchar("title", { length: 500 }).notNull(),
    author: varchar("author", { length: 500 }),
    description: text("description"),
    coverUrl: text("cover_url"),
    coverAlt: varchar("cover_alt", { length: 300 }),
    category: varchar("category", { length: 128 }).notNull(),
    language: varchar("language", { length: 16 }).notNull(),
    licenseExpression: varchar("license_expression", { length: 64 }),
    licenseUrl: text("license_url"),
    sourceUrl: text("source_url").notNull(),
    downloadUrl: text("download_url"),
    readUrl: text("read_url"),
    verificationStatus: varchar("verification_status", { length: 16 })
      .notNull()
      .default("QUARANTINED"),
    verificationReason: varchar("verification_reason", {
      length: 500,
    }).notNull(),
    verificationEvidenceUrl: text("verification_evidence_url"),
    contentHash: varchar("content_hash", { length: 64 }).notNull(),
    sourceRevision: varchar("source_revision", { length: 128 }).notNull(),
    verifiedAt: timestamp("verified_at", {
      mode: "date",
      withTimezone: true,
    }),
    verifiedBy: uuid("verified_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    createdAt: timestamp("created_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (resource) => [
    unique("learning_resources_source_record_unique").on(
      resource.sourceName,
      resource.sourceRecordKey,
    ),
    index("learning_resources_public_category_idx").on(
      resource.verificationStatus,
      resource.category,
      resource.title,
      resource.id,
    ),
    index("learning_resources_review_queue_idx").on(
      resource.verificationStatus,
      resource.updatedAt,
      resource.id,
    ),
    index("learning_resources_search_idx").using(
      "gin",
      sql`to_tsvector('simple', coalesce(${resource.title}, '') || ' ' || coalesce(${resource.author}, '') || ' ' || coalesce(${resource.category}, '') || ' ' || coalesce(${resource.description}, ''))`,
    ),
    check(
      "learning_resources_source_name_valid",
      sql`char_length(btrim(${resource.sourceName})) between 2 and 64`,
    ),
    check(
      "learning_resources_source_record_key_valid",
      sql`char_length(btrim(${resource.sourceRecordKey})) between 1 and 512`,
    ),
    check(
      "learning_resources_status_valid",
      sql`${resource.verificationStatus} in ('QUARANTINED', 'VERIFIED', 'REJECTED')`,
    ),
    check(
      "learning_resources_content_hash_valid",
      sql`${resource.contentHash} ~ '^[0-9a-f]{64}$'`,
    ),
    check(
      "learning_resources_source_url_https",
      sql`${resource.sourceUrl} ~ '^https://'`,
    ),
    check(
      "learning_resources_optional_urls_https",
      sql`(${resource.licenseUrl} is null or ${resource.licenseUrl} ~ '^https://') and (${resource.downloadUrl} is null or ${resource.downloadUrl} ~ '^https://') and (${resource.readUrl} is null or ${resource.readUrl} ~ '^https://') and (${resource.verificationEvidenceUrl} is null or ${resource.verificationEvidenceUrl} ~ '^https://')`,
    ),
    check(
      "learning_resources_cover_metadata_valid",
      sql`(${resource.coverUrl} is null and ${resource.coverAlt} is null) or (${resource.coverUrl} ~ '^https://' and char_length(btrim(${resource.coverAlt})) between 3 and 300)`,
    ),
    check(
      "learning_resources_description_valid",
      sql`${resource.description} is null or char_length(btrim(${resource.description})) between 1 and 4000`,
    ),
    check(
      "learning_resources_verified_license_valid",
      sql`${resource.verificationStatus} <> 'VERIFIED' or ${resource.licenseExpression} in ('CC-BY', 'CC-BY-SA', 'CC0', 'PUBLIC-DOMAIN')`,
    ),
    check(
      "learning_resources_verified_timestamp_valid",
      sql`(${resource.verificationStatus} = 'VERIFIED' and ${resource.verifiedAt} is not null and ${resource.verificationEvidenceUrl} is not null) or (${resource.verificationStatus} <> 'VERIFIED')`,
    ),
    check(
      "learning_resources_timestamps_valid",
      sql`${resource.updatedAt} >= ${resource.createdAt}`,
    ),
  ],
);

/** Append-only evidence for human decisions on quarantined resources. */
export const learningResourceReviews = pgTable(
  "learning_resource_reviews",
  {
    id: uuid("id").notNull().primaryKey().defaultRandom(),
    resourceId: uuid("resource_id")
      .notNull()
      .references(() => learningResources.id, { onDelete: "restrict" }),
    reviewerId: uuid("reviewer_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    decision: varchar("decision", { length: 16 }).notNull(),
    reason: varchar("reason", { length: 1000 }).notNull(),
    reviewedAt: timestamp("reviewed_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (review) => [
    index("learning_resource_reviews_resource_idx").on(
      review.resourceId,
      review.reviewedAt,
    ),
    check(
      "learning_resource_reviews_decision_valid",
      sql`${review.decision} in ('APPROVED', 'REJECTED')`,
    ),
    check(
      "learning_resource_reviews_reason_valid",
      sql`char_length(btrim(${review.reason})) between 10 and 1000`,
    ),
  ],
);

/** Bounded import execution history used for resumability and operations. */
export const learningResourceImportRuns = pgTable(
  "learning_resource_import_runs",
  {
    id: uuid("id").notNull().primaryKey().defaultRandom(),
    batchKey: varchar("batch_key", { length: 64 }).notNull().unique(),
    sourceName: varchar("source_name", { length: 64 }).notNull(),
    sourceRevision: varchar("source_revision", { length: 128 }).notNull(),
    batchOffset: integer("batch_offset").notNull(),
    batchLimit: integer("batch_limit").notNull(),
    status: varchar("status", { length: 16 }).notNull(),
    seenCount: integer("seen_count").notNull().default(0),
    insertedCount: integer("inserted_count").notNull().default(0),
    updatedCount: integer("updated_count").notNull().default(0),
    unchangedCount: integer("unchanged_count").notNull().default(0),
    quarantinedCount: integer("quarantined_count").notNull().default(0),
    verifiedCount: integer("verified_count").notNull().default(0),
    errorCode: varchar("error_code", { length: 64 }),
    startedAt: timestamp("started_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    finishedAt: timestamp("finished_at", {
      mode: "date",
      withTimezone: true,
    }),
  },
  (run) => [
    index("learning_resource_import_runs_source_idx").on(
      run.sourceName,
      run.startedAt,
    ),
    check(
      "learning_resource_import_runs_batch_valid",
      sql`${run.batchOffset} >= 0 and ${run.batchLimit} between 1 and 250`,
    ),
    check(
      "learning_resource_import_runs_status_valid",
      sql`${run.status} in ('RUNNING', 'COMPLETED', 'FAILED')`,
    ),
    check(
      "learning_resource_import_runs_counts_valid",
      sql`${run.seenCount} >= 0 and ${run.insertedCount} >= 0 and ${run.updatedCount} >= 0 and ${run.unchangedCount} >= 0 and ${run.quarantinedCount} >= 0 and ${run.verifiedCount} >= 0`,
    ),
  ],
);

export const courseReadingLists = pgTable(
  "course_reading_lists",
  {
    id: uuid("id").notNull().primaryKey().defaultRandom(),
    courseCode: varchar("course_code", { length: 32 }).notNull(),
    courseName: varchar("course_name", { length: 160 }).notNull(),
    term: varchar("term", { length: 80 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    description: varchar("description", { length: 1500 }).notNull().default(""),
    status: varchar("status", { length: 16 }).notNull().default("DRAFT"),
    createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    publishedAt: timestamp("published_at", { mode: "date", withTimezone: true }),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
  },
  (list) => [
    index("course_reading_lists_public_idx").on(list.status, list.courseCode, list.term, list.title),
    check("course_reading_lists_status_valid", sql`${list.status} in ('DRAFT', 'PUBLISHED', 'ARCHIVED')`),
    check("course_reading_lists_metadata_valid", sql`char_length(btrim(${list.courseCode})) between 2 and 32 and char_length(btrim(${list.courseName})) between 2 and 160 and char_length(btrim(${list.term})) between 2 and 80 and char_length(btrim(${list.title})) between 2 and 255`),
    check("course_reading_lists_publish_valid", sql`(${list.status} = 'PUBLISHED' and ${list.publishedAt} is not null) or (${list.status} <> 'PUBLISHED')`),
    check("course_reading_lists_timestamps_valid", sql`${list.updatedAt} >= ${list.createdAt}`),
  ],
);

export const courseReadingListItems = pgTable(
  "course_reading_list_items",
  {
    id: uuid("id").notNull().primaryKey().defaultRandom(),
    listId: uuid("list_id").notNull().references(() => courseReadingLists.id, { onDelete: "cascade" }),
    bookId: uuid("book_id").references(() => books.id, { onDelete: "restrict" }),
    resourceId: uuid("resource_id").references(() => learningResources.id, { onDelete: "restrict" }),
    designation: varchar("designation", { length: 16 }).notNull(),
    displayOrder: integer("display_order").notNull(),
    note: varchar("note", { length: 500 }).notNull().default(""),
  },
  (item) => [
    unique("course_reading_list_items_order_unique").on(item.listId, item.displayOrder),
    index("course_reading_list_items_list_idx").on(item.listId, item.displayOrder),
    check("course_reading_list_items_target_valid", sql`(${item.bookId} is null) <> (${item.resourceId} is null)`),
    check("course_reading_list_items_designation_valid", sql`${item.designation} in ('REQUIRED', 'RECOMMENDED')`),
    check("course_reading_list_items_order_valid", sql`${item.displayOrder} between 0 and 250`),
  ],
);

export const missingTitleRequests = pgTable(
  "missing_title_requests",
  {
    id: uuid("id").notNull().primaryKey().defaultRandom(),
    requesterId: uuid("requester_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }).notNull(),
    normalizedTitle: varchar("normalized_title", { length: 255 }).notNull(),
    author: varchar("author", { length: 255 }),
    isbn: varchar("isbn", { length: 20 }),
    courseCode: varchar("course_code", { length: 32 }),
    reason: varchar("reason", { length: 1000 }).notNull().default(""),
    status: varchar("status", { length: 16 }).notNull().default("PENDING"),
    staffNote: varchar("staff_note", { length: 1000 }),
    alternativeBookId: uuid("alternative_book_id").references(() => books.id, { onDelete: "restrict" }),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "restrict" }),
    reviewedAt: timestamp("reviewed_at", { mode: "date", withTimezone: true }),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
  },
  (request) => [
    index("missing_title_requests_member_idx").on(request.requesterId, request.createdAt),
    index("missing_title_requests_queue_idx").on(request.status, request.createdAt),
    uniqueIndex("missing_title_requests_open_title_unique").on(request.requesterId, request.normalizedTitle).where(sql`${request.status} in ('PENDING', 'ALTERNATIVE')`),
    check("missing_title_requests_status_valid", sql`${request.status} in ('PENDING', 'ALTERNATIVE', 'ACQUIRED', 'DECLINED')`),
    check("missing_title_requests_title_valid", sql`char_length(btrim(${request.title})) between 2 and 255 and char_length(btrim(${request.normalizedTitle})) between 2 and 255`),
    check("missing_title_requests_review_valid", sql`(${request.status} = 'PENDING' and ${request.reviewedBy} is null and ${request.reviewedAt} is null) or (${request.status} <> 'PENDING' and ${request.reviewedBy} is not null and ${request.reviewedAt} is not null)`),
    check("missing_title_requests_alternative_valid", sql`(${request.status} = 'ALTERNATIVE' and ${request.alternativeBookId} is not null) or (${request.status} <> 'ALTERNATIVE')`),
  ],
);

export const savedTitles = pgTable(
  "saved_titles",
  {
    id: uuid("id").notNull().primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    bookId: uuid("book_id").references(() => books.id, { onDelete: "cascade" }),
    resourceId: uuid("resource_id").references(() => learningResources.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
  },
  (saved) => [
    index("saved_titles_member_idx").on(saved.userId, saved.createdAt),
    uniqueIndex("saved_titles_book_unique").on(saved.userId, saved.bookId).where(sql`${saved.bookId} is not null`),
    uniqueIndex("saved_titles_resource_unique").on(saved.userId, saved.resourceId).where(sql`${saved.resourceId} is not null`),
    check("saved_titles_target_valid", sql`(${saved.bookId} is null) <> (${saved.resourceId} is null)`),
  ],
);

export const resourceLinkReports = pgTable(
  "resource_link_reports",
  {
    id: uuid("id").notNull().primaryKey().defaultRandom(),
    resourceId: uuid("resource_id").notNull().references(() => learningResources.id, { onDelete: "restrict" }),
    reporterId: uuid("reporter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    reason: varchar("reason", { length: 24 }).notNull(),
    details: varchar("details", { length: 500 }).notNull().default(""),
    status: varchar("status", { length: 16 }).notNull().default("OPEN"),
    resolution: varchar("resolution", { length: 500 }),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "restrict" }),
    reviewedAt: timestamp("reviewed_at", { mode: "date", withTimezone: true }),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
  },
  (report) => [
    index("resource_link_reports_queue_idx").on(report.status, report.createdAt),
    index("resource_link_reports_resource_idx").on(report.resourceId, report.status),
    uniqueIndex("resource_link_reports_open_unique").on(report.resourceId, report.reporterId).where(sql`${report.status} = 'OPEN'`),
    check("resource_link_reports_reason_valid", sql`${report.reason} in ('BROKEN', 'WRONG_ITEM', 'OTHER')`),
    check("resource_link_reports_status_valid", sql`${report.status} in ('OPEN', 'RESOLVED', 'DISMISSED')`),
    check("resource_link_reports_review_valid", sql`(${report.status} = 'OPEN' and ${report.reviewedBy} is null and ${report.reviewedAt} is null) or (${report.status} <> 'OPEN' and ${report.reviewedBy} is not null and ${report.reviewedAt} is not null)`),
  ],
);
