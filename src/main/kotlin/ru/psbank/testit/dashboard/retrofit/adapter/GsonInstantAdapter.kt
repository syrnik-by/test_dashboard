package ru.psbank.testit.dashboard.retrofit.adapter

import com.google.gson.*
import java.lang.reflect.Type
import java.time.Instant
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatterBuilder
import java.time.temporal.ChronoField
import java.time.format.SignStyle

class GsonInstantAdapter : JsonDeserializer<Instant>, JsonSerializer<Instant> {
    private val formatter = DateTimeFormatterBuilder()
        .appendValue(ChronoField.YEAR, 1, 4, SignStyle.NORMAL)
        .appendPattern("-MM-dd'T'HH:mm:ss")
        .optionalStart().appendFraction(ChronoField.NANO_OF_SECOND, 0, 9, true).optionalEnd()
        .appendPattern("X")
        .toFormatter()

    override fun deserialize(json: JsonElement, typeOfT: Type, context: JsonDeserializationContext): Instant {
        return ZonedDateTime.parse(json.asString, formatter).toInstant()
    }

    override fun serialize(src: Instant, typeOfSrc: Type, context: JsonSerializationContext): JsonElement {
        return JsonPrimitive(formatter.format(src.atZone(java.time.ZoneOffset.UTC)))
    }
}
