package com.mundiapolis.library.discovery.config

import jakarta.validation.Valid
import jakarta.validation.constraints.AssertTrue
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.validation.annotation.Validated
import java.net.URI

@Validated
@ConfigurationProperties("discovery")
data class DiscoveryProperties(
    @field:NotNull @field:Valid val openSearch: OpenSearchProperties,
    @field:NotNull @field:Valid val query: QueryProperties,
)

@Validated
data class OpenSearchProperties(
    @field:NotNull val endpoint: URI,
    @field:NotNull val authMode: OpenSearchAuthMode,
    @field:NotBlank val awsRegion: String,
    @field:NotBlank val readAlias: String,
    val basicUsername: String,
    val basicPassword: String,
    val applicationEnvironment: String,
) {
    @get:AssertTrue(
        message = "OpenSearch endpoint must be a safe HTTPS URL (HTTP is local-only)",
    )
    val endpointIsSafe: Boolean
        get() = endpoint.host != null &&
            endpoint.rawUserInfo == null &&
            endpoint.rawQuery == null &&
            endpoint.rawFragment == null &&
            endpoint.path in setOf("", "/") &&
            (
                endpoint.scheme == "https" ||
                    (endpoint.scheme == "http" && isLocalEnvironment && authMode == OpenSearchAuthMode.BASIC)
                )

    @get:AssertTrue(
        message = "Basic OpenSearch credentials are allowed only for local/test environments",
    )
    val authenticationIsSafe: Boolean
        get() = if (authMode == OpenSearchAuthMode.AWS_IAM) {
            basicUsername.isEmpty() && basicPassword.isEmpty() && AWS_REGION.matches(awsRegion)
        } else {
            isLocalEnvironment &&
                basicUsername.isNotBlank() &&
                basicPassword.isNotBlank() &&
                basicUsername.length <= 128 &&
                basicPassword.length <= 512 &&
                basicUsername.none(Char::isISOControl) &&
                basicPassword.none(Char::isISOControl)
        }

    @get:AssertTrue(message = "The OpenSearch read alias is invalid")
    val readAliasIsSafe: Boolean
        get() = READ_ALIAS.matches(readAlias)

    private val isLocalEnvironment: Boolean
        get() = applicationEnvironment in setOf("development", "test")

    companion object {
        private val AWS_REGION = Regex("^[a-z]{2}(?:-gov)?-[a-z]+-[0-9]$")
        private val READ_ALIAS = Regex("^mundia-discovery-read$")
    }
}

enum class OpenSearchAuthMode {
    AWS_IAM,
    BASIC,
}

@Validated
data class QueryProperties(
    @field:Min(1) @field:Max(200) val maximumQueryCodePoints: Int,
    @field:Min(1) @field:Max(50) val maximumPageSize: Int,
    @field:Min(1) @field:Max(20) val maximumFacetBuckets: Int,
    @field:Min(1) @field:Max(5000) val timeoutMillis: Int,
    @field:Min(1) @field:Max(1000) val maximumConcurrentQueries: Int,
)
