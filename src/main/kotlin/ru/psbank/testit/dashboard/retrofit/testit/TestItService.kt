package ru.psbank.testit.dashboard.retrofit.testit

import retrofit2.Call
import retrofit2.http.GET
import retrofit2.http.Path
import retrofit2.http.Query
import java.util.UUID

interface TestItService {

    @GET("WorkItems/{uuid}/history")
    fun getWorkItemHistory(
        @Path("uuid") workItemId: UUID,
        @Query("skip") skip: Int? = null,
        @Query("take") take: Int? = null,
        @Query("orderBy") orderBy: String? = null,
    ): Call<List<Event>>

    @GET("WorkItems/{uuid}/results")
    fun getWorkItemResults(
        @Path("uuid") workItemId: UUID,
        @Query("skip") skip: Int? = 0,
        @Query("take") take: Int? = 1,
        @Query("orderBy") orderBy: String? = "completedOn desc, createdDate desc",
    ): Call<List<WResult>>
}
