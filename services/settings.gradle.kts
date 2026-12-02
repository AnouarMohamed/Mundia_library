pluginManagement {
    repositories {
        gradlePluginPortal()
        mavenCentral()
    }
}

plugins {
    id("org.gradle.toolchains.foojay-resolver-convention") version "1.0.0"
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        mavenCentral()
    }
}

rootProject.name = "mundia-library-services"

include("circulation-service")
include("membership-service")
include("catalog-service")
include("notification-service")
include("digital-content-service")
include("web-bff")
include("eligibility-bootstrap-operator")
include("discovery-service")
