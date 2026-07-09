package ru.psbank.testit.dashboard.retrofit.testit

import okhttp3.Interceptor
import okhttp3.Response
import ru.psbank.testit.dashboard.BuildConfig

class PrivateTokenAuthInterceptor: Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
            .newBuilder()
            .addHeader("Authorization", "PrivateToken ${BuildConfig.TEST_IT_API_KEY}")
            .build()
        return chain.proceed(request)
    }
}
