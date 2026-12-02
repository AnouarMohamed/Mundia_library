# syntax=docker/dockerfile:1.7

FROM --platform=$BUILDPLATFORM eclipse-temurin:25-jdk-noble@sha256:847485bed395e7159821278f62e75615f5ecb3b963d81f39c0cb768af7d96215 AS builder
WORKDIR /workspace

COPY gradlew gradlew.bat settings.gradle.kts settings-gradle.lockfile build.gradle.kts gradle.properties ./
COPY gradle ./gradle
COPY circulation-service/build.gradle.kts circulation-service/gradle.lockfile ./circulation-service/
COPY catalog-service/build.gradle.kts catalog-service/gradle.lockfile ./catalog-service/
COPY digital-content-service/build.gradle.kts digital-content-service/gradle.lockfile ./digital-content-service/
COPY discovery-service/build.gradle.kts discovery-service/gradle.lockfile ./discovery-service/
COPY eligibility-bootstrap-operator/build.gradle.kts eligibility-bootstrap-operator/gradle.lockfile ./eligibility-bootstrap-operator/
COPY membership-service/build.gradle.kts membership-service/gradle.lockfile ./membership-service/
COPY notification-service/build.gradle.kts notification-service/gradle.lockfile ./notification-service/
COPY web-bff/build.gradle.kts web-bff/gradle.lockfile ./web-bff/

RUN --mount=type=cache,target=/root/.gradle \
    ./gradlew --quiet :circulation-service:dependencies --no-daemon

COPY circulation-service/src ./circulation-service/src
COPY membership-service/src/main/proto/mundia/membership/v1/membership_events.proto \
    ./membership-service/src/main/proto/mundia/membership/v1/membership_events.proto
COPY notification-service/src/main/proto/mundia/notification/v1/notification_intents.proto \
    ./notification-service/src/main/proto/mundia/notification/v1/notification_intents.proto

RUN --mount=type=cache,target=/root/.gradle \
    ./gradlew :circulation-service:bootJar --no-daemon

FROM eclipse-temurin:25-jre-alpine@sha256:69c2a26e9894016e274c880fa542956d005b3755f84db765145185e87405bd89 AS runtime
WORKDIR /app

RUN apk upgrade --no-cache \
    && addgroup -S -g 10001 app \
    && adduser -S -D -H -u 10001 -G app app \
    && rm -f /bin/ash /bin/sh /sbin/apk /bin/busybox

COPY --from=builder --chown=10001:10001 \
    /workspace/circulation-service/build/libs/circulation-service.jar \
    /app/circulation-service.jar

USER 10001:10001
EXPOSE 8080

ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75.0 -XX:+ExitOnOutOfMemoryError"

ENTRYPOINT ["java", "-jar", "/app/circulation-service.jar"]
