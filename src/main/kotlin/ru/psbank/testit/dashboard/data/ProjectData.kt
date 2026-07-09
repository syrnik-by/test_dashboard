package ru.psbank.testit.dashboard.data

data class ProjectData (
    val id: String,
    val name: String,
    val department: String = "Без автоматизации",
    val workItems: List<WorkItemVeryShortModel>,
)
