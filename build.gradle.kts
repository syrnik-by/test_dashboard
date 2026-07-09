import org.jetbrains.kotlin.gradle.tasks.KotlinCompile
import org.gradle.jvm.tasks.Jar

plugins {
    kotlin("jvm") version "1.6.10"
    application
    id("com.github.gmazzo.buildconfig") version "3.0.1"
}

repositories {
    // Локальный мавен можно подключить только временно на своей машине для разработки новых версий библиотек.
    //mavenLocal()
    // for internal release dependencies
    maven("https://nexus-internal.headoffice.psbank.local/repository/retail_mobile_release/")
    // for internal snapshots dependencies
    // retail_mobile_dev можно подключить только временно на своей машине для разработки новых версий библиотек.
    //maven("https://nexus-internal.headoffice.psbank.local/repository/retail_mobile_dev/")
    // External
    maven("https://nexus-external.psbnk.msk.ru/repository/maven-public/")
    // Внутренние библиотеки AT
    maven("https://nexus-internal.headoffice.psbank.local/repository/at-maven-release/")
}

buildscript {
    repositories {
        maven("https://nexus-external.psbnk.msk.ru/repository/maven-public/")
        maven("https://nexus-internal.headoffice.psbank.local/repository/retail_mobile_release/")
    }
}

dependencies {
    implementation("com.google.code.gson:gson:2.9.0")
    implementation("org.apache.httpcomponents:httpmime:4.5.5")
    implementation("ru.psbank:testit-module:0.2.7")
    implementation("com.github.ajalt.clikt:clikt:3.1.0")
    implementation("com.squareup.retrofit2:retrofit:2.9.0")
    implementation("com.squareup.retrofit2:converter-gson:2.9.0")
}

buildConfig {
    val test_it_api_key: String? by project

    packageName("ru.psbank.testit.dashboard")

    buildConfigField("String", "TEST_IT_API_KEY", test_it_api_key ?: "\"\"")
}

application {
    mainClass.value("ru.psbank.testit.dashboard.DashboardCreatorKt")
}

tasks{
    withType<KotlinCompile> {
        kotlinOptions.jvmTarget = "1.8"
    }
    withType<Jar> {
        duplicatesStrategy = DuplicatesStrategy.EXCLUDE
    }
}
