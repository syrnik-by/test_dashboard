package ru.psbank.testit.dashboard.utils

import ru.psb.testit.client.api.ProjectsApi

fun ProjectsApi.getAttributesByProjectId(id: String, isDeleted: Boolean = false) =
    getAttributesByProjectId(id, isDeleted)
