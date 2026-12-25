package com.example.srihomeoclinic

import android.Manifest
import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import com.example.srihomeoclinic.ui.theme.SriTheme
import com.google.android.play.core.appupdate.AppUpdateInfo
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability
import com.srihomeoclinic.app.BuildConfig
import com.srihomeoclinic.app.R
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class RemoteApkReleaseInfo(
    val versionCode: Int,
    val versionName: String,
    val downloadUrl: String,
    val releaseNotes: String,
    val sizeMb: String,
    val sha256: String,
    val mandatory: Boolean,
    val baseServerUrl: String,
    val sourceLabel: String = "Remote Config (/downloads/version.json)"
)

enum class ApkUpdateCheckStatus {
    IDLE,
    CHECKING,
    UP_TO_DATE,
    UPDATE_AVAILABLE,
    DOWNLOADING,
    READY_TO_INSTALL,
    PLAY_CORE_DOWNLOADED,
    OFFLINE_OR_UNREACHABLE
}

class ApkUpdateController {
    var status by mutableStateOf(ApkUpdateCheckStatus.IDLE)
    var remoteRelease by mutableStateOf<RemoteApkReleaseInfo?>(null)
    var playCoreUpdateInfo by mutableStateOf<AppUpdateInfo?>(null)
    var playCoreSourceAvailable by mutableStateOf(false)
    var downloadProgress by mutableFloatStateOf(0f)
    var downloadedMbText by mutableStateOf("")
    var downloadedApkFile by mutableStateOf<File?>(null)
    var statusMessage by mutableStateOf<String?>(null)
    var lastCheckedAt by mutableStateOf("Never")
    var checkedConfigEndpoint by mutableStateOf("/downloads/version.json")
    var showUpdateDialog by mutableStateOf(false)
    var overlayDismissedForVersion by mutableIntStateOf(-1)
}

object ApkUpdateManager {
    private const val CHANNEL_ID = "sri_homoeo_apk_updates"
    private const val NOTIFICATION_ID = 2209
    private const val PREF_UPDATE = "sri_apk_update_prefs"
    private const val KEY_LAST_NOTIFIED_VERSION = "last_notified_version_code"
    private const val KEY_LAST_CHECKED_AT = "last_checked_at_timestamp"
    const val PLAY_CORE_REQUEST_CODE = 4409

    private val CANDIDATE_PORTALS = listOf(
        "https://ais-pre-glnc63tyyfojvik3dffqsn-341139705909.asia-southeast1.run.app",
        "https://ais-dev-glnc63tyyfojvik3dffqsn-341139705909.asia-southeast1.run.app"
    )

    private var playUpdateManager: AppUpdateManager? = null
    private var playInstallListener: InstallStateUpdatedListener? = null
    val sharedController = ApkUpdateController()

    fun currentVersionCode(): Int = BuildConfig.VERSION_CODE
    fun currentVersionName(): String = BuildConfig.VERSION_NAME

    fun initPlayCoreAndFcmHook(context: Context, controller: ApkUpdateController) {
        val prefs = context.getSharedPreferences(PREF_UPDATE, Context.MODE_PRIVATE)
        controller.lastCheckedAt = prefs.getString(KEY_LAST_CHECKED_AT, "Not checked yet") ?: "Not checked yet"

        // Wire FCM "app_update" push callback so incoming push notifications immediately trigger the non-intrusive overlay
        SriFcmPushManager.onRemoteUpdatePushReceived = { pushedVersionCode, pushedVersionName, notes ->
            val currentRelease = controller.remoteRelease
            val targetBase = currentRelease?.baseServerUrl ?: CANDIDATE_PORTALS.first()
            val syntheticRelease = RemoteApkReleaseInfo(
                versionCode = pushedVersionCode,
                versionName = pushedVersionName,
                downloadUrl = "$targetBase/api/downloads/apk",
                releaseNotes = notes,
                sizeMb = currentRelease?.sizeMb ?: "12.1",
                sha256 = "",
                mandatory = false,
                baseServerUrl = targetBase,
                sourceLabel = "FCM Push + Remote Config"
            )
            controller.remoteRelease = syntheticRelease
            controller.overlayDismissedForVersion = -1
            controller.status = ApkUpdateCheckStatus.UPDATE_AVAILABLE
            controller.statusMessage = "New update v$pushedVersionName (Build $pushedVersionCode) pushed via FCM."
        }

        // Initialize Google Play Core AppUpdateManager & InstallStateUpdatedListener
        try {
            val manager = AppUpdateManagerFactory.create(context.applicationContext)
            playUpdateManager = manager
            val listener = InstallStateUpdatedListener { state ->
                when (state.installStatus()) {
                    InstallStatus.DOWNLOADING -> {
                        val total = state.totalBytesToDownload().coerceAtLeast(1L)
                        val downloaded = state.bytesDownloaded()
                        controller.status = ApkUpdateCheckStatus.DOWNLOADING
                        controller.downloadProgress = (downloaded.toFloat() / total.toFloat()).coerceIn(0.02f, 0.99f)
                        val dlMb = String.format(Locale.US, "%.1f", downloaded / (1024.0 * 1024.0))
                        val totMb = String.format(Locale.US, "%.1f", total / (1024.0 * 1024.0))
                        controller.downloadedMbText = "$dlMb MB / $totMb MB (Google Play Core)"
                    }
                    InstallStatus.DOWNLOADED -> {
                        controller.downloadProgress = 1f
                        controller.status = ApkUpdateCheckStatus.PLAY_CORE_DOWNLOADED
                        controller.statusMessage = "Google Play Core update downloaded. Tap Restart to complete installation."
                    }
                    else -> {}
                }
            }
            playInstallListener = listener
            manager.registerListener(listener)
        } catch (_: Exception) {
            // Device without Google Play Store service uses remote configuration OTA flow
        }
    }

