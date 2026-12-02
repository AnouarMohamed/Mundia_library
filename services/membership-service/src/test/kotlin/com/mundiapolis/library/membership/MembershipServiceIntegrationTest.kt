package com.mundiapolis.library.membership

import com.mundiapolis.library.membership.adapter.outbound.persistence.jooq.generated.Tables.MEMBERSHIP_AUDIT_ENTRY
import com.mundiapolis.library.membership.adapter.outbound.persistence.jooq.generated.Tables.MEMBERSHIP_COMMAND_IDEMPOTENCY
import com.mundiapolis.library.membership.adapter.outbound.persistence.jooq.generated.Tables.MEMBERSHIP_IDENTITY_EVIDENCE
import com.mundiapolis.library.membership.adapter.outbound.persistence.jooq.generated.Tables.MEMBERSHIP_MEMBER
import com.mundiapolis.library.membership.adapter.outbound.persistence.jooq.generated.Tables.MEMBERSHIP_OUTBOX_EVENT
import com.mundiapolis.library.membership.dto.MembershipBrokerAcknowledgement
import com.mundiapolis.library.membership.service.MembershipOutboxStore
import org.jooq.DSLContext
import org.jooq.impl.DSL
import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.api.Assertions.assertThatThrownBy
import org.hamcrest.Matchers.matchesPattern
import org.jooq.exception.DataAccessException
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.http.MediaType
import org.springframework.test.context.DynamicPropertyRegistry
import org.springframework.test.context.DynamicPropertySource
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.header
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import org.testcontainers.junit.jupiter.Container
import org.testcontainers.junit.jupiter.Testcontainers
import org.testcontainers.postgresql.PostgreSQLContainer
import java.time.OffsetDateTime
import java.time.Instant
import java.time.ZoneOffset
import java.nio.charset.StandardCharsets
import java.security.MessageDigest
import java.util.HexFormat
import java.util.UUID

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class MembershipServiceIntegrationTest {
    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var dsl: DSLContext

    @Autowired
    private lateinit var outboxStore: MembershipOutboxStore

    @BeforeEach
    fun seedMembership() {
        dsl.execute("ALTER TABLE membership_eligibility_snapshot_item DISABLE TRIGGER USER")
        dsl.execute("ALTER TABLE membership_eligibility_snapshot DISABLE TRIGGER USER")
        try {
            dsl.deleteFrom(DSL.table(DSL.name("membership_eligibility_snapshot_item"))).execute()
            dsl.deleteFrom(DSL.table(DSL.name("membership_eligibility_snapshot"))).execute()
        } finally {
            dsl.execute("ALTER TABLE membership_eligibility_snapshot_item ENABLE TRIGGER USER")
            dsl.execute("ALTER TABLE membership_eligibility_snapshot ENABLE TRIGGER USER")
        }
        dsl.execute("ALTER TABLE membership_identity_evidence_transfer DISABLE TRIGGER USER")
        dsl.deleteFrom(DSL.table(DSL.name("membership_identity_evidence_transfer"))).execute()
        dsl.execute("ALTER TABLE membership_identity_evidence_transfer ENABLE TRIGGER USER")
        dsl.deleteFrom(DSL.table(DSL.name("membership_legacy_import"))).execute()
        dsl.deleteFrom(DSL.table(DSL.name("membership_legacy_evidence_quarantine"))).execute()
        dsl.deleteFrom(MEMBERSHIP_OUTBOX_EVENT).execute()
        dsl.deleteFrom(MEMBERSHIP_AUDIT_ENTRY).execute()
        dsl.deleteFrom(MEMBERSHIP_COMMAND_IDEMPOTENCY).execute()
        dsl.deleteFrom(MEMBERSHIP_IDENTITY_EVIDENCE).execute()
        dsl.deleteFrom(MEMBERSHIP_MEMBER).execute()
        insertMember(APPROVED_MEMBER_ID, "APPROVED", activeLoans = 1, maximumLoans = 5)
        insertMember(LIMITED_MEMBER_ID, "APPROVED", activeLoans = 2, maximumLoans = 2)
        insertMember(PENDING_MEMBER_ID, "PENDING", activeLoans = 0, maximumLoans = 5)
        insertMember(
            ADMIN_MEMBER_ID,
            "APPROVED",
            activeLoans = 0,
            maximumLoans = 5,
            role = "ADMIN",
        )

        dsl.insertInto(MEMBERSHIP_IDENTITY_EVIDENCE)
            .set(MEMBERSHIP_IDENTITY_EVIDENCE.EVIDENCE_ID, EVIDENCE_ID)
            .set(MEMBERSHIP_IDENTITY_EVIDENCE.MEMBER_ID, APPROVED_MEMBER_ID)
            .set(MEMBERSHIP_IDENTITY_EVIDENCE.OBJECT_KEY, "private/members/$APPROVED_MEMBER_ID/id-card")
            .set(MEMBERSHIP_IDENTITY_EVIDENCE.MIME_TYPE, "application/pdf")
            .set(MEMBERSHIP_IDENTITY_EVIDENCE.FILE_SIZE, 4096)
            .set(MEMBERSHIP_IDENTITY_EVIDENCE.CHECKSUM_SHA256, "a".repeat(64))
            .set(MEMBERSHIP_IDENTITY_EVIDENCE.UPLOADED_AT, NOW)
            .execute()
    }

    @Test
    fun `self-service profile read requires a matching membership claim`() {
        mockMvc.perform(
            get("/api/v1/members/me/profile")
                .with(memberJwt(APPROVED_MEMBER_ID, PROFILE_SELF_SCOPE)),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.memberId").value(APPROVED_MEMBER_ID.toString()))

        mockMvc.perform(
            get("/api/v1/members/$APPROVED_MEMBER_ID/profile")
                .with(memberJwt(APPROVED_MEMBER_ID, PROFILE_SELF_SCOPE)),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.memberId").value(APPROVED_MEMBER_ID.toString()))
            .andExpect(jsonPath("$.email").value("member-${APPROVED_MEMBER_ID.toString().take(8)}@example.test"))
            .andExpect(jsonPath("$.status").value("APPROVED"))

        mockMvc.perform(
            get("/api/v1/members/$APPROVED_MEMBER_ID/profile")
                .with(memberJwt(LIMITED_MEMBER_ID, PROFILE_SELF_SCOPE)),
        ).andExpect(status().isForbidden)

        mockMvc.perform(
            get("/api/v1/members/me/profile")
                .with(jwt().authorities(SimpleGrantedAuthority(PROFILE_SELF_SCOPE))),
        ).andExpect(status().isForbidden)

        mockMvc.perform(
            get("/api/v1/members/me/profile")
                .with(
                    jwt().jwt { it.claim("membership_id", "10000000-0000-0000-0000-00000000000A") }
                        .authorities(SimpleGrantedAuthority(PROFILE_SELF_SCOPE)),
                ),
        ).andExpect(status().isForbidden)
    }

    @Test
    fun `delegated profile read can access another member but unknown members return not found`() {
        mockMvc.perform(
            get("/api/v1/members/$APPROVED_MEMBER_ID/profile")
                .with(jwt().authorities(SimpleGrantedAuthority(PROFILE_ANY_SCOPE))),
        ).andExpect(status().isOk)

        mockMvc.perform(
            get("/api/v1/members/${UUID.randomUUID()}/profile")
                .with(jwt().authorities(SimpleGrantedAuthority(PROFILE_ANY_SCOPE))),
        ).andExpect(status().isNotFound)
    }

    @Test
    fun `profile contract supports the super admin role`() {
        insertMember(
            SUPER_ADMIN_MEMBER_ID,
            "APPROVED",
            activeLoans = 0,
            maximumLoans = 5,
            role = "SUPER_ADMIN",
        )

        mockMvc.perform(
            get("/api/v1/members/$SUPER_ADMIN_MEMBER_ID/profile")
                .with(jwt().authorities(SimpleGrantedAuthority(PROFILE_ANY_SCOPE))),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.role").value("SUPER_ADMIN"))
    }

    @Test
    fun `eligibility is derived fail closed from authoritative membership state`() {
        mockMvc.perform(
            get("/api/v1/members/$APPROVED_MEMBER_ID/eligibility")
                .with(memberJwt(APPROVED_MEMBER_ID, ELIGIBILITY_SELF_SCOPE)),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.eligible").value(true))
            .andExpect(jsonPath("$.reason").doesNotExist())

        mockMvc.perform(
            get("/api/v1/members/$LIMITED_MEMBER_ID/eligibility")
                .with(jwt().authorities(SimpleGrantedAuthority(ELIGIBILITY_ANY_SCOPE))),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.eligible").value(false))
            .andExpect(jsonPath("$.reason").value("Active loan limit reached"))

        mockMvc.perform(
            get("/api/v1/members/$PENDING_MEMBER_ID/eligibility")
                .with(jwt().authorities(SimpleGrantedAuthority(ELIGIBILITY_ANY_SCOPE))),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.eligible").value(false))
            .andExpect(jsonPath("$.reason").value("Account is not approved"))
    }

    @Test
    fun `identity evidence read never exposes the private object key or a durable URL`() {
        mockMvc.perform(
            get("/api/v1/members/$APPROVED_MEMBER_ID/identity-evidence")
                .with(jwt().authorities(SimpleGrantedAuthority(EVIDENCE_SCOPE))),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.evidenceId").value(EVIDENCE_ID.toString()))
            .andExpect(jsonPath("$.checksumSha256").value("a".repeat(64)))
            .andExpect(jsonPath("$.objectKey").doesNotExist())
            .andExpect(jsonPath("$.signedReadUrl").doesNotExist())
    }

    @Test
    fun `protected reads reject missing authentication and missing scopes`() {
        mockMvc.perform(get("/api/v1/members/$APPROVED_MEMBER_ID/profile"))
            .andExpect(status().isUnauthorized)

        mockMvc.perform(
            get("/api/v1/members/$APPROVED_MEMBER_ID/profile").with(jwt()),
        ).andExpect(status().isForbidden)
    }

    @Test
    fun `administrative member queue is scoped bounded and keyset paginated`() {
        val secondPending = UUID.fromString("70000000-0000-0000-0000-000000000007")
        insertMember(secondPending, "PENDING", activeLoans = 0, maximumLoans = 5)

        val firstPage = mockMvc.perform(
            get("/api/v1/members")
                .param("status", "PENDING")
                .param("limit", "1")
                .with(jwt().authorities(SimpleGrantedAuthority(MEMBERS_READ_SCOPE))),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.items.length()").value(1))
            .andExpect(jsonPath("$.items[0].memberId").value(PENDING_MEMBER_ID.toString()))
            .andExpect(jsonPath("$.items[0].aggregateVersion").value(0))
            .andExpect(jsonPath("$.nextCursor").isString)
            .andReturn()
        val cursor = tools.jackson.databind.ObjectMapper()
            .readTree(firstPage.response.contentAsByteArray)["nextCursor"].stringValue()

        mockMvc.perform(
            get("/api/v1/members")
                .param("status", "PENDING")
                .param("limit", "1")
                .param("cursor", cursor)
                .with(jwt().authorities(SimpleGrantedAuthority(MEMBERS_READ_SCOPE))),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.items.length()").value(1))
            .andExpect(jsonPath("$.items[0].memberId").value(secondPending.toString()))
            .andExpect(jsonPath("$.nextCursor").doesNotExist())

        mockMvc.perform(get("/api/v1/members").with(jwt()))
            .andExpect(status().isForbidden)
        mockMvc.perform(
            get("/api/v1/members")
                .param("cursor", "not-a-valid-cursor")
                .with(jwt().authorities(SimpleGrantedAuthority(MEMBERS_READ_SCOPE))),
        ).andExpect(status().isBadRequest)
    }

    @Test
    fun `status command is versioned idempotent and atomically emits privacy-safe evidence`() {
        val request = post("/api/v1/members/$PENDING_MEMBER_ID/status")
            .header("If-Match", "\"0\"")
            .header("Idempotency-Key", "approve-member-00000001")
            .contentType(MediaType.APPLICATION_JSON)
            .content("""{"status":"APPROVED","reason":"Identity evidence was verified"}""")
            .with(operatorJwt())

        mockMvc.perform(request)
            .andExpect(status().isOk)
            .andExpect(header().string("ETag", "\"1\""))
            .andExpect(header().string("Idempotency-Replayed", "false"))
            .andExpect(jsonPath("$.status").value("APPROVED"))
            .andExpect(jsonPath("$.aggregateVersion").value(1))

        mockMvc.perform(
            post("/api/v1/members/$PENDING_MEMBER_ID/status")
                .header("If-Match", "\"0\"")
                .header("Idempotency-Key", "approve-member-00000001")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""{"status":"APPROVED","reason":"Identity evidence was verified"}""")
                .with(operatorJwt()),
        )
            .andExpect(status().isOk)
            .andExpect(header().string("Idempotency-Replayed", "true"))
            .andExpect(jsonPath("$.aggregateVersion").value(1))

        mockMvc.perform(
            post("/api/v1/members/$PENDING_MEMBER_ID/status")
                .header("If-Match", "\"1\"")
                .header("Idempotency-Key", "approve-member-00000001")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""{"status":"REJECTED","reason":"The evidence could not be verified"}""")
                .with(operatorJwt()),
        ).andExpect(status().isConflict)

        val member = dsl.selectFrom(MEMBERSHIP_MEMBER)
            .where(MEMBERSHIP_MEMBER.MEMBER_ID.eq(PENDING_MEMBER_ID))
            .fetchOne()!!
        assertThat(member.accountStatus).isEqualTo("APPROVED")
        assertThat(member.aggregateVersion).isEqualTo(1L)
        assertThat(dsl.fetchCount(MEMBERSHIP_AUDIT_ENTRY)).isEqualTo(1)
        assertThat(dsl.fetchCount(MEMBERSHIP_OUTBOX_EVENT)).isEqualTo(1)
        val payload = dsl.select(MEMBERSHIP_OUTBOX_EVENT.PAYLOAD)
            .from(MEMBERSHIP_OUTBOX_EVENT)
            .fetchOne(MEMBERSHIP_OUTBOX_EVENT.PAYLOAD)!!
            .data()
        assertThat(payload).contains("\"status\": \"ELIGIBLE\"")
        assertThat(payload).doesNotContain("@example.test", "Integration Member")

        val claimAt = Instant.now().plusSeconds(1)
        val firstClaim = outboxStore.claimBatch(
            "membership-worker-a",
            claimAt,
            claimAt.plusSeconds(10),
            10,
        ).single()
        assertThat(firstClaim.aggregateId).isEqualTo(PENDING_MEMBER_ID)
        assertThat(firstClaim.deliveryAttempt).isEqualTo(1)
        assertThat(
            outboxStore.claimBatch(
                "membership-worker-b",
                claimAt.plusSeconds(5),
                claimAt.plusSeconds(15),
                10,
            ),
        ).isEmpty()

        val recoveredClaim = outboxStore.claimBatch(
            "membership-worker-b",
            claimAt.plusSeconds(10),
            claimAt.plusSeconds(20),
            10,
        ).single()
        assertThat(recoveredClaim.deliveryAttempt).isEqualTo(2)
        assertThat(
            outboxStore.markPublished(
                "membership-worker-a",
                firstClaim,
                MembershipBrokerAcknowledgement("mundia.membership.events.v1", 0, 1),
                claimAt.plusSeconds(11),
            ),
        ).isFalse()
        assertThat(
            outboxStore.markPublished(
                "membership-worker-b",
                recoveredClaim,
                MembershipBrokerAcknowledgement("mundia.membership.events.v1", 0, 2),
                claimAt.plusSeconds(11),
            ),
        ).isTrue()
    }

    @Test
    fun `status command rejects stale versions reused keys and missing scope`() {
        mockMvc.perform(
            post("/api/v1/members/$PENDING_MEMBER_ID/status")
                .header("If-Match", "\"1\"")
                .header("Idempotency-Key", "stale-version-00000001")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""{"status":"APPROVED","reason":"Identity evidence was verified"}""")
                .with(operatorJwt()),
        ).andExpect(status().isConflict)

        mockMvc.perform(
            post("/api/v1/members/$PENDING_MEMBER_ID/status")
                .header("If-Match", "\"0\"")
                .header("Idempotency-Key", "missing-scope-00000001")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""{"status":"APPROVED","reason":"Identity evidence was verified"}""")
                .with(jwt()),
        ).andExpect(status().isForbidden)
    }

    @Test
    fun `status command rejects oversized bodies before deserialization`() {
        mockMvc.perform(
            post("/api/v1/members/$PENDING_MEMBER_ID/status")
                .header("If-Match", "\"0\"")
                .header("Idempotency-Key", "oversized-body-00000001")
                .contentType(MediaType.APPLICATION_JSON)
                .content("x".repeat(4 * 1024 + 1))
                .with(operatorJwt()),
        )
            .andExpect(status().isContentTooLarge)
            .andExpect(jsonPath("$.code").value("payload_too_large"))
    }

    @Test
    fun `status command protects the final approved administrator and the acting operator`() {
        mockMvc.perform(
            post("/api/v1/members/$ADMIN_MEMBER_ID/status")
                .header("If-Match", "\"0\"")
                .header("Idempotency-Key", "final-admin-00000001")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""{"status":"REJECTED","reason":"Administrative access was revoked"}""")
                .with(operatorJwt()),
        ).andExpect(status().isConflict)

        mockMvc.perform(
            post("/api/v1/members/$APPROVED_MEMBER_ID/status")
                .header("If-Match", "\"0\"")
                .header("Idempotency-Key", "self-status-00000001")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""{"status":"REJECTED","reason":"Attempted self status change"}""")
                .with(operatorJwt()),
        ).andExpect(status().isForbidden)
    }

    @Test
    fun `legacy import is exact replayable scoped and quarantines unverified evidence`() {
        val importId = UUID.fromString("80000000-0000-5000-8000-000000000008")
        val memberId = UUID.fromString("90000000-0000-4000-8000-000000000009")
        val sourceRevision = "b".repeat(64)
        val evidenceDigest = "c".repeat(64)
        val createdAt = Instant.parse("2025-09-01T10:15:30Z")
        val updatedAt = Instant.parse("2026-09-01T10:15:30Z")
        val contentSha256 = legacyContentSha256(
            memberId,
            "imported@example.test",
            "Imported Member",
            998877,
            "APPROVED",
            "USER",
            5,
            2,
            true,
            createdAt,
            updatedAt,
            evidenceDigest,
        )
        val body = """
            {
              "sourceRevision":"$sourceRevision",
              "items":[{
                "memberId":"$memberId",
                "email":"imported@example.test",
                "fullName":"Imported Member",
                "universityId":998877,
                "status":"APPROVED",
                "role":"USER",
                "maxActiveLoans":5,
                "currentActiveLoans":2,
                "hasUnpaidOverdueFines":true,
                "createdAt":"$createdAt",
                "updatedAt":"$updatedAt",
                "evidenceReferenceSha256":"$evidenceDigest",
                "contentSha256":"$contentSha256"
              }]
            }
        """.trimIndent()
        val request = put("/api/v1/members/legacy-imports/$importId")
            .contentType(MediaType.APPLICATION_JSON)
            .content(body)
            .with(importJwt("membership-importer"))

        mockMvc.perform(request)
            .andExpect(status().isOk)
            .andExpect(header().string("Idempotency-Replayed", "false"))
            .andExpect(jsonPath("$.memberCount").value(1))
            .andExpect(jsonPath("$.quarantinedEvidenceCount").value(1))
            .andExpect(jsonPath("$.replayed").value(false))

        mockMvc.perform(
            put("/api/v1/members/legacy-imports/$importId")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .with(importJwt("membership-importer")),
        )
            .andExpect(status().isOk)
            .andExpect(header().string("Idempotency-Replayed", "true"))
            .andExpect(jsonPath("$.replayed").value(true))

        mockMvc.perform(
            get("/api/v1/members/legacy-imports/$importId")
                .with(importJwt("membership-importer")),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.sourceRevision").value(sourceRevision))
            .andExpect(jsonPath("$.replayed").value(true))

        mockMvc.perform(
            put("/api/v1/members/legacy-imports/$importId")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .with(importJwt("different-importer")),
        ).andExpect(status().isConflict)
        mockMvc.perform(
            put("/api/v1/members/legacy-imports/${UUID.randomUUID()}")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .with(jwt()),
        ).andExpect(status().isForbidden)

        val imported = dsl.selectFrom(MEMBERSHIP_MEMBER)
            .where(MEMBERSHIP_MEMBER.MEMBER_ID.eq(memberId))
            .fetchOne()!!
        assertThat(imported.email).isEqualTo("imported@example.test")
        assertThat(imported.aggregateVersion).isZero()
        val quarantine = DSL.table(DSL.name("membership_legacy_evidence_quarantine"))
        assertThat(dsl.fetchCount(quarantine)).isEqualTo(1)
        assertThat(
            dsl.select(DSL.field(DSL.name("reference_sha256"), String::class.java))
                .from(quarantine)
                .fetchOne(0, String::class.java)
                ?.trim(),
        ).isEqualTo(evidenceDigest)
        assertThat(dsl.fetchCount(MEMBERSHIP_AUDIT_ENTRY)).isZero()
        assertThat(dsl.fetchCount(MEMBERSHIP_OUTBOX_EVENT)).isZero()
    }

    @Test
    fun `legacy import accepts a verified student without a card`() {
        val importId = UUID.fromString("80000000-0000-5000-8000-000000000010")
        val memberId = UUID.fromString("90000000-0000-4000-8000-000000000010")
        val sourceRevision = "d".repeat(64)
        val createdAt = Instant.parse("2025-09-01T10:15:30Z")
        val updatedAt = Instant.parse("2026-09-01T10:15:30Z")
        val contentSha256 = legacyContentSha256(
            memberId,
            "verified-student@mundiapolis.ma",
            "Verified Student",
            998878,
            "PENDING",
            "USER",
            5,
            0,
            false,
            createdAt,
            updatedAt,
            null,
        )
        val body = """
            {
              "sourceRevision":"$sourceRevision",
              "items":[{
                "memberId":"$memberId",
                "email":"verified-student@mundiapolis.ma",
                "fullName":"Verified Student",
                "universityId":998878,
                "status":"PENDING",
                "role":"USER",
                "maxActiveLoans":5,
                "currentActiveLoans":0,
                "hasUnpaidOverdueFines":false,
                "createdAt":"$createdAt",
                "updatedAt":"$updatedAt",
                "evidenceReferenceSha256":null,
                "contentSha256":"$contentSha256"
              }]
            }
        """.trimIndent()

        mockMvc.perform(
            put("/api/v1/members/legacy-imports/$importId")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .with(importJwt("membership-importer")),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.memberCount").value(1))
            .andExpect(jsonPath("$.quarantinedEvidenceCount").value(0))
            .andExpect(jsonPath("$.replayed").value(false))

        mockMvc.perform(
            get("/api/v1/members/legacy-imports/$importId")
                .with(importJwt("membership-importer")),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.quarantinedEvidenceCount").value(0))

        val quarantine = DSL.table(DSL.name("membership_legacy_evidence_quarantine"))
        assertThat(dsl.fetchCount(quarantine)).isZero()
    }

    @Test
    fun `verified evidence transfer is actor bound replay safe and privacy preserving`() {
        val transferId = UUID.fromString("81000000-0000-5000-8000-000000000008")
        val evidenceId = UUID.fromString("82000000-0000-4000-8000-000000000008")
        val sourceDigest = "d".repeat(64)
        val scanDigest = "e".repeat(64)
        val contentDigest = "f".repeat(64)
        val verifiedAt = Instant.now().minusSeconds(60).truncatedTo(java.time.temporal.ChronoUnit.MICROS)
        val retentionExpiresAt = verifiedAt.plusSeconds(86_400L * 365L)
        val objectKey = "identity-evidence/$PENDING_MEMBER_ID/$evidenceId"
        val quarantine = DSL.table(DSL.name("membership_legacy_evidence_quarantine"))
        dsl.insertInto(quarantine)
            .columns(
                DSL.field(DSL.name("member_id")),
                DSL.field(DSL.name("reference_sha256")),
                DSL.field(DSL.name("reason")),
                DSL.field(DSL.name("quarantined_at")),
            )
            .values(PENDING_MEMBER_ID, sourceDigest, "UNVERIFIED_LEGACY_REFERENCE", NOW)
            .execute()
        val body = """
            {
              "memberId":"$PENDING_MEMBER_ID",
              "evidenceId":"$evidenceId",
              "objectKey":"$objectKey",
              "mimeType":"application/pdf",
              "fileSize":8192,
              "checksumSha256":"$contentDigest",
              "sourceReferenceSha256":"$sourceDigest",
              "scanAttestationSha256":"$scanDigest",
              "verifiedAt":"$verifiedAt",
              "retentionExpiresAt":"$retentionExpiresAt"
            }
        """.trimIndent()

        mockMvc.perform(
            put("/api/v1/members/identity-evidence-transfers/$transferId")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .with(evidenceTransferJwt("evidence-transfer-operator")),
        )
            .andExpect(status().isOk)
            .andExpect(header().string("Idempotency-Replayed", "false"))
            .andExpect(jsonPath("$.evidenceId").value(evidenceId.toString()))
            .andExpect(jsonPath("$.memberId").doesNotExist())
            .andExpect(jsonPath("$.replayed").value(false))
            .andExpect(jsonPath("$.objectKey").doesNotExist())
            .andExpect(jsonPath("$.scanAttestationSha256").doesNotExist())

        mockMvc.perform(
            put("/api/v1/members/identity-evidence-transfers/$transferId")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .with(evidenceTransferJwt("evidence-transfer-operator")),
        )
            .andExpect(status().isOk)
            .andExpect(header().string("Idempotency-Replayed", "true"))
            .andExpect(jsonPath("$.replayed").value(true))

        mockMvc.perform(
            get("/api/v1/members/identity-evidence-transfers/$transferId")
                .with(evidenceTransferJwt("evidence-transfer-operator")),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.manifestSha256").isString)
            .andExpect(jsonPath("$.objectKey").doesNotExist())

        mockMvc.perform(
            put("/api/v1/members/identity-evidence-transfers/$transferId")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .with(evidenceTransferJwt("different-operator")),
        ).andExpect(status().isConflict)

        mockMvc.perform(
            get("/api/v1/members/$PENDING_MEMBER_ID/identity-evidence")
                .with(jwt().authorities(SimpleGrantedAuthority(EVIDENCE_SCOPE))),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.verificationStatus").value("VERIFIED"))
            .andExpect(jsonPath("$.retentionExpiresAt").value(retentionExpiresAt.toString()))
            .andExpect(jsonPath("$.objectKey").doesNotExist())
            .andExpect(jsonPath("$.scanAttestationSha256").doesNotExist())

        val stored = dsl.selectFrom(MEMBERSHIP_IDENTITY_EVIDENCE)
            .where(MEMBERSHIP_IDENTITY_EVIDENCE.EVIDENCE_ID.eq(evidenceId))
            .fetchOne()!!
        assertThat(stored.objectKey).isEqualTo(objectKey)
        assertThat(stored.verificationStatus).isEqualTo("VERIFIED")
        assertThat(stored.scanAttestationSha256?.trim()).isEqualTo(scanDigest)
        assertThat(
            dsl.deleteFrom(MEMBERSHIP_IDENTITY_EVIDENCE)
                .where(MEMBERSHIP_IDENTITY_EVIDENCE.EVIDENCE_ID.eq(evidenceId))
                .execute(),
        ).isEqualTo(1)
        assertThat(
            dsl.fetchCount(DSL.table(DSL.name("membership_identity_evidence_transfer"))),
        ).isEqualTo(1)
    }

    @Test
    fun `health probes remain public`() {
        mockMvc.perform(get("/actuator/health/liveness"))
            .andExpect(status().isOk)

        mockMvc.perform(get("/openapi/membership-v1.json"))
            .andExpect(status().isOk)
    }

    @Test
    fun `eligibility snapshot is actor bound immutable privacy minimal and keyset paginated`() {
        val snapshotId = UUID.fromString("80000000-0000-0000-0000-000000000008")
        val request = put("/api/v1/members/eligibility-snapshots/$snapshotId")
            .with(snapshotJwt("snapshot-operator"))

        mockMvc.perform(request)
            .andExpect(status().isOk)
            .andExpect(header().string("Idempotency-Replayed", "false"))
            .andExpect(jsonPath("$.snapshotId").value(snapshotId.toString()))
            .andExpect(jsonPath("$.memberCount").value(4))
            .andExpect(jsonPath("$.sourceRevision").value(matchesPattern("[a-f0-9]{64}")))
            .andExpect(jsonPath("$.manifestSha256").value(matchesPattern("[a-f0-9]{64}")))

        mockMvc.perform(request)
            .andExpect(status().isOk)
            .andExpect(header().string("Idempotency-Replayed", "true"))
            .andExpect(jsonPath("$.replayed").value(true))

        val firstPage = mockMvc.perform(
            get("/api/v1/members/eligibility-snapshots/$snapshotId/items")
                .param("limit", "2")
                .with(snapshotJwt("snapshot-operator")),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.items.length()").value(2))
            .andExpect(jsonPath("$.items[0].memberId").value(APPROVED_MEMBER_ID.toString()))
            .andExpect(jsonPath("$.items[0].status").value("ELIGIBLE"))
            .andExpect(jsonPath("$.items[0].reasonCode").doesNotExist())
            .andExpect(jsonPath("$.items[0].contentSha256").value(matchesPattern("[a-f0-9]{64}")))
            .andExpect(jsonPath("$.items[1].status").value("INELIGIBLE"))
            .andExpect(jsonPath("$.items[1].reasonCode").value("ACTIVE_LOAN_LIMIT_REACHED"))
            .andExpect(jsonPath("$.nextAfterMemberId").value(LIMITED_MEMBER_ID.toString()))
            .andExpect(jsonPath("$.items[0].email").doesNotExist())
            .andExpect(jsonPath("$.items[0].fullName").doesNotExist())
            .andReturn()
        val cursor = tools.jackson.databind.ObjectMapper()
            .readTree(firstPage.response.contentAsByteArray)["nextAfterMemberId"].stringValue()

        mockMvc.perform(
            get("/api/v1/members/eligibility-snapshots/$snapshotId/items")
                .param("limit", "2")
                .param("afterMemberId", cursor)
                .with(snapshotJwt("snapshot-operator")),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.items.length()").value(2))
            .andExpect(jsonPath("$.items[0].memberId").value(PENDING_MEMBER_ID.toString()))
            .andExpect(jsonPath("$.items[0].reasonCode").value("ACCOUNT_NOT_APPROVED"))
            .andExpect(jsonPath("$.nextAfterMemberId").doesNotExist())

        mockMvc.perform(
            get("/api/v1/members/eligibility-snapshots/$snapshotId")
                .with(snapshotJwt("different-operator")),
        ).andExpect(status().isNotFound)
        mockMvc.perform(
            put("/api/v1/members/eligibility-snapshots/$snapshotId")
                .with(snapshotJwt("different-operator")),
        ).andExpect(status().isConflict)
        mockMvc.perform(
            get("/api/v1/members/eligibility-snapshots/$snapshotId/items")
                .param("limit", "101")
                .with(snapshotJwt("snapshot-operator")),
        ).andExpect(status().isBadRequest)
        mockMvc.perform(
            get("/api/v1/members/eligibility-snapshots/$snapshotId/items").with(jwt()),
        ).andExpect(status().isForbidden)

        assertThatThrownBy {
            dsl.update(DSL.table(DSL.name("membership_eligibility_snapshot")))
                .set(DSL.field(DSL.name("member_count"), Int::class.java), 3)
                .where(DSL.field(DSL.name("snapshot_id"), UUID::class.java).eq(snapshotId))
                .execute()
        }.isInstanceOf(DataAccessException::class.java)
        assertThatThrownBy {
            dsl.deleteFrom(DSL.table(DSL.name("membership_eligibility_snapshot_item")))
                .where(DSL.field(DSL.name("snapshot_id"), UUID::class.java).eq(snapshotId))
                .execute()
        }.isInstanceOf(DataAccessException::class.java)
    }

    private fun insertMember(
        memberId: UUID,
        status: String,
        activeLoans: Int,
        maximumLoans: Int,
        role: String = "USER",
    ) {
        dsl.insertInto(MEMBERSHIP_MEMBER)
            .set(MEMBERSHIP_MEMBER.MEMBER_ID, memberId)
            .set(
                MEMBERSHIP_MEMBER.EMAIL,
                "member-${memberId.toString().take(8)}@example.test",
            )
            .set(MEMBERSHIP_MEMBER.FULL_NAME, "Integration Member")
            .set(MEMBERSHIP_MEMBER.UNIVERSITY_ID, memberId.hashCode().and(Int.MAX_VALUE) + 1)
            .set(MEMBERSHIP_MEMBER.ACCOUNT_STATUS, status)
            .set(MEMBERSHIP_MEMBER.MEMBERSHIP_ROLE, role)
            .set(MEMBERSHIP_MEMBER.MAX_ACTIVE_LOANS, maximumLoans)
            .set(MEMBERSHIP_MEMBER.CURRENT_ACTIVE_LOANS, activeLoans)
            .set(MEMBERSHIP_MEMBER.HAS_UNPAID_OVERDUE_FINES, false)
            .set(MEMBERSHIP_MEMBER.CREATED_AT, NOW)
            .set(MEMBERSHIP_MEMBER.UPDATED_AT, NOW)
            .execute()
    }

    private fun memberJwt(memberId: UUID, authority: String) = jwt()
        .jwt { it.claim("membership_id", memberId.toString()) }
        .authorities(SimpleGrantedAuthority(authority))

    private fun operatorJwt() = jwt()
        .jwt {
            it.issuer("https://issuer.example.test")
                .subject("membership-operator")
                .claim("membership_id", APPROVED_MEMBER_ID.toString())
        }
        .authorities(SimpleGrantedAuthority(STATUS_MANAGE_SCOPE))

    private fun importJwt(subject: String) = jwt()
        .jwt {
            it.issuer("https://issuer.example.test")
                .subject(subject)
                .claim("azp", "migration-operator")
        }
        .authorities(SimpleGrantedAuthority(IMPORT_SCOPE))

    private fun evidenceTransferJwt(subject: String) = jwt()
        .jwt {
            it.issuer("https://issuer.example.test")
                .subject(subject)
                .claim("azp", "evidence-transfer-operator")
        }
        .authorities(SimpleGrantedAuthority(EVIDENCE_TRANSFER_SCOPE))

    private fun snapshotJwt(subject: String) = jwt()
        .jwt {
            it.issuer("https://issuer.example.test")
                .subject(subject)
                .claim("azp", "eligibility-snapshot-operator")
        }
        .authorities(SimpleGrantedAuthority(ELIGIBILITY_SNAPSHOT_SCOPE))

    private fun legacyContentSha256(
        memberId: UUID,
        email: String,
        fullName: String,
        universityId: Int,
        status: String,
        role: String,
        maximumLoans: Int,
        activeLoans: Int,
        hasUnpaidFines: Boolean,
        createdAt: Instant,
        updatedAt: Instant,
        evidenceDigest: String?,
    ): String {
        val canonical = buildString {
            append("membership-legacy-item-v1")
            listOf(
                memberId.toString(), email, fullName, universityId.toString(), status, role,
                maximumLoans.toString(), activeLoans.toString(), hasUnpaidFines.toString(),
                createdAt.toEpochMilli().toString(), updatedAt.toEpochMilli().toString(), evidenceDigest ?: "",
            ).forEach { value -> append('\u001f').append(value.length).append(':').append(value) }
        }
        return HexFormat.of().formatHex(
            MessageDigest.getInstance("SHA-256").digest(canonical.toByteArray(StandardCharsets.UTF_8)),
        )
    }

    private companion object {
        val APPROVED_MEMBER_ID: UUID = UUID.fromString("10000000-0000-0000-0000-000000000001")
        val LIMITED_MEMBER_ID: UUID = UUID.fromString("20000000-0000-0000-0000-000000000002")
        val PENDING_MEMBER_ID: UUID = UUID.fromString("30000000-0000-0000-0000-000000000003")
        val EVIDENCE_ID: UUID = UUID.fromString("40000000-0000-0000-0000-000000000004")
        val ADMIN_MEMBER_ID: UUID = UUID.fromString("50000000-0000-0000-0000-000000000005")
        val SUPER_ADMIN_MEMBER_ID: UUID = UUID.fromString("60000000-0000-0000-0000-000000000006")
        val NOW: OffsetDateTime = OffsetDateTime.of(2026, 9, 22, 12, 0, 0, 0, ZoneOffset.UTC)

        const val PROFILE_SELF_SCOPE = "SCOPE_membership.profile.read"
        const val PROFILE_ANY_SCOPE = "SCOPE_membership.profile.read.any"
        const val ELIGIBILITY_SELF_SCOPE = "SCOPE_membership.eligibility.read"
        const val ELIGIBILITY_ANY_SCOPE = "SCOPE_membership.eligibility.read.any"
        const val EVIDENCE_SCOPE = "SCOPE_membership.identity-evidence.read"
        const val STATUS_MANAGE_SCOPE = "SCOPE_membership.status.manage"
        const val MEMBERS_READ_SCOPE = "SCOPE_membership.members.read"
        const val IMPORT_SCOPE = "SCOPE_membership.import"
        const val EVIDENCE_TRANSFER_SCOPE = "SCOPE_membership.identity-evidence.transfer"
        const val ELIGIBILITY_SNAPSHOT_SCOPE = "SCOPE_membership.eligibility.snapshot"

        @Container
        @JvmStatic
        val postgres = PostgreSQLContainer("postgres:18-alpine")
            .withDatabaseName("membership")
            .withUsername("membership")
            .withPassword("integration-test-only")

        @DynamicPropertySource
        @JvmStatic
        fun properties(registry: DynamicPropertyRegistry) {
            registry.add("spring.datasource.url", postgres::getJdbcUrl)
            registry.add("spring.datasource.username", postgres::getUsername)
            registry.add("spring.datasource.password", postgres::getPassword)
            registry.add("spring.flyway.enabled") { "true" }
            registry.add("app.security.jwt.issuer") { "https://issuer.example.test" }
            registry.add("app.security.jwt.jwk-set-uri") {
                "https://issuer.example.test/.well-known/jwks.json"
            }
            registry.add("app.security.jwt.audience") { "membership-api" }
        }
    }
}
