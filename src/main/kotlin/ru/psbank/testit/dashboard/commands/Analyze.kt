package ru.psbank.testit.dashboard.commands

import com.github.ajalt.clikt.core.CliktCommand
import com.github.ajalt.clikt.parameters.options.default
import com.github.ajalt.clikt.parameters.options.option
import com.github.ajalt.clikt.parameters.types.int
import com.google.gson.GsonBuilder
import com.google.gson.stream.JsonWriter
import ru.psb.testit.client.api.ProjectsApi
import ru.psb.testit.client.model.CustomAttributeModel
import ru.psbank.testit.dashboard.BuildConfig
import ru.psbank.testit.dashboard.Projects
import ru.psbank.testit.dashboard.data.ProjectData
import ru.psbank.testit.dashboard.data.WorkItemVeryShortModel
import ru.psbank.testit.dashboard.retrofit.Client
import ru.psbank.testit.dashboard.retrofit.adapter.GsonInstantAdapter
import ru.psbank.testit.dashboard.retrofit.adapter.GsonUuidAdapter
import ru.psbank.testit.dashboard.retrofit.adapter.GsonZonedDateTimeAdapter
import ru.psbank.testit.dashboard.utils.getAttributesByProjectId
import ru.psbank.testit.extensions.getWorkItemsByProjectId
import ru.psbank.testit.testit.ApiClientProvider
import java.io.File
import java.time.Instant
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.UUID
import kotlin.system.exitProcess

class Analyze : CliktCommand(
    name = "analyze",
    help = "Собирает информацию о проектах в TestIT",
) {
    private val outFile: String by option(
        "--out",
        help = "Путь к JSON-файлу со статистикой",
    ).default("website/data/projects.json")

    private val shardTotal: Int by option(
        "--shards",
        help = "Общее число шардов. По умолчанию 1 (без шардирования).",
    ).int().default(1)

    private val shardIndex: Int by option(
        "--shard",
        help = "Индекс шарда (0..shards-1)",
    ).int().default(0)

    private val outputGson = GsonBuilder()
        .registerTypeAdapter(ZonedDateTime::class.java, GsonZonedDateTimeAdapter())
        .registerTypeAdapter(Instant::class.java, GsonInstantAdapter())
        .registerTypeAdapter(UUID::class.java, GsonUuidAdapter())
        .create()

    override fun run() {
        require(shardTotal >= 1) { "--shards должен быть >= 1" }
        require(shardIndex in 0 until shardTotal) {
            "--shard должен быть в диапазоне 0..${shardTotal - 1}"
        }

        val timeFormat = DateTimeFormatter.ofPattern("HH:mm:ss")
        println("Сбор начат: ${ZonedDateTime.now().format(timeFormat)}")
        if (shardTotal > 1) {
            println("Шард $shardIndex из $shardTotal")
        }
        val cclient = Client.getTestItService()
        val client = ApiClientProvider.defaultClient(BuildConfig.TEST_IT_API_KEY)
        val projectsApi = ProjectsApi(client)
        val now = ZonedDateTime.now()
        val quarterStartMonth = ((now.monthValue - 1) / 3) * 3 + 1
        val historyCutoff = now
            .withMonth(quarterStartMonth)
            .withDayOfMonth(1)
            .truncatedTo(java.time.temporal.ChronoUnit.DAYS)

        val identifiers = if (shardTotal > 1) {
            Projects.identifiers.filterIndexed { i, _ -> i % shardTotal == shardIndex }
        } else {
            Projects.identifiers
        }

        val file = File(outFile)
        file.parentFile?.mkdirs()

        var count = 0
        JsonWriter(file.bufferedWriter()).use { writer ->
            writer.beginObject()
            writer.name("generatedAt")
            outputGson.toJson(ZonedDateTime.now(), ZonedDateTime::class.java, writer)
            writer.name("projects")
            writer.beginArray()
            writer.flush()

            try {
                identifiers.forEach { projectId ->
                    println("Collecting $projectId")
                    try {
                        val projectFull = projectsApi.getProjectById(projectId)
                        val workItems = projectsApi.getWorkItemsByProjectId(projectId)
                        val attrsRaw = projectsApi.getAttributesByProjectId(projectId)
                        val newItems = workItems.map {
                            val namedAttrs = buildNamedAttributes(attrsRaw, it.attributes ?: emptyMap())
                            val history = cclient.getWorkItemHistory(it.id).execute().body()
                                ?.filter { event ->
                                    event.createdDate?.isAfter(historyCutoff) == true &&
                                            event.workItemChangedFields?.attributes?.isNotEmpty() == true
                                }
                                ?.takeIf { it.isNotEmpty() }
                            val isRegression = when (val v = namedAttrs["Тип"]) {
                                is String        -> v == "Регрессионный"
                                is Collection<*> -> v.contains("Регрессионный")
                                else             -> false
                            }
                            val lastResult = if (isRegression) {
                                val results = cclient.getWorkItemResults(workItemId = it.id).execute().body()
                                results?.firstOrNull()?.createdDate
                            } else null
                            WorkItemVeryShortModel(
                                globalId = it.globalId,
                                name = it.name,
                                attributes = namedAttrs,
                                createdDate = it.createdDate?.toZonedDateTime(),
                                history = history,
                                lastResult = lastResult
                            )
                        }

                        val project = ProjectData(
                            id = projectId,
                            name = projectFull.name,
                            department = Projects.departmentOf(projectId),
                            workItems = newItems,
                        )

                        val tree = outputGson.toJsonTree(project, ProjectData::class.java)
                        outputGson.toJson(tree, writer)
                        writer.flush()
                        count++
                    } catch (e: Exception) {
                        System.err.println("Ошибка при обработке проекта $projectId: ${e.message}")
                    }
                }
            } finally {
                try {
                    writer.endArray()
                    writer.endObject()
                } catch (_: Exception) {

                }
            }
        }
        println("Сбор завершен: ${ZonedDateTime.now().format(timeFormat)}")
        println("Записано $count проектов в ${file.absolutePath}")
        exitProcess(0)
    }

    private fun buildNamedAttributes(
        attributesRaw: List<CustomAttributeModel>,
        testCaseAttributes: Map<String, Any?>
    ): Map<String, Any?> {

        val attrNameById = attributesRaw.associate { it.id.toString() to it.name }

        val optionValueById = attributesRaw
            .flatMap { it.options ?: emptyList() }
            .associate { it.id.toString() to it.value }

        return testCaseAttributes.entries.associate { (attrId, rawValue) ->
            val name = attrNameById[attrId] ?: attrId
            val value: Any? = when (rawValue) {
                is String        -> optionValueById[rawValue] ?: rawValue
                is Collection<*> -> rawValue.map { optionValueById[it?.toString()] ?: it }
                else             -> rawValue
            }
            name to value
        }
    }

}