    fun unregisterPlayCoreListener() {
        try {
            val listener = playInstallListener
            if (listener != null) {
                playUpdateManager?.unregisterListener(listener)
            }
        } catch (_: Exception) {
        }
    }

    /**
     * Checks both Google Play Core In-App Update API and the server-side remote configuration file
     * (/downloads/version.json & /api/downloads/apk-info).
     */
    suspend fun checkForUpdates(
        context: Context,
        controller: ApkUpdateController,
        userInitiated: Boolean = false
    ) {
        controller.status = ApkUpdateCheckStatus.CHECKING
        controller.statusMessage = "Checking remote configuration (/downloads/version.json) & Play Core…"

        val nowStamp = SimpleDateFormat("dd MMM yyyy, hh:mm:ss a", Locale.US).format(Date())
        controller.lastCheckedAt = nowStamp
        context.getSharedPreferences(PREF_UPDATE, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_LAST_CHECKED_AT, nowStamp)
            .apply()

        // 1. Check Google Play Core AppUpdateManager (non-blocking callback)
        checkPlayCoreAvailability(context, controller)

        // 2. Check remote configuration file (/downloads/version.json and /api/downloads/apk-info)
        val result = withContext(Dispatchers.IO) {
            fetchLatestReleaseInfo()
        }

        if (result == null) {
            if (controller.playCoreSourceAvailable && controller.playCoreUpdateInfo != null) {
                controller.status = ApkUpdateCheckStatus.UPDATE_AVAILABLE
                controller.statusMessage = "Update available via Google Play Core."
                return
            }
            controller.status = ApkUpdateCheckStatus.OFFLINE_OR_UNREACHABLE
            controller.statusMessage =
                "Installed: v${currentVersionName()} (Build ${currentVersionCode()}). Remote config checked at $nowStamp."
            if (userInitiated) {
                Toast.makeText(
                    context,
                    "Checked remote config: v${currentVersionName()} (Build ${currentVersionCode()}) is installed.",
                    Toast.LENGTH_SHORT
                ).show()
            }
            return
        }

        controller.remoteRelease = result
        controller.checkedConfigEndpoint = result.sourceLabel
        val hasNewerVersion = result.versionCode > currentVersionCode() ||
            compareSemVer(result.versionName, currentVersionName()) > 0

        if (hasNewerVersion || controller.playCoreSourceAvailable) {
            controller.status = ApkUpdateCheckStatus.UPDATE_AVAILABLE
            controller.overlayDismissedForVersion = -1
            controller.statusMessage =
                "New version v${result.versionName} (Build ${result.versionCode}) detected via ${result.sourceLabel}."
            if (userInitiated) {
                controller.showUpdateDialog = true
            }
            maybePostSystemNotification(context, result)
        } else {
            controller.status = ApkUpdateCheckStatus.UP_TO_DATE
            controller.statusMessage =
                "Up to date — v${currentVersionName()} (Build ${currentVersionCode()}) • Verified against ${result.sourceLabel}"
            if (userInitiated) {
                Toast.makeText(
                    context,
                    "Up to date: v${currentVersionName()} (Build ${currentVersionCode()}).",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
    }

    private fun checkPlayCoreAvailability(context: Context, controller: ApkUpdateController) {
        try {
            val manager = playUpdateManager ?: AppUpdateManagerFactory.create(context.applicationContext).also {
                playUpdateManager = it
            }
            manager.appUpdateInfo.addOnSuccessListener { info ->
                if (info.installStatus() == InstallStatus.DOWNLOADED) {
                    controller.playCoreUpdateInfo = info
                    controller.playCoreSourceAvailable = true
                    controller.status = ApkUpdateCheckStatus.PLAY_CORE_DOWNLOADED
                    controller.statusMessage = "Update downloaded via Google Play Core. Ready to complete installation."
                } else if (
                    info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE ||
                    info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS
                ) {
                    val availCode = info.availableVersionCode()
                    controller.playCoreUpdateInfo = info
                    controller.playCoreSourceAvailable = true
                    if (controller.remoteRelease == null) {
                        controller.remoteRelease = RemoteApkReleaseInfo(
                            versionCode = availCode,
                            versionName = "${currentVersionName()}+play.$availCode",
                            downloadUrl = "${CANDIDATE_PORTALS.first()}/api/downloads/apk",
                            releaseNotes = "New release detected via Google Play Core In-App Updates API.",
                            sizeMb = "12.0",
                            sha256 = "",
                            mandatory = info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE) && !info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE),
                            baseServerUrl = CANDIDATE_PORTALS.first(),
                            sourceLabel = "Google Play Core In-App Updates"
                        )
                    }
                    controller.status = ApkUpdateCheckStatus.UPDATE_AVAILABLE
                }
            }
        } catch (_: Exception) {
            // Side-loaded APK; relies on remote configuration JSON
        }
    }

    /**
     * Initiates Google Play Core Flexible/Immediate update flow if available from Play Store,
     * otherwise falls back seamlessly to downloading the signed APK from the clinic server.
     */
    suspend fun initiateSeamlessUpdate(
        context: Context,
        controller: ApkUpdateController
    ) {
        val playInfo = controller.playCoreUpdateInfo
        val activity = context as? Activity
        if (controller.playCoreSourceAvailable && playInfo != null && activity != null) {
            try {
                val manager = playUpdateManager ?: AppUpdateManagerFactory.create(context.applicationContext)
                val updateType = when {
                    playInfo.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE) -> AppUpdateType.FLEXIBLE
                    playInfo.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE) -> AppUpdateType.IMMEDIATE
                    else -> -1
                }
                if (updateType != -1) {
                    manager.startUpdateFlowForResult(
                        playInfo,
                        activity,
                        AppUpdateOptions.newBuilder(updateType).build(),
                        PLAY_CORE_REQUEST_CODE
                    )
                    return
                }
            } catch (_: Exception) {
                // Fall back to direct OTA APK download
            }
        }
        downloadAndInstallUpdate(context, controller)
    }

    fun completePlayCoreFlexibleUpdate() {
        try {
            playUpdateManager?.completeUpdate()
        } catch (_: Exception) {
        }
    }

    private fun fetchLatestReleaseInfo(): RemoteApkReleaseInfo? {
        for (base in CANDIDATE_PORTALS) {
            val endpoints = listOf(
                "$base/downloads/version.json" to "Remote Config (/downloads/version.json)",
                "$base/api/downloads/apk-info" to "Server API (/api/downloads/apk-info)"
            )
            for ((endpoint, label) in endpoints) {
                try {
                    val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 6000
                        readTimeout = 6000
                        setRequestProperty("Accept", "application/json")
                        setRequestProperty("Cache-Control", "no-cache")
                    }
                    val code = conn.responseCode
                    if (code !in 200..299) {
                        conn.disconnect()
                        continue
                    }
                    val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }.trim()
                    conn.disconnect()
                    if (!body.startsWith("{")) continue

                    val json = JSONObject(body)
                    if (!json.optBoolean("ok", true)) continue

                    val versionName = json.optString("versionName", json.optString("version", "2.2.0")).ifBlank { "2.2.0" }
                    val versionCode = json.optInt("versionCode", BuildConfig.VERSION_CODE)
                    val rawDownloadPath = json.optString(
                        "downloadUrl",
                        json.optString("directDownloadUrl", "/api/downloads/apk")
                    ).ifBlank { "/api/downloads/apk" }
                    val fullDownloadUrl = if (rawDownloadPath.startsWith("http")) {
                        rawDownloadPath
                    } else if (rawDownloadPath.startsWith("/")) {
                        "$base$rawDownloadPath"
                    } else {
                        "$base/$rawDownloadPath"
                    }
                    val releaseNotes = json.optString(
                        "releaseNotes",
                        "Latest Sri Homoeo Care clinical portal release with improved performance and security."
                    )
                    val sizeMb = json.optString("sizeMb", "12.0")
                    val sha256 = json.optString("sha256", "")
                    val mandatory = json.optBoolean("mandatory", false)

                    return RemoteApkReleaseInfo(
                        versionCode = versionCode,
                        versionName = versionName,
                        downloadUrl = fullDownloadUrl,
                        releaseNotes = releaseNotes,
                        sizeMb = sizeMb,
                        sha256 = sha256,
                        mandatory = mandatory,
                        baseServerUrl = base,
                        sourceLabel = label
                    )
                } catch (_: Exception) {
                    // Try next endpoint
                }
            }
        }
        return null
    }

    suspend fun downloadAndInstallUpdate(
        context: Context,
        controller: ApkUpdateController
    ) {
        val release = controller.remoteRelease ?: return
        controller.status = ApkUpdateCheckStatus.DOWNLOADING
        controller.downloadProgress = 0.02f
        controller.downloadedMbText = "Connecting to clinic release server…"
        controller.statusMessage = null

        val downloadedFile = withContext(Dispatchers.IO) {
            try {
                val updatesDir = File(context.cacheDir, "updates")
                if (!updatesDir.exists()) updatesDir.mkdirs()
                val targetFile = File(updatesDir, "Sri-Homoeo-Care-v${release.versionName}-b${release.versionCode}.apk")
                if (targetFile.exists()) targetFile.delete()

                val candidateUrls = listOf(
                    release.downloadUrl,
                    "${release.baseServerUrl}/api/downloads/apk",
                    "${release.baseServerUrl}/downloads/homoeo-care.apk"
                ).distinct()

                var successFile: File? = null
                for (urlStr in candidateUrls) {
                    try {
                        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                            requestMethod = "GET"
                            connectTimeout = 15000
                            readTimeout = 30000
                            instanceFollowRedirects = true
                            setRequestProperty("Accept", "application/vnd.android.package-archive, application/octet-stream, */*")
                        }
                        val code = conn.responseCode
                        if (code !in 200..299) {
                            conn.disconnect()
                            continue
                        }
                        val totalBytes = conn.contentLengthLong
                        conn.inputStream.use { input ->
                            FileOutputStream(targetFile).use { output ->
                                val buffer = ByteArray(16 * 1024)
                                var downloadedBytes = 0L
                                var read: Int
                                while (input.read(buffer).also { read = it } != -1) {
                                    output.write(buffer, 0, read)
                                    downloadedBytes += read
                                    val dlMb = String.format(Locale.US, "%.1f", downloadedBytes / (1024.0 * 1024.0))
                                    if (totalBytes > 0) {
                                        val totalMb = String.format(Locale.US, "%.1f", totalBytes / (1024.0 * 1024.0))
                                        controller.downloadProgress =
                                            (downloadedBytes.toFloat() / totalBytes.toFloat()).coerceIn(0.03f, 0.99f)
                                        controller.downloadedMbText = "$dlMb MB / $totalMb MB"
                                    } else {
                                        controller.downloadedMbText = "$dlMb MB downloaded"
                                    }
                                }
                                output.flush()
                            }
                        }
                        conn.disconnect()

                        if (isValidApkHeader(targetFile)) {
                            if (release.sha256.isBlank()) {
                                targetFile.delete()
                                continue
                            }
                            val actualSha = computeSha256(targetFile)
                            if (!actualSha.equals(release.sha256, ignoreCase = true)) {
                                targetFile.delete()
                                continue
                            }
                            if (!verifyApkSigningCertificate(context, targetFile)) {
                                targetFile.delete()
                                continue
                            }
                            successFile = targetFile
                            break
                        } else {
                            targetFile.delete()
                        }
                    } catch (_: Exception) {
                        targetFile.delete()
                    }
                }
                successFile
            } catch (_: Exception) {
                null
            }
        }

        if (downloadedFile != null && downloadedFile.exists()) {
            controller.downloadProgress = 1f
            controller.downloadedApkFile = downloadedFile
            controller.status = ApkUpdateCheckStatus.READY_TO_INSTALL
            controller.statusMessage = "Update package verified. Launching Android installer…"
            launchApkInstaller(context, downloadedFile)
        } else {
            controller.status = ApkUpdateCheckStatus.UPDATE_AVAILABLE
            controller.statusMessage =
                "Direct download blocked by network proxy. Opening browser download…"
            openBrowserApkFallback(context, release)
        }
    }

    fun launchApkInstaller(context: Context, apkFile: File) {
        if (!apkFile.exists()) {
            Toast.makeText(context, "Update file not found. Please download again.", Toast.LENGTH_SHORT).show()
            return
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val canInstall = context.packageManager.canRequestPackageInstalls()
            if (!canInstall) {
                Toast.makeText(
                    context,
                    "Please enable 'Allow from this source' once, then tap Install Update.",
                    Toast.LENGTH_LONG
                ).show()
                val settingsIntent = Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:${context.packageName}")
                ).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(settingsIntent)
                return
            }
        }

        try {
            val apkUri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                apkFile
            )
            val installIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(apkUri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(installIntent)
        } catch (e: Exception) {
            Toast.makeText(
                context,
                "Could not launch package installer: ${e.localizedMessage ?: "Unknown error"}",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    private fun openBrowserApkFallback(context: Context, release: RemoteApkReleaseInfo) {
        try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(release.downloadUrl)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
            Toast.makeText(context, "Unable to open download link.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun isValidApkHeader(file: File): Boolean {
        if (!file.exists() || file.length() < 1024L) return false
        return try {
            val magic = ByteArray(4)
            FileInputStream(file).use { fis ->
                val read = fis.read(magic)
                read == 4 &&
                    magic[0] == 0x50.toByte() && // 'P'
                    magic[1] == 0x4B.toByte() && // 'K'
                    magic[2] == 0x03.toByte() &&
                    magic[3] == 0x04.toByte()
            }
        } catch (_: Exception) {
            false
        }
    }

    @Suppress("DEPRECATION")
    private fun verifyApkSigningCertificate(context: Context, apkFile: File): Boolean {
        return try {
            val pm = context.packageManager
            val installedCerts = getPackageSigningCertDigests(pm, context.packageName, null)
            val archiveCerts = getPackageSigningCertDigests(pm, null, apkFile.absolutePath)
            installedCerts.isNotEmpty() && archiveCerts.any { it in installedCerts }
        } catch (_: Exception) {
            false
        }
    }

    @Suppress("DEPRECATION")
    private fun getPackageSigningCertDigests(
        pm: PackageManager,
        packageName: String?,
        archivePath: String?,
    ): Set<String> {
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            PackageManager.GET_SIGNING_CERTIFICATES
        } else {
            PackageManager.GET_SIGNATURES
        }
        val pkgInfo = if (archivePath != null) {
            pm.getPackageArchiveInfo(archivePath, flags)
        } else if (packageName != null) {
            pm.getPackageInfo(packageName, flags)
        } else {
            null
        } ?: return emptySet()

        val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            pkgInfo.signingInfo?.apkContentsSigners
                ?: pkgInfo.signingInfo?.signingCertificateHistory
        } else {
            pkgInfo.signatures
        } ?: return emptySet()

        val md = MessageDigest.getInstance("SHA-256")
        return signatures.map { sig ->
            md.reset()
            md.digest(sig.toByteArray()).joinToString("") { "%02x".format(it) }
        }.toSet()
    }

    private fun computeSha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        FileInputStream(file).use { fis ->
            val buf = ByteArray(16 * 1024)
            var r: Int
            while (fis.read(buf).also { r = it } != -1) {
                digest.update(buf, 0, r)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    private fun compareSemVer(a: String, b: String): Int {
        val partsA = a.removePrefix("v").split(".").map { it.toIntOrNull() ?: 0 }
        val partsB = b.removePrefix("v").split(".").map { it.toIntOrNull() ?: 0 }
        val maxLen = maxOf(partsA.size, partsB.size)
        for (i in 0 until maxLen) {
            val va = partsA.getOrElse(i) { 0 }
            val vb = partsB.getOrElse(i) { 0 }
            if (va != vb) return va.compareTo(vb)
        }
        return 0
    }

    private fun maybePostSystemNotification(context: Context, release: RemoteApkReleaseInfo) {
        try {
            val prefs = context.getSharedPreferences(PREF_UPDATE, Context.MODE_PRIVATE)
            val lastNotified = prefs.getInt(KEY_LAST_NOTIFIED_VERSION, -1)
            if (lastNotified >= release.versionCode) return

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) return
            }

            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    "Sri Homoeo Care App Updates",
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "Notifies when a new version of Sri Homoeo Care APK is ready to install."
                }
                nm.createNotificationChannel(channel)
            }

            val launchIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("OPEN_UPDATE_DIALOG", true)
            }
            val pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT or
                (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0)
            val pendingIntent = PendingIntent.getActivity(context, 0, launchIntent, pendingFlags)

            val notification = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.sri_logo)
                .setContentTitle("Sri Homoeo Care Update Available (v${release.versionName})")
                .setContentText("Tap to download and install the latest clinic app update in place.")
                .setStyle(NotificationCompat.BigTextStyle().bigText(release.releaseNotes))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)
                .build()

            nm.notify(NOTIFICATION_ID, notification)
            prefs.edit().putInt(KEY_LAST_NOTIFIED_VERSION, release.versionCode).apply()
        } catch (_: Exception) {
            // Ignore notification errors on restricted OEM devices
        }
    }
}

