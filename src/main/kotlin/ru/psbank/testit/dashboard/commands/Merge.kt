package ru.psbank.testit.dashboard.commands

import com.github.ajalt.clikt.core.CliktCommand
import com.github.ajalt.clikt.parameters.arguments.argument
import com.github.ajalt.clikt.parameters.arguments.multiple
import com.github.ajalt.clikt.parameters.options.default
import com.github.ajalt.clikt.parameters.options.option
import com.google.gson.GsonBuilder
import com.google.gson.JsonParser
import com.google.gson.stream.JsonReader
import com.google.gson.stream.JsonWriter
import ru.psbank.testit.dashboard.retrofit.adapter.GsonInstantAdapter
import ru.psbank.testit.dashboard.retrofit.adapter.GsonUuidAdapter
import ru.psbank.testit.dashboard.retrofit.adapter.GsonZonedDateTimeAdapter
import java.io.File
import java.time.Instant
import java.time.ZonedDateTime
import java.util.UUID
import kotlin.system.exitProcess

class Merge : CliktCommand(
    name = "merge",
    help = "Склеить JSON-шарды в один файл",
) {
    private val shards: List<String> by argument(
        name = "SHARDS",
        help = "Пути к шардовым JSON-файлам (можно указать несколько, поддерживается shell-glob).",
    ).multiple()

    private val outFile: String by option(
        "--out",
        help = "Путь к итоговому JSON-файлу.",
    ).default("website/data/projects.json")

    private val outputGson = GsonBuilder()
        .registerTypeAdapter(ZonedDateTime::class.java, GsonZonedDateTimeAdapter())
        .registerTypeAdapter(Instant::class.java, GsonInstantAdapter())
        .registerTypeAdapter(UUID::class.java, GsonUuidAdapter())
        .create()

    override fun run() {
        if (shards.isEmpty()) {
            println("Не указаны входные файлы")
            return
        }
        val absoluteOut = File(outFile).absoluteFile
        val inputs = shards
            .map { File(it).absoluteFile }
            .filter { it != absoluteOut }
        if (inputs.isEmpty()) {
            println("После исключения --out не осталось входных файлов")
            return
        }

        absoluteOut.parentFile?.mkdirs()
        var total = 0
        JsonWriter(absoluteOut.bufferedWriter()).use { writer ->
            writer.beginObject()
            writer.name("generatedAt")
            outputGson.toJson(ZonedDateTime.now(), ZonedDateTime::class.java, writer)
            writer.name("projects")
            writer.beginArray()
            writer.flush()

            inputs.forEach { input ->
                if (!input.exists()) {
                    System.err.println("Пропуск отсутствующего файла: $input")
                    return@forEach
                }
                println("Сливаю $input")
                try {
                    total += streamProjects(input, writer)
                } catch (e: Exception) {
                    System.err.println("Ошибка при чтении $input: ${e.message}")
                }
            }

            writer.endArray()
            writer.endObject()
        }
        println("Записано $total проектов в ${absoluteOut.path}")
        exitProcess(0)
    }

    private fun streamProjects(input: File, writer: JsonWriter): Int {
        var count = 0
        input.bufferedReader().use { reader ->
            JsonReader(reader).use { jr ->
                jr.beginObject()
                while (jr.hasNext()) {
                    when (jr.nextName()) {
                        "projects" -> {
                            jr.beginArray()
                            while (jr.hasNext()) {
                                val element = JsonParser.parseReader(jr)
                                outputGson.toJson(element, writer)
                                writer.flush()
                                count++
                            }
                            jr.endArray()
                        }
                        else -> jr.skipValue()
                    }
                }
                jr.endObject()
            }
        }
        return count
    }
}
