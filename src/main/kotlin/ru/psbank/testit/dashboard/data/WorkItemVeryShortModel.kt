package ru.psbank.testit.dashboard.data

import ru.psbank.testit.dashboard.retrofit.testit.Event
import java.time.ZonedDateTime

data class WorkItemVeryShortModel(
    val globalId: Long,
    val name: String,
    val attributes: Map<String, Any?>,
    val createdDate: ZonedDateTime? = null,
    val history: List<Event>? = null,
    val lastResult: ZonedDateTime? = null
)
