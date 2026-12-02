package com.mundiapolis.library.discovery.application

import com.mundiapolis.library.discovery.config.QueryProperties
import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.api.Assertions.assertThatThrownBy
import org.junit.jupiter.api.Test

class SearchQueryParserTest {
    private val parser = SearchQueryParser(
        QueryProperties(
            maximumQueryCodePoints = 200,
            maximumPageSize = 50,
            maximumFacetBuckets = 10,
            timeoutMillis = 750,
            maximumConcurrentQueries = 32,
        ),
    )

    @Test
    fun `normalizes unicode and applies typed bounded filters`() {
        val parsed = parser.parse(
            mapOf(
                "query" to listOf("  e\u0301conomie  "),
                "type" to listOf("LEARNING_RESOURCE"),
                "language" to listOf("fr-MA"),
                "license" to listOf("CC-BY-SA"),
                "available" to listOf("false"),
                "sort" to listOf("TITLE"),
                "limit" to listOf("25"),
            ),
        )

        assertThat(parsed.query).isEqualTo("économie")
        assertThat(parsed.type).isEqualTo(SearchResultType.LEARNING_RESOURCE)
        assertThat(parsed.language).isEqualTo("fr-ma")
        assertThat(parsed.license).isEqualTo("CC-BY-SA")
        assertThat(parsed.available).isFalse()
        assertThat(parsed.sort).isEqualTo(SearchSort.TITLE)
        assertThat(parsed.limit).isEqualTo(25)
        assertThat(parsed.cursor).isNull()
    }

    @Test
    fun `rejects unknown parameters and repeated values`() {
        assertInvalid(mapOf("query" to listOf("network"), "script" to listOf("*")))
        assertInvalid(mapOf("query" to listOf("first", "second")))
    }

    @Test
    fun `rejects controls and oversized unicode queries`() {
        assertInvalid(mapOf("query" to listOf("safe\nunsafe")))
        assertInvalid(mapOf("query" to listOf("é".repeat(201))))
    }

    @Test
    fun `rejects untyped values, unsafe cursors, and out of range page sizes`() {
        assertInvalid(mapOf("sort" to listOf("_script")))
        assertInvalid(mapOf("available" to listOf("yes")))
        assertInvalid(mapOf("cursor" to listOf("bad cursor!!")))
        assertInvalid(mapOf("limit" to listOf("51")))
    }

    private fun assertInvalid(parameters: Map<String, List<String>>) {
        assertThatThrownBy { parser.parse(parameters) }
            .isInstanceOf(InvalidSearchRequestException::class.java)
    }
}
