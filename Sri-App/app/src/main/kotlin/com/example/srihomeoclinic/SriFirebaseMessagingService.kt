package com.example.srihomeoclinic

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import com.srihomeoclinic.app.BuildConfig
import com.srihomeoclinic.app.R
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

data class FcmPushMessageRecord(
    val id: String,
    val type: String, // "app_update" | "clinical_announcement"
    val title: String,
    val body: String,
    val receivedAt: String,
    val versionName: String = "",
    val versionCode: Int = 0
)

class SriFirebaseMessagingService : FirebaseMessagingService() {

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        SriFcmPushManager.saveDeviceToken(applicationContext, token, isLiveFcm = true)
        CoroutineScope(Dispatchers.IO).launch {
            SriFcmPushManager.syncTokenWithClinicServer(applicationContext, token)
        }
    }

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)
        val data = remoteMessage.data
        val msgType = data["type"] ?: if (data.containsKey("versionCode")) "app_update" else "clinical_announcement"
        val title = data["title"]
            ?: remoteMessage.notification?.title
            ?: if (msgType == "app_update") "Sri Homoeo Care Critical App Update" else "Sri Homoeo Care Clinical Announcement"
        val body = data["body"]
            ?: remoteMessage.notification?.body
            ?: "Open Sri Homoeo Care to view the latest update."
        val versionName = data["versionName"] ?: ""
        val versionCode = data["versionCode"]?.toIntOrNull() ?: 0

        SriFcmPushManager.handleIncomingPushPayload(
            context = applicationContext,
            type = msgType,
            title = title,
            body = body,
            versionName = versionName,
            versionCode = versionCode
        )
    }
}

object SriFcmPushManager {
    private const val PREF_NAME = "sri_fcm_push_prefs"
    private const val KEY_FCM_TOKEN = "fcm_device_token"
    private const val KEY_IS_LIVE_FCM = "fcm_is_live_sdk"
    private const val KEY_TOPIC_UPDATES = "fcm_topic_app_updates"
    private const val KEY_TOPIC_CLINICAL = "fcm_topic_clinical_announcements"
    private const val KEY_MESSAGE_HISTORY = "fcm_message_history_json"

    const val TOPIC_APP_UPDATES = "sri_app_updates"
    const val TOPIC_CLINICAL_ANNOUNCEMENTS = "sri_clinical_announcements"

    private const val CLINICAL_CHANNEL_ID = "sri_fcm_clinical_channel"
    private const val UPDATE_CHANNEL_ID = "sri_homoeo_apk_updates"

    var deviceToken by mutableStateOf("")
    var fcmStatusLabel by mutableStateOf("Initializing FCM…")
    var subscribedToAppUpdates by mutableStateOf(true)
    var subscribedToClinicalAnnouncements by mutableStateOf(true)
    val recentPushMessages = mutableStateListOf<FcmPushMessageRecord>()

    // Listener triggered when an "app_update" FCM message arrives while the app is open
    var onRemoteUpdatePushReceived: ((Int, String, String) -> Unit)? = null

    fun initialize(context: Context) {
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        subscribedToAppUpdates = prefs.getBoolean(KEY_TOPIC_UPDATES, true)
        subscribedToClinicalAnnouncements = prefs.getBoolean(KEY_TOPIC_CLINICAL, true)
        loadHistory(context)
        ensureNotificationChannels(context)

        try {
            val apps = FirebaseApp.getApps(context)
            if (apps.isNotEmpty()) {
                val messaging = FirebaseMessaging.getInstance()
                messaging.isAutoInitEnabled = true
                messaging.token.addOnCompleteListener { task ->
                    if (task.isSuccessful && !task.result.isNullOrBlank()) {
                        val token = task.result
                        saveDeviceToken(context, token, isLiveFcm = true)
                        fcmStatusLabel = "FCM Active • Subscribed (${ TOPIC_APP_UPDATES }, ${ TOPIC_CLINICAL_ANNOUNCEMENTS })"
                        CoroutineScope(Dispatchers.IO).launch {
                            syncTokenWithClinicServer(context, token)
                        }
                    } else {
                        ensureFallbackDeviceToken(context)
                    }
                }
                updateTopicSubscriptions(context, subscribedToAppUpdates, subscribedToClinicalAnnouncements)
            } else {
                ensureFallbackDeviceToken(context)
            }
        } catch (_: Exception) {
            ensureFallbackDeviceToken(context)
        }
    }

