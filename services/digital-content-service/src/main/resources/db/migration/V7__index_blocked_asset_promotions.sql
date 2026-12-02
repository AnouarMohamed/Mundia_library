CREATE INDEX digital_content_promotion_blocked_idx
    ON digital_content_promotion_job (ingestion_id)
    WHERE state = 'BLOCKED';
