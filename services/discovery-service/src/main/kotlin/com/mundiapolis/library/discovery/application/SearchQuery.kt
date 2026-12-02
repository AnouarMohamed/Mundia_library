package com.mundiapolis.library.discovery.application

import com.mundiapolis.library.discovery.config.QueryProperties
import org.springframework.stereotype.Component
import java.text.Normalizer

data class SearchQuery(
    val query: String,
    val type: SearchResultType?,
    val category: String?,
    val language: String?,
    val license: String?,
    val available: Boolean?,
    val downloadable: Boolean?,
    val sort: SearchSort,
    val limit: Int,
    val cursor: String?,
)

enum class SearchResultType {
    EDITION,
    LEARNING_RESOURCE,
}

enum class SearchSort {
    RELEVANCE,
    TITLE,
    NEWEST,
}

class InvalidSearchRequestException : RuntimeException("Search request is invalid")

@Component
class SearchQueryParser(private val properties: QueryProperties) {
    fun parse(parameters: Map<String, List<String>>): SearchQuery {
        if (parameters.keys.any { it !in ALLOWED_PARAMETERS }) {
            throw InvalidSearchRequestException()
        }
        if (parameters.values.any { it.size != 1 }) {
            throw InvalidSearchRequestException()
        }

        val query = normalize(parameters.singleOrNull("query") ?: "")
        if (query.codePointCount(0, query.length) > properties.maximumQueryCodePoints) {
            throw InvalidSearchRequestException()
        }

        val type = parameters.singleOrNull("type")?.let {
            parseEnum<SearchResultType>(it)
        }
        val sort = parameters.singleOrNull("sort")?.let {
            parseEnum<SearchSort>(it)
        } ?: SearchSort.RELEVANCE
        val limit = parameters.singleOrNull("limit")?.toIntOrNull()
            ?: properties.maximumPageSize.takeIf { "limit" !in parameters }
            ?: throw InvalidSearchRequestException()
        if (limit !in 1..properties.maximumPageSize) throw InvalidSearchRequestException()

        val category = parameters.singleOrNull("category")?.let(::boundedCategory)
        val language = parameters.singleOrNull("language")?.let(::boundedLanguage)
        val license = parameters.singleOrNull("license")?.let(::boundedLicense)
        val available = parameters.singleOrNull("available")?.let(::parseBoolean)
        val downloadable = parameters.singleOrNull("downloadable")?.let(::parseBoolean)
        val cursor = parameters.singleOrNull("cursor")?.let(::boundedCursor)

        return SearchQuery(
            query = query,
            type = type,
            category = category,
            language = language,
            license = license,
            available = available,
            downloadable = downloadable,
            sort = sort,
            limit = limit,
            cursor = cursor,
        )
    }

    private fun normalize(value: String): String {
        if (value.codePointCount(0, value.length) > MAX_RAW_QUERY_CODE_POINTS) {
            throw InvalidSearchRequestException()
        }
        val normalized = Normalizer.normalize(value, Normalizer.Form.NFC).trim()
        if (normalized.codePoints().anyMatch { Character.isISOControl(it) || it in 0xD800..0xDFFF }) {
            throw InvalidSearchRequestException()
        }
        return normalized
    }

    private fun boundedCategory(value: String): String {
        val normalized = normalize(value)
        if (normalized.isEmpty() || normalized.length > MAX_CATEGORY_LENGTH) {
            throw InvalidSearchRequestException()
        }
        return normalized
    }

    private fun boundedLanguage(value: String): String {
        if (!LANGUAGE.matches(value)) throw InvalidSearchRequestException()
        return value.lowercase()
    }

    private fun boundedLicense(value: String): String {
        if (value !in ALLOWED_LICENSES) throw InvalidSearchRequestException()
        return value
    }

    private fun boundedCursor(value: String): String {
        if (value.length !in 16..200 || !CURSOR.matches(value)) {
            throw InvalidSearchRequestException()
        }
        return value
    }

    private fun parseBoolean(value: String): Boolean = when (value) {
        "true" -> true
        "false" -> false
        else -> throw InvalidSearchRequestException()
    }

    private inline fun <reified T : Enum<T>> parseEnum(value: String): T =
        enumValues<T>().firstOrNull { it.name == value } ?: throw InvalidSearchRequestException()

    private fun Map<String, List<String>>.singleOrNull(name: String): String? =
        this[name]?.singleOrNull()

    private companion object {
        const val MAX_RAW_QUERY_CODE_POINTS = 400
        const val MAX_CATEGORY_LENGTH = 64
        val ALLOWED_PARAMETERS = setOf(
            "query", "type", "category", "language", "license", "available",
            "downloadable", "sort", "limit", "cursor",
        )
        val LANGUAGE = Regex("^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$")
        val CURSOR = Regex("^[A-Za-z0-9_-]+$")
        val ALLOWED_LICENSES = setOf("CC-BY", "CC-BY-SA", "CC0", "PUBLIC-DOMAIN")
    }
}
