package com.mundiapolis.library.discovery.config

import org.apache.hc.client5.http.auth.AuthScope
import org.apache.hc.client5.http.auth.UsernamePasswordCredentials
import org.apache.hc.client5.http.impl.auth.BasicCredentialsProvider
import org.apache.hc.core5.http.HttpHost
import org.opensearch.client.opensearch.OpenSearchClient
import org.opensearch.client.transport.OpenSearchTransport
import org.opensearch.client.transport.aws.AwsSdk2Transport
import org.opensearch.client.transport.aws.AwsSdk2TransportOptions
import org.opensearch.client.transport.httpclient5.ApacheHttpClient5TransportBuilder
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import software.amazon.awssdk.http.SdkHttpClient
import software.amazon.awssdk.http.crt.AwsCrtHttpClient
import software.amazon.awssdk.regions.Region

class DiscoveryOpenSearchResources(
    val client: OpenSearchClient,
    private val transport: OpenSearchTransport,
    private val awsHttpClient: SdkHttpClient?,
) : AutoCloseable {
    override fun close() {
        transport.close()
        awsHttpClient?.close()
    }
}

@Configuration(proxyBeanMethods = false)
class OpenSearchConfiguration {
    @Bean(destroyMethod = "close")
    fun discoveryOpenSearchResources(
        properties: DiscoveryProperties,
    ): DiscoveryOpenSearchResources {
        val options = properties.openSearch
        val host = HttpHost(
            options.endpoint.scheme,
            options.endpoint.host,
            options.endpoint.port,
        )
        return when (options.authMode) {
            OpenSearchAuthMode.AWS_IAM -> awsResources(options)
            OpenSearchAuthMode.BASIC -> basicResources(options, host)
        }
    }

    @Bean
    fun openSearchClient(resources: DiscoveryOpenSearchResources): OpenSearchClient = resources.client

    private fun awsResources(
        options: OpenSearchProperties,
    ): DiscoveryOpenSearchResources {
        val httpClient = AwsCrtHttpClient.builder().build()
        val transport = AwsSdk2Transport(
            httpClient,
            options.endpoint.host,
            "es",
            Region.of(options.awsRegion),
            AwsSdk2TransportOptions.builder().build(),
        )
        return DiscoveryOpenSearchResources(OpenSearchClient(transport), transport, httpClient)
    }

    private fun basicResources(
        options: OpenSearchProperties,
        host: HttpHost,
    ): DiscoveryOpenSearchResources {
        val credentials = BasicCredentialsProvider().apply {
            setCredentials(
                AuthScope(host),
                UsernamePasswordCredentials(options.basicUsername, options.basicPassword.toCharArray()),
            )
        }
        val builder = ApacheHttpClient5TransportBuilder.builder(host)
        builder.setHttpClientConfigCallback { clientBuilder ->
            clientBuilder.setDefaultCredentialsProvider(credentials)
        }
        val transport = builder.build()
        return DiscoveryOpenSearchResources(OpenSearchClient(transport), transport, null)
    }
}
