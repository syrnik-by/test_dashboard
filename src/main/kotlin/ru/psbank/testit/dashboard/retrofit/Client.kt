package ru.psbank.testit.dashboard.retrofit

import com.google.gson.GsonBuilder
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import ru.psbank.testit.dashboard.retrofit.adapter.GsonInstantAdapter
import ru.psbank.testit.dashboard.retrofit.adapter.GsonUuidAdapter
import ru.psbank.testit.dashboard.retrofit.adapter.GsonZonedDateTimeAdapter
import ru.psbank.testit.dashboard.retrofit.testit.PrivateTokenAuthInterceptor
import ru.psbank.testit.dashboard.retrofit.testit.TestItService
import ru.psbank.testit.dashboard.utils.Constants
import java.time.Instant
import java.time.ZonedDateTime
import java.util.*
import java.util.concurrent.TimeUnit

object Client {
    private val testItClient = OkHttpClient.Builder()
        .connectTimeout(70, TimeUnit.SECONDS)
        .readTimeout(70, TimeUnit.SECONDS)
        .writeTimeout(70, TimeUnit.SECONDS)
        .callTimeout(70, TimeUnit.SECONDS)
        .addInterceptor(PrivateTokenAuthInterceptor())
        .build()

    fun getTestItService(): TestItService = Retrofit.Builder()
        .baseUrl(Constants.TESTIT_URL)
        .client(testItClient)
        .addConverterFactory(GsonConverterFactory.create(gson))
        .build().create(TestItService::class.java)

    private val gson = GsonBuilder()
        .registerTypeAdapter(ZonedDateTime::class.java, GsonZonedDateTimeAdapter())
        .registerTypeAdapter(Instant::class.java, GsonInstantAdapter())
        .registerTypeAdapter(UUID::class.java, GsonUuidAdapter())
        .create()
}