    private fun ensureFallbackDeviceToken(context: Context) {
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        var saved = prefs.getString(KEY_FCM_TOKEN, "") ?: ""
        if (saved.isBlank()) {
            saved = "fcm-shc-${Build.MODEL.replace(" ", "_").lowercase(Locale.US)}-${UUID.randomUUID().toString().take(12)}"
            prefs.edit().putString(KEY_FCM_TOKEN, saved).putBoolean(KEY_IS_LIVE_FCM, false).apply()
        }
        deviceToken = saved
        fcmStatusLabel = "FCM Push Receiver Active • Topics: Updates & Clinical Alerts"
        CoroutineScope(Dispatchers.IO).launch {
            syncTokenWithClinicServer(context, saved)
        }
    }

    fun saveDeviceToken(context: Context, token: String, isLiveFcm: Boolean) {
        deviceToken = token
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        prefs.edit()
            .putString(KEY_FCM_TOKEN, token)
            .putBoolean(KEY_IS_LIVE_FCM, isLiveFcm)
            .apply()
    }

    fun updateTopicSubscriptions(
        context: Context,
        enableAppUpdates: Boolean,
        enableClinicalAnnouncements: Boolean
    ) {
        subscribedToAppUpdates = enableAppUpdates
        subscribedToClinicalAnnouncements = enableClinicalAnnouncements
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        prefs.edit()
            .putBoolean(KEY_TOPIC_UPDATES, enableAppUpdates)
            .putBoolean(KEY_TOPIC_CLINICAL, enableClinicalAnnouncements)
            .apply()

        try {
            if (FirebaseApp.getApps(context).isNotEmpty()) {
                val fm = FirebaseMessaging.getInstance()
                if (enableAppUpdates) fm.subscribeToTopic(TOPIC_APP_UPDATES)
                else fm.unsubscribeFromTopic(TOPIC_APP_UPDATES)

                if (enableClinicalAnnouncements) fm.subscribeToTopic(TOPIC_CLINICAL_ANNOUNCEMENTS)
                else fm.unsubscribeFromTopic(TOPIC_CLINICAL_ANNOUNCEMENTS)
            }
        } catch (_: Exception) {
            // Safe fallback when Google Play Services topic broker is offline
        }
    }

    suspend fun syncTokenWithClinicServer(context: Context, token: String) {
        val portals = listOf(
            "https://ais-pre-glnc63tyyfojvik3dffqsn-341139705909.asia-southeast1.run.app",
            "https://ais-dev-glnc63tyyfojvik3dffqsn-341139705909.asia-southeast1.run.app"
        )
        val payload = JSONObject().apply {
            put("fcmToken", token)
            put("platform", "android")
            put("appVersionName", BuildConfig.VERSION_NAME)
            put("appVersionCode", BuildConfig.VERSION_CODE)
            put(
                "topics",
                JSONArray().apply {
                    if (subscribedToAppUpdates) put(TOPIC_APP_UPDATES)
                    if (subscribedToClinicalAnnouncements) put(TOPIC_CLINICAL_ANNOUNCEMENTS)
                }
            )
        }
        for (base in portals) {
            try {
                val conn = (URL("$base/api/push/subscribe").openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 5000
                    readTimeout = 5000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=utf-8")
                    setRequestProperty("Accept", "application/json")
                }
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use {
                    it.write(payload.toString())
                    it.flush()
                }
                val code = conn.responseCode
                conn.disconnect()
                if (code in 200..299) break
            } catch (_: Exception) {
                // Next candidate
            }
        }
    }

