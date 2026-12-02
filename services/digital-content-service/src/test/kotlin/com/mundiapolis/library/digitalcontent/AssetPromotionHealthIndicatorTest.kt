package com.mundiapolis.library.digitalcontent

import com.mundiapolis.library.digitalcontent.adapter.`in`.promotion.AssetPromotionHealthSnapshot
import com.mundiapolis.library.digitalcontent.adapter.`in`.promotion.AssetPromotionWorker
import com.mundiapolis.library.digitalcontent.config.ApplicationConfiguration
import com.mundiapolis.library.digitalcontent.config.PromotionProperties
import com.mundiapolis.library.digitalcontent.service.PromotionBlockedJobs
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.mockito.Mockito
import org.springframework.beans.factory.support.StaticListableBeanFactory
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.ZoneOffset

class AssetPromotionHealthIndicatorTest {
    @Test
    fun `blocked jobs fail readiness even after a successful worker cycle`() {
        val worker = Mockito.mock(AssetPromotionWorker::class.java)
        Mockito.`when`(worker.healthSnapshot(NOW)).thenReturn(
            AssetPromotionHealthSnapshot(
                ready = true,
                starting = false,
                consecutiveFailures = 0,
                lastSuccessfulCycle = NOW,
            ),
        )
        val factory = StaticListableBeanFactory()
        factory.addBean("promotionWorker", worker)
        var blocked = 0
        val indicator = ApplicationConfiguration().assetPromotionHealthIndicator(
            worker = factory.getBeanProvider(AssetPromotionWorker::class.java),
            blockedJobs = PromotionBlockedJobs { blocked },
            properties = PromotionProperties(
                enabled = true,
                pollInterval = Duration.ofSeconds(1),
                leaseDuration = Duration.ofMinutes(2),
                maximumAttempts = 5,
                initialBackoff = Duration.ofSeconds(5),
                maximumBackoff = Duration.ofMinutes(1),
                maximumPollSilence = Duration.ofSeconds(10),
                startupGracePeriod = Duration.ofSeconds(30),
                maximumConsecutiveFailures = 3,
            ),
            clock = Clock.fixed(NOW, ZoneOffset.UTC),
        )

        assertEquals("UP", requireNotNull(indicator.health()).status.code)
        blocked = 1
        val blockedHealth = requireNotNull(indicator.health())
        assertEquals("DOWN", blockedHealth.status.code)
        assertEquals(1, blockedHealth.details["blocked"])
    }

    private companion object {
        val NOW: Instant = Instant.parse("2026-10-10T12:00:00Z")
    }
}
