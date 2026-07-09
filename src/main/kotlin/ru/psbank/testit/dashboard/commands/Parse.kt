package ru.psbank.testit.dashboard.commands

import com.github.ajalt.clikt.core.CliktCommand
import com.github.ajalt.clikt.parameters.options.default
import com.github.ajalt.clikt.parameters.options.option
import com.google.gson.GsonBuilder
import ru.psbank.testit.dashboard.data.ProjectData
import ru.psbank.testit.dashboard.data.WorkItemVeryShortModel
import ru.psbank.testit.dashboard.retrofit.adapter.GsonInstantAdapter
import ru.psbank.testit.dashboard.retrofit.adapter.GsonUuidAdapter
import ru.psbank.testit.dashboard.retrofit.adapter.GsonZonedDateTimeAdapter
import java.io.File
import java.time.Instant
import java.time.ZonedDateTime
import java.util.UUID
import kotlin.system.exitProcess

class Parse : CliktCommand(
    name = "parse",
    help = "Прочитать собранный JSON и вывести сводку для дебага",
) {
    private val inFile: String by option(
        "--in",
        help = "Путь к JSON-файлу со статистикой",
    ).default("website/data/projects.json")

    private val gson = GsonBuilder()
        .registerTypeAdapter(ZonedDateTime::class.java, GsonZonedDateTimeAdapter())
        .registerTypeAdapter(Instant::class.java, GsonInstantAdapter())
        .registerTypeAdapter(UUID::class.java, GsonUuidAdapter())
        .create()

    private data class Snapshot(
        val generatedAt: ZonedDateTime?,
        val projects: List<ProjectData>?,
    )

    override fun run() {
        val file = File(inFile)
        if (!file.exists()) {
            println("Файл не найден: ${file.absolutePath}")
            return
        }
        val sizeKb = file.length() / 1024
        println("Файл: ${file.absolutePath} (${sizeKb} КБ)")

        val snapshot = file.bufferedReader().use { reader ->
            gson.fromJson(reader, Snapshot::class.java)
        }
        println("generatedAt: ${snapshot.generatedAt}")

        val projects = snapshot.projects.orEmpty()
        println("Всего проектов: ${projects.size}")
        println()

        projects.forEach { project ->
            val workItems = project.workItems
            val withHistory = workItems.count { !it.history.isNullOrEmpty() }
            val historyEvents = workItems.sumOf { it.history?.size ?: 0 }
            val automatedCount = workItems.count {
                hasType(it, "Регрессионный") && isAutomated(it)
            }
            val typeCounts = workItems
                .groupingBy { (it.attributes["Тип"] as? String) ?: "Без типа" }
                .eachCount()
                .toList()
                .sortedByDescending { it.second }

            println("[${project.id}] ${project.name}")
            println("  workItems: ${workItems.size}")
            println("  с историей: $withHistory (всего событий: $historyEvents)")
            println("  автоматизированных: $automatedCount")
            println("  типы: ${typeCounts.joinToString(", ") { "${it.first}=${it.second}" }}")
            println()
            exitProcess(0)
        }
    }

    private fun hasType(wi: WorkItemVeryShortModel, type: String): Boolean =
        wi.attributes["Тип"] == type


    private fun isAutomated(wi: WorkItemVeryShortModel): Boolean =
        wi.attributes.values.any { value ->
            when (value) {
                "Автоматизирован" -> true
                is Collection<*> -> value.contains("Автоматизирован")
                else -> false
            }
        }
}
