package ru.psbank.testit.dashboard.retrofit.testit

import java.time.ZonedDateTime

data class Event(
    val createdDate: ZonedDateTime?,
    val workItemChangedFields: WorkItemChangedFields? = null
)
