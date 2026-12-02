package com.mundiapolis.library.discovery.config

import org.opensearch.client.opensearch.OpenSearchClient
import org.springframework.boot.health.contributor.Health
import org.springframework.boot.health.contributor.HealthIndicator
import org.springframework.stereotype.Component

@Component("discoverySearchIndex")
class SearchIndexHealthIndicator(
    private val client: OpenSearchClient,
    private val properties: DiscoveryProperties,
) : HealthIndicator {
    override fun health(): Health = try {
        val aliasAvailable = client.indices()
            .existsAlias { request -> request.name(properties.openSearch.readAlias) }
            .value()
        if (aliasAvailable) {
            Health.up().withDetail("readAlias", "available").build()
        } else {
            Health.down().withDetail("readAlias", "missing").build()
        }
    } catch (_: Exception) {
        Health.down().withDetail("readAlias", "unavailable").build()
    }
}
