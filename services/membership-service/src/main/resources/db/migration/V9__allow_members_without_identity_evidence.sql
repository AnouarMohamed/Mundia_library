ALTER TABLE membership_legacy_import
    DROP CONSTRAINT membership_legacy_import_counts_valid;

ALTER TABLE membership_legacy_import
    ADD CONSTRAINT membership_legacy_import_counts_valid CHECK (
        member_count BETWEEN 1 AND 100 AND
        quarantined_evidence_count BETWEEN 0 AND member_count
    );
