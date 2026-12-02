package com.mundiapolis.library.discovery

import com.mundiapolis.library.discovery.web.DiscoverySearchController
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import tools.jackson.databind.ObjectMapper

class OpenApiContractTest {
    private val contract = ObjectMapper().readTree(
        requireNotNull(javaClass.getResourceAsStream("/static/openapi/discovery-v1.json")),
    )

    @Test
    fun `published contract scope and route match the controller`() {
        val controller = DiscoverySearchController::class.java
        val basePath = requireNotNull(controller.getAnnotation(RequestMapping::class.java)).value.single()
        val method = controller.declaredMethods.single { it.isAnnotationPresent(GetMapping::class.java) }
        val subPath = requireNotNull(method.getAnnotation(GetMapping::class.java)).value.single()
        val route = "$basePath$subPath"
        val operation = contract.path("paths").path(route).path("get")

        assertThat(contract.path("openapi").stringValue()).isEqualTo("3.1.0")
        assertThat(operation.path("operationId").stringValue()).isEqualTo("searchPublicLibraryContent")
        assertThat(operation.path("x-required-scopes").get(0).stringValue())
            .isEqualTo("discovery.search")
        assertThat(method.getAnnotation(PreAuthorize::class.java).value)
            .isEqualTo("hasAuthority('SCOPE_discovery.search')")
    }

    @Test
    fun `public search response excludes private and operator data`() {
        val result = contract.path("components").path("schemas").path("SearchResult")
        val properties = result.path("properties")
        val names = properties.propertyNames().asSequence().toSet()

        assertThat(result.path("additionalProperties").booleanValue()).isFalse()
        assertThat(names).doesNotContain(
            "memberId",
            "email",
            "loanHistory",
            "identityEvidence",
            "objectKey",
            "signedUrl",
            "rawOpenSearchHit",
        )
        assertThat(properties.path("highlights").path("items").path("type").stringValue())
            .isEqualTo("string")
    }
}
