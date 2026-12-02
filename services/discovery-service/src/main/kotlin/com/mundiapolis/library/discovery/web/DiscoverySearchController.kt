package com.mundiapolis.library.discovery.web

import com.mundiapolis.library.discovery.application.InvalidSearchRequestException
import com.mundiapolis.library.discovery.application.SearchQueryParser
import org.springframework.http.HttpStatus
import org.springframework.http.HttpHeaders
import org.springframework.http.ProblemDetail
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.util.MultiValueMap
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.bind.annotation.RestControllerAdvice
import java.net.URI

@RestController
@RequestMapping("/api/v1/discovery")
class DiscoverySearchController(private val queryParser: SearchQueryParser) {
    @GetMapping("/search")
    @PreAuthorize("hasAuthority('SCOPE_discovery.search')")
    fun search(
        @RequestParam parameters: MultiValueMap<String, String>,
    ): ResponseEntity<ProblemDetail> {
        queryParser.parse(parameters.mapValues { (_, values) -> values.toList() })
        val problem = ProblemDetail.forStatusAndDetail(
            HttpStatus.SERVICE_UNAVAILABLE,
            "Search is not ready yet.",
        )
        problem.title = "Search unavailable"
        problem.type = URI("urn:mundia:discovery:search-not-ready")
        problem.setProperty("code", "discovery.search_not_ready")
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
            .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
            .body(problem)
    }
}

@RestControllerAdvice
class DiscoveryExceptionHandler {
    @ExceptionHandler(InvalidSearchRequestException::class)
    fun invalidSearchRequest(): ResponseEntity<ProblemDetail> {
        val problem = ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            "The search parameters are invalid.",
        )
        problem.title = "Invalid search request"
        problem.type = URI("urn:mundia:discovery:invalid-search-request")
        problem.setProperty("code", "discovery.invalid_search_request")
        return ResponseEntity.badRequest()
            .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
            .body(problem)
    }
}