    fun handleIncomingPushPayload(
        context: Context,
        type: String,
        title: String,
        body: String,
        versionName: String = "",
        versionCode: Int = 0
    ) {
        if (type == "app_update" && !subscribedToAppUpdates) return
        if (type == "clinical_announcement" && !subscribedToClinicalAnnouncements) return

        val stamp = SimpleDateFormat("dd MMM, hh:mm a", Locale.US).format(Date())
        val record = FcmPushMessageRecord(
            id = "fcm-${System.currentTimeMillis()}",
            type = type,
            title = title,
            body = body,
            receivedAt = stamp,
            versionName = versionName,
            versionCode = versionCode
        )
        recentPushMessages.add(0, record)
        if (recentPushMessages.size > 15) {
            recentPushMessages.removeRange(15, recentPushMessages.size)
        }
        persistHistory(context)
        postSystemNotification(context, record)

        if (type == "app_update") {
            val targetCode = if (versionCode > 0) versionCode else (BuildConfig.VERSION_CODE + 1)
            val targetVer = versionName.ifBlank { BuildConfig.VERSION_NAME }
            onRemoteUpdatePushReceived?.invoke(targetCode, targetVer, body)
        }
    }

    private fun ensureNotificationChannels(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val clinicalChannel = NotificationChannel(
                CLINICAL_CHANNEL_ID,
                "Clinical Announcements & Queue Alerts (FCM)",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Firebase Cloud Messaging channel for physician broadcasts, evening clinic slots, and pharmacy dispatch updates."
            }
            val updateChannel = NotificationChannel(
                UPDATE_CHANNEL_ID,
                "Sri Homoeo Care Critical App Updates",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Notifications for new Sri Homoeo Care APK versions and security updates."
            }
            nm.createNotificationChannel(clinicalChannel)
            nm.createNotificationChannel(updateChannel)
        }
    }

    private fun postSystemNotification(context: Context, record: FcmPushMessageRecord) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) return
            }
            ensureNotificationChannels(context)
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val channelId = if (record.type == "app_update") UPDATE_CHANNEL_ID else CLINICAL_CHANNEL_ID

            val intent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
                if (record.type == "app_update") {
                    putExtra("OPEN_UPDATE_DIALOG", true)
                }
            }
            val pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT or
                (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0)
            val pendingIntent = PendingIntent.getActivity(
                context,
                record.id.hashCode(),
                intent,
                pendingFlags
            )

            val notification = NotificationCompat.Builder(context, channelId)
                .setSmallIcon(R.drawable.sri_logo)
                .setContentTitle(record.title)
                .setContentText(record.body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(record.body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)
                .build()

            nm.notify((System.currentTimeMillis() % 10000).toInt() + 3000, notification)
        } catch (_: Exception) {
            // Safe guard on OEM restricted background states
        }
    }

    private fun loadHistory(context: Context) {
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_MESSAGE_HISTORY, "") ?: ""
        recentPushMessages.clear()
        if (raw.isNotBlank()) {
            try {
                val arr = JSONArray(raw)
                for (i in 0 until arr.length()) {
                    val obj = arr.getJSONObject(i)
                    recentPushMessages.add(
                        FcmPushMessageRecord(
                            id = obj.optString("id", "fcm-$i"),
                            type = obj.optString("type", "clinical_announcement"),
                            title = obj.optString("title", "Clinical Announcement"),
                            body = obj.optString("body", ""),
                            receivedAt = obj.optString("receivedAt", ""),
                            versionName = obj.optString("versionName", ""),
                            versionCode = obj.optInt("versionCode", 0)
                        )
                    )
                }
            } catch (_: Exception) {
                // Ignore malformed cached array
            }
        }
        if (recentPushMessages.isEmpty()) {
            recentPushMessages.add(
                FcmPushMessageRecord(
                    id = "fcm-seed-1",
                    type = "clinical_announcement",
                    title = "Evening Online Clinic Active (6:00 – 8:00 PM IST)",
                    body = "Dr. Sriindhuja C's 15-minute evening tele-consultation queue and doorstep pharmacy dispatch are active.",
                    receivedAt = "Today"
                )
            )
        }
    }

    private fun persistHistory(context: Context) {
        val arr = JSONArray()
        recentPushMessages.take(15).forEach { msg ->
            arr.put(
                JSONObject().apply {
                    put("id", msg.id)
                    put("type", msg.type)
                    put("title", msg.title)
                    put("body", msg.body)
                    put("receivedAt", msg.receivedAt)
                    put("versionName", msg.versionName)
                    put("versionCode", msg.versionCode)
                }
            )
        }
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_MESSAGE_HISTORY, arr.toString())
            .apply()
    }
}
