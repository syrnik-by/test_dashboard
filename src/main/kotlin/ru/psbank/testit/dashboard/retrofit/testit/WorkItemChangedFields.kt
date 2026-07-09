package ru.psbank.testit.dashboard.retrofit.testit

data class WorkItemChangedFields(
    val attributes: Map<String, AttributeChange>? = null
)

data class AttributeChange(
    val oldValue: Any?,
    val newValue: Any?
)
