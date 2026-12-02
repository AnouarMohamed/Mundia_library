/**
 * One-time operator recovery for the library owner after loss of access to the
 * existing super-admin account. Run only from the authenticated Vercel owner's
 * protected terminal. The normal admin UI and capability CLI deliberately
 * refuse self-promotion and self-grants; this exception is fully audited.
 *
 * This script is intentionally bound to one target and refuses repeat runs.
 */

import { spawnSync } from "node:child_process";
import pg from "pg";

const targetEmail = "m.anouar@mundiapolis.ma";
const expectedOperator = "anouarmohamed";
const capabilities = [
  "identity_evidence.read",
  "users.manage_status",
  "roles.manage_admin",
  "exports.read",
  "fines.manage_policy",
  "fines.recalculate",
  "automation.execute",
  "bulk.execute",
  "capabilities.manage",
];
const reason =
  "Owner-requested protected operator recovery after loss of access to the existing super-admin account";
const execute = process.argv.slice(2).join(" ") === "--execute";

if (process.argv.length > 2 && !execute) {
  throw new Error("The only supported option is --execute");
}

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
const databaseHost = new URL(process.env.DATABASE_URL).hostname;
const localHost = ["localhost", "127.0.0.1", "::1"].includes(databaseHost);
const localTest =
  process.env.APP_ENV === "development" &&
  process.env.ALLOW_TEST_FIXTURES === "true" &&
  localHost;
const production = process.env.APP_ENV === "production" && !localHost;
if (!localTest && !production) {
  throw new Error("Only an explicit local test or protected production run is allowed");
}

if (production) {
  if (process.env.OPERATOR_RECOVERY_ACK !== "I_AM_THE_LIBRARY_OWNER") {
    throw new Error("OPERATOR_RECOVERY_ACK is required for production recovery");
  }
  const identity = spawnSync("npx", ["--yes", "vercel", "whoami"], {
    encoding: "utf8",
    timeout: 30000,
  });
  if (identity.status !== 0 || identity.stdout.trim() !== expectedOperator) {
    throw new Error("The authenticated Vercel owner is not the expected operator");
  }
}

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 10000,
});

try {
  await client.connect();
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  await client.query("SELECT pg_advisory_xact_lock(71202501)");
  await client.query("SELECT pg_advisory_xact_lock(71202502)");

  const targetResult = await client.query(
    "SELECT id, role, status FROM public.users WHERE lower(email) = $1 FOR UPDATE",
    [targetEmail],
  );
  if (targetResult.rowCount !== 1) throw new Error("Owner account is missing or ambiguous");
  const target = targetResult.rows[0];
  if (target.status !== "APPROVED" || target.role !== "ADMIN") {
    throw new Error("Owner must be an approved ADMIN before recovery");
  }

  const superAdmins = await client.query(
    "SELECT id FROM public.users WHERE role = 'SUPER_ADMIN' AND status = 'APPROVED' FOR UPDATE",
  );
  if (superAdmins.rowCount !== 1 || superAdmins.rows[0].id === target.id) {
    throw new Error("Expected exactly one other approved super-admin account");
  }

  const assignments = await client.query(
    "SELECT count(*)::int AS count FROM public.admin_capability_assignments WHERE user_id = $1 AND revoked_at IS NULL",
    [target.id],
  );
  if (assignments.rows[0].count !== 0) {
    throw new Error("Owner already has an open capability assignment; review it manually");
  }

  if (!execute) {
    console.log("Recovery preflight passed. No changes made. Use --execute to apply.");
    await client.query("ROLLBACK");
  } else {
    const changed = await client.query(
      "UPDATE public.users SET role = 'SUPER_ADMIN' WHERE id = $1 AND role = 'ADMIN' AND status = 'APPROVED' RETURNING id",
      [target.id],
    );
    if (changed.rowCount !== 1) throw new Error("Owner role changed during recovery");

    // audit_logs.user_id is required by the legacy schema. The details state
    // explicitly that this ID is the subject; the Vercel operator performed
    // the recovery, outside a signed-in application session.
    await client.query(
      "INSERT INTO public.audit_logs (user_id, action, target_id, target_type, details) VALUES ($1, $2, $3, $4, $5)",
      [
        target.id,
        "PROTECTED_OPERATOR_SUPER_ADMIN_RECOVERY",
        target.id,
        "USER",
        JSON.stringify({
          auditUserIdMeaning: "recovery subject, not application actor",
          operator: expectedOperator,
          operatorAuthority: "authenticated Vercel project owner with protected database access",
          previousRole: "ADMIN",
          newRole: "SUPER_ADMIN",
          capabilityCount: capabilities.length,
          existingSuperAdminPreserved: true,
          selfGrantException: true,
          reason,
        }),
      ],
    );

    const grantReason = `Protected operator recovery (${expectedOperator}): ${reason}`;
    for (const capability of capabilities) {
      await client.query(
        "INSERT INTO public.admin_capability_assignments (user_id, capability, granted_by, grant_reason) VALUES ($1, $2, $3, $4)",
        [target.id, capability, target.id, grantReason],
      );
    }
    await client.query("COMMIT");
    console.log("Owner recovery committed with nine audited capability grants.");
  }
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  await client.end();
}