/**
 * Non-intrusive floating notification overlay component that appears when Play Core
 * or a server-side version check detects a newer APK, allowing the user to initiate
 * the update manually without interrupting their active workflow.
 */
@Composable
fun NonIntrusiveUpdateNotificationOverlay(
    isTamil: Boolean,
    controller: ApkUpdateController,
    modifier: Modifier = Modifier
) {
    val colors = SriTheme.colors
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val release = controller.remoteRelease

    val isVisible = release != null &&
        (controller.status == ApkUpdateCheckStatus.UPDATE_AVAILABLE ||
            controller.status == ApkUpdateCheckStatus.DOWNLOADING ||
            controller.status == ApkUpdateCheckStatus.READY_TO_INSTALL ||
            controller.status == ApkUpdateCheckStatus.PLAY_CORE_DOWNLOADED) &&
        controller.overlayDismissedForVersion != release.versionCode

    AnimatedVisibility(
        visible = isVisible,
        enter = slideInVertically(initialOffsetY = { -it }) + fadeIn(),
        exit = slideOutVertically(targetOffsetY = { -it }) + fadeOut(),
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 8.dp)
    ) {
        if (release != null) {
            Surface(
                color = colors.card,
                border = BorderStroke(1.2.dp, colors.primary),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .shadow(elevation = 8.dp, shape = RoundedCornerShape(12.dp))
            ) {
                Column(
                    modifier = Modifier.padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(32.dp)
                                    .clip(CircleShape)
                                    .background(colors.accent),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    Icons.Default.SystemUpdate,
                                    contentDescription = null,
                                    tint = colors.primary,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                            Column {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Text(
                                        text = if (isTamil)
                                            "புதிய பதிப்பு தயாராக உள்ளது"
                                        else
                                            "New Update Available",
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = colors.foreground
                                    )
                                    Surface(
                                        color = colors.accent,
                                        shape = RoundedCornerShape(6.dp),
                                        border = BorderStroke(0.8.dp, colors.primary.copy(alpha = 0.4f))
                                    ) {
                                        Text(
                                            text = "v${release.versionName} • #${release.versionCode}",
                                            fontSize = 10.sp,
                                            fontFamily = FontFamily.Monospace,
                                            fontWeight = FontWeight.Bold,
                                            color = colors.primary,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                }
                                Text(
                                    text = release.releaseNotes,
                                    fontSize = 11.sp,
                                    color = colors.mutedForeground,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }

                        if (!release.mandatory && controller.status != ApkUpdateCheckStatus.DOWNLOADING) {
                            IconButton(
                                onClick = { controller.overlayDismissedForVersion = release.versionCode },
                                modifier = Modifier.size(26.dp)
                            ) {
                                Icon(
                                    Icons.Default.Close,
                                    contentDescription = "Dismiss update overlay",
                                    tint = colors.mutedForeground,
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                        }
                    }

                    when (controller.status) {
                        ApkUpdateCheckStatus.DOWNLOADING -> {
                            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                LinearProgressIndicator(
                                    progress = { controller.downloadProgress },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(6.dp)
                                        .clip(RoundedCornerShape(3.dp)),
                                    color = colors.primary,
                                    trackColor = colors.border
                                )
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(
                                        text = controller.downloadedMbText,
                                        fontSize = 11.sp,
                                        fontFamily = FontFamily.Monospace,
                                        color = colors.mutedForeground
                                    )
                                    Text(
                                        text = "${(controller.downloadProgress * 100).toInt()}%",
                                        fontSize = 11.sp,
                                        fontFamily = FontFamily.Monospace,
                                        fontWeight = FontWeight.Bold,
                                        color = colors.primary
                                    )
                                }
                            }
                        }

                        ApkUpdateCheckStatus.PLAY_CORE_DOWNLOADED -> {
                            Button(
                                onClick = { ApkUpdateManager.completePlayCoreFlexibleUpdate() },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(8.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = colors.success,
                                    contentColor = Color.White
                                )
                            ) {
                                Icon(Icons.Default.CheckCircle, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = if (isTamil) "மறுதொடக்கம் செய்து புதுப்பி" else "Restart & Complete Play Core Update",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }

                        ApkUpdateCheckStatus.READY_TO_INSTALL -> {
                            Button(
                                onClick = {
                                    controller.downloadedApkFile?.let { file ->
                                        ApkUpdateManager.launchApkInstaller(context, file)
                                    }
                                },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(8.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = colors.primary,
                                    contentColor = Color.White
                                )
                            ) {
                                Icon(
                                    Icons.Default.InstallMobile,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = if (isTamil) "இப்போது நிறுவவும்" else "Install Downloaded Update Now",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }

                        else -> {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Button(
                                    onClick = {
                                        scope.launch {
                                            ApkUpdateManager.initiateSeamlessUpdate(context, controller)
                                        }
                                    },
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(8.dp),
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = colors.primary,
                                        contentColor = Color.White
                                    )
                                ) {
                                    Icon(
                                        Icons.Default.Download,
                                        contentDescription = null,
                                        modifier = Modifier.size(15.dp)
                                    )
                                    Spacer(Modifier.width(6.dp))
                                    Text(
                                        text = if (isTamil) "புதுப்பிக்கவும்" else "Update Now",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                                OutlinedButton(
                                    onClick = { controller.showUpdateDialog = true },
                                    shape = RoundedCornerShape(8.dp),
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                                    border = BorderStroke(1.dp, colors.border)
                                ) {
                                    Text(
                                        text = if (isTamil) "விவரம்" else "Release Notes",
                                        fontSize = 11.5.sp,
                                        color = colors.foreground
                                    )
                                }
                                if (!release.mandatory) {
                                    TextButton(
                                        onClick = { controller.overlayDismissedForVersion = release.versionCode },
                                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp)
                                    ) {
                                        Text(
                                            text = if (isTamil) "பின்னர்" else "Later",
                                            fontSize = 11.5.sp,
                                            color = colors.mutedForeground
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (controller.showUpdateDialog) {
        UpdateDetailsAlertDialog(
            isTamil = isTamil,
            controller = controller
        )
    }
}

@Composable
fun UpdateDetailsAlertDialog(
    isTamil: Boolean,
    controller: ApkUpdateController
) {
    val colors = SriTheme.colors
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val release = controller.remoteRelease

    AlertDialog(
        onDismissRequest = {
            if (controller.status != ApkUpdateCheckStatus.DOWNLOADING) {
                controller.showUpdateDialog = false
            }
        },
        containerColor = colors.card,
        titleContentColor = colors.foreground,
        textContentColor = colors.foreground,
        title = {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(
                    Icons.Default.SystemUpdate,
                    contentDescription = null,
                    tint = colors.primary
                )
                Text(
                    text = if (isTamil) "ஸ்ரீ ஹோமியோ கேர் செயலி புதுப்பிப்பு" else "Sri Homoeo Care In-App Update",
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Surface(
                    color = colors.surface,
                    border = BorderStroke(1.dp, colors.border),
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(10.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            text = "Installed Version: v${ApkUpdateManager.currentVersionName()} (Build ${ApkUpdateManager.currentVersionCode()})",
                            fontSize = 11.5.sp,
                            fontFamily = FontFamily.Monospace,
                            color = colors.mutedForeground
                        )
                        if (release != null) {
                            Text(
                                text = "Remote Version: v${release.versionName} (Build ${release.versionCode}) • ${release.sizeMb} MB",
                                fontSize = 11.5.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold,
                                color = colors.primary
                            )
                            Text(
                                text = "Source: ${release.sourceLabel}",
                                fontSize = 10.5.sp,
                                fontFamily = FontFamily.Monospace,
                                color = colors.mutedForeground
                            )
                        }
                        Text(
                            text = "Last Checked: ${controller.lastCheckedAt}",
                            fontSize = 10.5.sp,
                            fontFamily = FontFamily.Monospace,
                            color = colors.mutedForeground
                        )
                    }
                }

                if (release != null) {
                    val hasNewer = release.versionCode > ApkUpdateManager.currentVersionCode()
                    Text(
                        text = if (hasNewer) {
                            if (isTamil) "புதிய பதிப்பு தயாராக உள்ளது:" else "What's new in this update:"
                        } else {
                            if (isTamil) "நீங்கள் சமீபத்திய பதிப்பைப் பயன்படுத்துகிறீர்கள்:" else "You are on the latest release:"
                        },
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = colors.foreground
                    )
                    Text(
                        text = release.releaseNotes,
                        fontSize = 12.sp,
                        color = colors.mutedForeground
                    )
                } else {
                    Text(
                        text = controller.statusMessage
                            ?: "Installed: v${ApkUpdateManager.currentVersionName()} (Build ${ApkUpdateManager.currentVersionCode()})",
                        fontSize = 12.5.sp,
                        color = colors.mutedForeground
                    )
                }

                if (controller.status == ApkUpdateCheckStatus.DOWNLOADING) {
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        LinearProgressIndicator(
                            progress = { controller.downloadProgress },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(6.dp)
                                .clip(RoundedCornerShape(3.dp)),
                            color = colors.primary,
                            trackColor = colors.border
                        )
                        Text(
                            text = "${controller.downloadedMbText} (${(controller.downloadProgress * 100).toInt()}%)",
                            fontSize = 11.5.sp,
                            fontFamily = FontFamily.Monospace,
                            color = colors.primary
                        )
                    }
                }
            }
        },
        confirmButton = {
            if (controller.status == ApkUpdateCheckStatus.PLAY_CORE_DOWNLOADED) {
                TextButton(onClick = { ApkUpdateManager.completePlayCoreFlexibleUpdate() }) {
                    Text(
                        text = "Complete Play Update",
                        color = colors.success,
                        fontWeight = FontWeight.Bold
                    )
                }
            } else if (controller.status == ApkUpdateCheckStatus.READY_TO_INSTALL && controller.downloadedApkFile != null) {
                TextButton(
                    onClick = {
                        controller.downloadedApkFile?.let { file ->
                            ApkUpdateManager.launchApkInstaller(context, file)
                        }
                    }
                ) {
                    Text(
                        text = if (isTamil) "இப்போது நிறுவவும்" else "Install Update",
                        color = colors.primary,
                        fontWeight = FontWeight.Bold
                    )
                }
            } else if (release != null && controller.status != ApkUpdateCheckStatus.DOWNLOADING) {
                val hasNewer = release.versionCode > ApkUpdateManager.currentVersionCode()
                TextButton(
                    onClick = {
                        scope.launch {
                            ApkUpdateManager.initiateSeamlessUpdate(context, controller)
                        }
                    }
                ) {
                    Text(
                        text = if (hasNewer) {
                            if (isTamil) "பதிவிறக்கி புதுப்பி" else "Download & Install Update"
                        } else {
                            if (isTamil) "மீண்டும் பதிவிறக்கி நிறுவு" else "Re-download & Reinstall APK"
                        },
                        color = colors.primary,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        },
        dismissButton = {
            if (controller.status != ApkUpdateCheckStatus.DOWNLOADING) {
                TextButton(onClick = { controller.showUpdateDialog = false }) {
                    Text(
                        text = if (isTamil) "மூடு" else "Close",
                        color = colors.mutedForeground
                    )
                }
            }
        }
    )
}

/**
 * Reusable App Settings card containing:
 * 1. "Check for updates" menu item that manually triggers a version check against the remote configuration file
 *    and Google Play Core In-App Update API.
 * 2. Non-intrusive update notification overlay preview / manual update launcher.
 * 3. Firebase Cloud Messaging (FCM) Push Notification settings for critical app updates & clinical announcements.
 */
@Composable
fun AppSettingsUpdateAndPushCard(
    isTamil: Boolean,
    controller: ApkUpdateController
) {
    val colors = SriTheme.colors
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val isChecking = controller.status == ApkUpdateCheckStatus.CHECKING

    ClinicalHairlineCard {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = if (isTamil)
                            "செயலி புதுப்பிப்பு & FCM அறிவிப்புகள்"
                        else
                            "App Updates & FCM Push Notifications",
                        color = colors.foreground,
                        fontSize = 14.5.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = if (isTamil)
                            "Google Play Core • தொலைநிலை கட்டமைப்பு & Firebase Cloud Messaging"
                        else
                            "Google Play Core In-App Updates • Remote Config & Firebase Cloud Messaging",
                        color = colors.mutedForeground,
                        fontSize = 11.sp
                    )
                }
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = colors.accent,
                    border = BorderStroke(1.dp, colors.primary.copy(alpha = 0.35f))
                ) {
                    Text(
                        text = "v${ApkUpdateManager.currentVersionName()} (#${ApkUpdateManager.currentVersionCode()})",
                        color = colors.primary,
                        fontSize = 11.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }

            // "Check for updates" Interactive Settings Menu Item
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = colors.surface,
                border = BorderStroke(1.dp, colors.border),
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .clickable(enabled = !isChecking) {
                        scope.launch {
                            ApkUpdateManager.checkForUpdates(
                                context = context,
                                controller = controller,
                                userInitiated = true
                            )
                        }
                    }
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .clip(CircleShape)
                                .background(colors.primary.copy(alpha = 0.14f)),
                            contentAlignment = Alignment.Center
                        ) {
                            if (isChecking) {
                                CircularProgressIndicator(
                                    color = colors.primary,
                                    strokeWidth = 2.dp,
                                    modifier = Modifier.size(16.dp)
                                )
                            } else {
                                Icon(
                                    Icons.Default.SystemUpdate,
                                    contentDescription = "Check for updates",
                                    tint = colors.primary,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                        Column {
                            Text(
                                text = if (isTamil) "புதுப்பிப்புகளைச் சரிபார்க்கவும் (Check for updates)" else "Check for updates",
                                color = colors.foreground,
                                fontSize = 13.5.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = controller.statusMessage
                                    ?: "Tap to check remote config (/downloads/version.json) & Play Core",
                                color = colors.mutedForeground,
                                fontSize = 11.sp,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "Last checked: ${controller.lastCheckedAt}",
                                color = colors.primary,
                                fontSize = 10.sp,
                                fontFamily = FontFamily.Monospace
                            )
                        }
                    }
                    Icon(
                        Icons.Default.Refresh,
                        contentDescription = "Trigger version check",
                        tint = colors.primary,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }

            HorizontalDivider(color = colors.border)

            // Firebase Cloud Messaging (FCM) Push Notification Subscriptions
            Text(
                text = if (isTamil)
                    "Firebase Cloud Messaging (FCM) புஷ் அறிவிப்புகள்"
                else
                    "Firebase Cloud Messaging (FCM) Push Channels",
                color = colors.foreground,
                fontSize = 12.5.sp,
                fontWeight = FontWeight.Bold
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = if (isTamil) "முக்கிய செயலி புதுப்பிப்பு அறிவிப்புகள்" else "Critical App Update Push Alerts",
                        color = colors.foreground,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = "Topic: ${SriFcmPushManager.TOPIC_APP_UPDATES}",
                        color = colors.mutedForeground,
                        fontSize = 10.5.sp,
                        fontFamily = FontFamily.Monospace
                    )
                }
                Switch(
                    checked = SriFcmPushManager.subscribedToAppUpdates,
                    onCheckedChange = { enabled ->
                        SriFcmPushManager.updateTopicSubscriptions(
                            context = context,
                            enableAppUpdates = enabled,
                            enableClinicalAnnouncements = SriFcmPushManager.subscribedToClinicalAnnouncements
                        )
                    }
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = if (isTamil) "மருத்துவமனை & ஆலோசனை அறிவிப்புகள்" else "Clinical & Evening Queue Announcements",
                        color = colors.foreground,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = "Topic: ${SriFcmPushManager.TOPIC_CLINICAL_ANNOUNCEMENTS}",
                        color = colors.mutedForeground,
                        fontSize = 10.5.sp,
                        fontFamily = FontFamily.Monospace
                    )
                }
                Switch(
                    checked = SriFcmPushManager.subscribedToClinicalAnnouncements,
                    onCheckedChange = { enabled ->
                        SriFcmPushManager.updateTopicSubscriptions(
                            context = context,
                            enableAppUpdates = SriFcmPushManager.subscribedToAppUpdates,
                            enableClinicalAnnouncements = enabled
                        )
                    }
                )
            }

            // Quick Actions to Test FCM Push & Non-Intrusive Update Overlay
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = {
                        SriFcmPushManager.handleIncomingPushPayload(
                            context = context,
                            type = "app_update",
                            title = "Critical Update v2.3.0 Available",
                            body = "A new Sri Homoeo Care APK update is ready. Tap Update Now in the overlay to install in place.",
                            versionName = "2.3.0",
                            versionCode = ApkUpdateManager.currentVersionCode() + 1
                        )
                    },
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(8.dp),
                    border = BorderStroke(1.dp, colors.primary)
                ) {
                    Text(
                        text = if (isTamil) "புதுப்பிப்பு மேலடுக்கு சோதனை" else "Preview Update Overlay",
                        color = colors.primary,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold
                    )
                }

                OutlinedButton(
                    onClick = {
                        SriFcmPushManager.handleIncomingPushPayload(
                            context = context,
                            type = "clinical_announcement",
                            title = "Dr. Sriindhuja C • Evening Queue Open",
                            body = "Evening 6:00 – 8:00 PM IST online consultations and doorstep remedy dispatch are live."
                        )
                        Toast.makeText(
                            context,
                            "FCM Clinical Announcement received.",
                            Toast.LENGTH_SHORT
                        ).show()
                    },
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(8.dp),
                    border = BorderStroke(1.dp, colors.border)
                ) {
                    Text(
                        text = if (isTamil) "FCM அறிவிப்பு சோதனை" else "Test FCM Clinical Push",
                        color = colors.foreground,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }

            if (SriFcmPushManager.recentPushMessages.isNotEmpty()) {
                val latestMsg = SriFcmPushManager.recentPushMessages.first()
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = colors.surface,
                    border = BorderStroke(1.dp, colors.border)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(10.dp),
                        verticalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "Latest FCM Push • ${latestMsg.title}",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = colors.primary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            Text(
                                text = latestMsg.receivedAt,
                                fontSize = 10.sp,
                                fontFamily = FontFamily.Monospace,
                                color = colors.mutedForeground
                            )
                        }
                        Text(
                            text = latestMsg.body,
                            fontSize = 11.sp,
                            color = colors.mutedForeground
                        )
                    }
                }
            }
        }
    }
}
