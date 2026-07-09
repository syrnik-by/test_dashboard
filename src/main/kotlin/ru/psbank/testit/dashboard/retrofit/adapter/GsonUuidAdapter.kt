package ru.psbank.testit.dashboard.retrofit.adapter

import com.google.gson.*
import java.lang.reflect.Type
import java.util.UUID

class GsonUuidAdapter : JsonDeserializer<UUID>, JsonSerializer<UUID> {
    override fun deserialize(json: JsonElement, typeOfT: Type, context: JsonDeserializationContext): UUID {
        return UUID.fromString(json.asString)
    }

    override fun serialize(src: UUID, typeOfSrc: Type, context: JsonSerializationContext): JsonElement {
        return JsonPrimitive(src.toString())
    }
}
