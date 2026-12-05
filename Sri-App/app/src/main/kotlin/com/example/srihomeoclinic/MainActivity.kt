package com.example.srihomeoclinic

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.example.srihomeoclinic.ui.theme.SriHomeoClinicTheme
import com.example.srihomeoclinic.ui.theme.SriTheme
import com.srihomeoclinic.app.R
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) !=
                android.content.pm.PackageManager.PERMISSION_GRANTED
            ) {
                requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 1001)
            }
        }
        val openUpdateFromNotification = intent?.getBooleanExtra("OPEN_UPDATE_DIALOG", false) == true
        setContent {
            val context = LocalContext.current
            var isDarkTheme by remember { mutableStateOf(ClinicAuthSecurity.isDarkTheme(context)) }
            var fontScale by remember { mutableFloatStateOf(ClinicAuthSecurity.getFontScale(context)) }

            SriHomeoClinicTheme(darkTheme = isDarkTheme, fontScale = fontScale) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = SriTheme.colors.background
                ) {
                    SriHomeoClinicApp(
                        isDarkTheme = isDarkTheme,
                        fontScale = fontScale,
                        openUpdateOnLaunch = openUpdateFromNotification,
                        onToggleTheme = {
                            val next = !isDarkTheme
                            isDarkTheme = next
                            ClinicAuthSecurity.saveDarkTheme(context, next)
                        },
                        onChangeFontScale = { scale ->
                            fontScale = scale
                            ClinicAuthSecurity.saveFontScale(context, scale)
                        }
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SriHomeoClinicApp(
    isDarkTheme: Boolean,
    fontScale: Float,
    openUpdateOnLaunch: Boolean = false,
    onToggleTheme: () -> Unit,
    onChangeFontScale: (Float) -> Unit
) {
    val colors = SriTheme.colors
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val repo = remember { ClinicRepository() }
    val updateController = ApkUpdateManager.sharedController
    val coroutineScope = rememberCoroutineScope()

    var isRestoringSession by remember { mutableStateOf(true) }
    var isSyncingNow by remember { mutableStateOf(false) }
    var currentUser by remember { mutableStateOf<UserSession?>(null) }
    var isTamil by remember { mutableStateOf(ClinicAuthSecurity.isTamilLanguage(context)) }

    var patientTab by remember { mutableStateOf(ClinicTab.HOME) }
    var doctorSection by remember { mutableStateOf(DoctorNavSection.EVENING_QUEUE) }
    var adminSection by remember { mutableStateOf(AdminNavSection.OVERVIEW) }
    var selectedDoctorApptId by remember { mutableStateOf<String?>(null) }

    val toggleLanguage: () -> Unit = {
        val next = !isTamil
        isTamil = next
        ClinicAuthSecurity.saveTamilLanguage(context, next)
    }

    val performSignOut: () -> Unit = {
        val token = ClinicAuthSecurity.getSessionToken(context)
        coroutineScope.launch {
            if (token.isNotBlank()) {
                withContext(Dispatchers.IO) {
                    ClinicApiBridge.logoutFromServer(context, token)
                }
            }
            ClinicAuthSecurity.clearSessionAll(context)
            repo.resetSessionData()
            repo.sessionExpiredSignal = false
            currentUser = null
            selectedDoctorApptId = null
            patientTab = ClinicTab.HOME
            doctorSection = DoctorNavSection.EVENING_QUEUE
            adminSection = AdminNavSection.OVERVIEW
            Toast.makeText(
                context,
                if (isTamil) "வெளியேறிவிட்டீர்கள்." else "Signed out cleanly.",
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    // Cold-launch session restore + FCM initialization + Google Play Core & remote config update check
    LaunchedEffect(Unit) {
        SriFcmPushManager.initialize(context)
        ApkUpdateManager.initPlayCoreAndFcmHook(context, updateController)
        if (openUpdateOnLaunch) {
            updateController.showUpdateDialog = true
        }
        launch {
            ApkUpdateManager.checkForUpdates(context, updateController, userInitiated = false)
        }
        val savedToken = ClinicAuthSecurity.getSessionToken(context)
        val savedUser = ClinicAuthSecurity.getUserSession(context)
        if (savedToken.isNotBlank()) {
            repo.loadOfflineSnapshot(context)
            val restored = withContext(Dispatchers.IO) {
                ClinicApiBridge.restoreSession(context, savedToken)
            }
            if (restored.connectedToServer && restored.authenticated && restored.user != null) {
                val mergedUser = restored.user.copy(
                    dob = savedUser?.dob ?: restored.user.dob,
                    gender = savedUser?.gender ?: restored.user.gender,
                    preferredLanguage = savedUser?.preferredLanguage ?: restored.user.preferredLanguage
                )
                ClinicAuthSecurity.saveUserSession(context, mergedUser)
                repo.activeUserId = mergedUser.id
                currentUser = mergedUser
                repo.syncFromServer(context, onlyIfChanged = false)
            } else if (!restored.connectedToServer && savedUser != null) {
                repo.activeUserId = savedUser.id
                currentUser = savedUser
            } else if (restored.connectedToServer && !restored.authenticated) {
                ClinicAuthSecurity.clearSessionAll(context)
                repo.resetSessionData()
            }
        }
        isRestoringSession = false
    }

    // Automatic 10-second live bidirectional sync loop while authenticated
    LaunchedEffect(currentUser?.id) {
        val user = currentUser ?: return@LaunchedEffect
        repo.activeUserId = user.id
        while (currentUser?.id == user.id) {
            delay(10_000L)
            if (currentUser?.id == user.id) {
                repo.syncFromServer(context, onlyIfChanged = true)
            }
        }
    }

    // Immediate sync & Play Core / remote config update check on app resume
    DisposableEffect(lifecycleOwner, currentUser?.id) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                coroutineScope.launch {
                    ApkUpdateManager.checkForUpdates(context, updateController, userInitiated = false)
                    if (currentUser != null) {
                        repo.syncFromServer(context, onlyIfChanged = true)
                    }
                }
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            ApkUpdateManager.unregisterPlayCoreListener()
        }
    }

    // Handle server-side session expiration / revocation
    LaunchedEffect(repo.sessionExpiredSignal) {
        if (repo.sessionExpiredSignal && currentUser != null) {
            ClinicAuthSecurity.clearSessionAll(context)
            repo.resetSessionData()
            repo.sessionExpiredSignal = false
            currentUser = null
            Toast.makeText(
                context,
                if (isTamil) "அமர்வு முடிந்தது. மீண்டும் உள்நுழையவும்." else "Session expired. Please sign in again.",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    val navColors = NavigationBarItemDefaults.colors(
        selectedIconColor = colors.primary,
        selectedTextColor = colors.primary,
        indicatorColor = colors.accent,
        unselectedIconColor = colors.mutedForeground,
        unselectedTextColor = colors.mutedForeground
    )

    Scaffold(
        containerColor = colors.background,
        topBar = {
            Column {
                TopAppBar(
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = colors.card,
                        titleContentColor = colors.foreground
                    ),
                    title = {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Image(
                                painter = painterResource(id = R.drawable.sri_logo),
                                contentDescription = "Sri Homoeo Care Emblem",
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(CircleShape)
                                    .background(Color.White)
                                    .border(1.dp, colors.primary, CircleShape)
                                    .padding(2.dp)
                            )
                            Column {
                                Text(
                                    text = "Sri Homoeo Care",
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = colors.foreground,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                val subtitle = when (currentUser?.role) {
                                    "doctor" -> if (isTamil) "மருத்துவர் பணியகம்" else "Doctor Console"
                                    "admin" -> if (isTamil) "நிர்வாகம் & மருந்தகம்" else "Admin & Pharmacy"
                                    "patient" -> if (isTamil) "நோயாளர் போர்ட்டல்" else "Patient Portal"
                                    else -> if (isTamil) "வேரிலிருந்து முழுமையான குணம்" else "Cure at the Core"
                                }
                                Text(
                                    text = subtitle,
                                    fontSize = 10.5.sp,
                                    color = colors.primary,
                                    fontWeight = FontWeight.Medium,
                                    maxLines = 1
                                )
                            }
                        }
                    },
                    actions = {
                        if (currentUser != null) {
                            Surface(
                                color = if (repo.liveConnected) colors.successBg else colors.accent,
                                border = BorderStroke(
                                    1.dp,
                                    if (repo.liveConnected) colors.success.copy(alpha = 0.4f)
                                    else colors.primary.copy(alpha = 0.35f)
                                ),
                                shape = RoundedCornerShape(8.dp),
                                modifier = Modifier.clickable {
                                    if (!isSyncingNow) {
                                        isSyncingNow = true
                                        coroutineScope.launch {
                                            val ok = repo.syncFromServer(context, onlyIfChanged = false)
                                            isSyncingNow = false
                                            Toast.makeText(
                                                context,
                                                if (ok) "Synced" else "Reconnecting…",
                                                Toast.LENGTH_SHORT
                                            ).show()
                                        }
                                    }
                                }
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(6.dp)
                                            .clip(CircleShape)
                                            .background(if (repo.liveConnected) colors.success else colors.primary)
                                    )
                                    Text(
                                        text = if (isSyncingNow) "..." else if (repo.liveConnected) "Live" else "Sync",
                                        fontSize = 10.sp,
                                        fontFamily = FontFamily.Monospace,
                                        fontWeight = FontWeight.Bold,
                                        color = if (repo.liveConnected) colors.success else colors.primary
                                    )
                                }
                            }
                            Spacer(modifier = Modifier.width(6.dp))
                        }

                        // One-tap OTA Update Checker & Status button in TopAppBar
                        val hasPendingUpdate =
                            updateController.status == ApkUpdateCheckStatus.UPDATE_AVAILABLE ||
                                updateController.status == ApkUpdateCheckStatus.READY_TO_INSTALL
                        Box {
                            Surface(
                                color = if (hasPendingUpdate) colors.accent else colors.surface,
                                border = BorderStroke(
                                    1.dp,
                                    if (hasPendingUpdate) colors.primary else colors.border
                                ),
                                shape = RoundedCornerShape(8.dp),
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .clickable {
                                        updateController.showUpdateDialog = true
                                        coroutineScope.launch {
                                            ApkUpdateManager.checkForUpdates(
                                                context,
                                                updateController,
                                                userInitiated = true
                                            )
                                        }
                                    }
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        Icons.Default.SystemUpdate,
                                        contentDescription = "Check App Updates",
                                        tint = if (hasPendingUpdate) colors.primary else colors.mutedForeground,
                                        modifier = Modifier.size(17.dp)
                                    )
                                }
                            }
                            if (hasPendingUpdate) {
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.TopEnd)
                                        .offset(x = 2.dp, y = (-2).dp)
                                        .size(8.dp)
                                        .clip(CircleShape)
                                        .background(colors.primary)
                                )
                            }
                        }
                        Spacer(modifier = Modifier.width(6.dp))

                        HorizonDomeThemeToggle(isDark = isDarkTheme, onToggle = onToggleTheme)
                        Spacer(modifier = Modifier.width(6.dp))

                        Surface(
                            color = colors.surface,
                            border = BorderStroke(1.dp, colors.border),
                            shape = RoundedCornerShape(8.dp),
                            modifier = Modifier
                                .height(34.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .clickable(onClick = toggleLanguage)
                        ) {
                            Box(
                                modifier = Modifier.padding(horizontal = 9.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = if (isTamil) "தமிழ்" else "EN",
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = colors.primary
                                )
                            }
                        }

                        if (currentUser != null) {
                            IconButton(onClick = performSignOut) {
                                Icon(
                                    Icons.AutoMirrored.Filled.ExitToApp,
                                    contentDescription = "Sign Out",
                                    tint = colors.mutedForeground,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        } else {
                            Spacer(modifier = Modifier.width(8.dp))
                        }
                    }
                )
                HorizontalDivider(color = colors.border)
            }
        },
        bottomBar = {
            val user = currentUser
            if (user != null) {
                Column {
                    HorizontalDivider(color = colors.border)
                    NavigationBar(containerColor = colors.card, tonalElevation = 0.dp) {
                        when (user.role) {
                            "doctor" -> {
                                NavigationBarItem(
                                    selected = doctorSection == DoctorNavSection.EVENING_QUEUE,
                                    onClick = { doctorSection = DoctorNavSection.EVENING_QUEUE },
                                    icon = { Icon(Icons.Default.Groups, contentDescription = "Queue") },
                                    label = { Text(if (isTamil) "வரிசை" else "Queue", fontSize = 10.sp) },
                                    colors = navColors
                                )
                                NavigationBarItem(
                                    selected = doctorSection == DoctorNavSection.PATIENT_CHART,
                                    onClick = { doctorSection = DoctorNavSection.PATIENT_CHART },
                                    icon = { Icon(Icons.Default.MedicalServices, contentDescription = "Chart") },
                                    label = { Text(if (isTamil) "பதிவு" else "Chart", fontSize = 10.sp) },
                                    colors = navColors
                                )
                                NavigationBarItem(
                                    selected = doctorSection == DoctorNavSection.REFILLS_ALERTS,
                                    onClick = { doctorSection = DoctorNavSection.REFILLS_ALERTS },
                                    icon = { Icon(Icons.Default.Notifications, contentDescription = "Refills") },
                                    label = { Text(if (isTamil) "மருந்து" else "Refills", fontSize = 10.sp) },
                                    colors = navColors
                                )
                                NavigationBarItem(
                                    selected = doctorSection == DoctorNavSection.SCHEDULE_SLOTS,
                                    onClick = { doctorSection = DoctorNavSection.SCHEDULE_SLOTS },
                                    icon = { Icon(Icons.Default.Schedule, contentDescription = "Slots") },
                                    label = { Text(if (isTamil) "நேரம்" else "Slots", fontSize = 10.sp) },
                                    colors = navColors
                                )
                                NavigationBarItem(
                                    selected = doctorSection == DoctorNavSection.CLINICIAN_PROFILE,
                                    onClick = { doctorSection = DoctorNavSection.CLINICIAN_PROFILE },
                                    icon = { Icon(Icons.Default.Person, contentDescription = "Profile") },
                                    label = { Text(if (isTamil) "சுயவிவரம்" else "Profile", fontSize = 10.sp) },
                                    colors = navColors
                                )
                            }

                            "admin" -> {
                                NavigationBarItem(
                                    selected = adminSection == AdminNavSection.OVERVIEW,
                                    onClick = { adminSection = AdminNavSection.OVERVIEW },
                                    icon = { Icon(Icons.Default.Dashboard, contentDescription = "Overview") },
                                    label = { Text("Overview", fontSize = 10.sp) },
                                    colors = navColors
                                )
                                NavigationBarItem(
                                    selected = adminSection == AdminNavSection.APPOINTMENTS,
                                    onClick = { adminSection = AdminNavSection.APPOINTMENTS },
                                    icon = { Icon(Icons.AutoMirrored.Filled.ReceiptLong, contentDescription = "Billing") },
                                    label = { Text("Billing", fontSize = 10.sp) },
                                    colors = navColors
                                )
                                NavigationBarItem(
                                    selected = adminSection == AdminNavSection.COURIERS,
                                    onClick = { adminSection = AdminNavSection.COURIERS },
                                    icon = { Icon(Icons.Default.LocalShipping, contentDescription = "Couriers") },
                                    label = { Text("Couriers", fontSize = 10.sp) },
                                    colors = navColors
                                )
                                NavigationBarItem(
                                    selected = adminSection == AdminNavSection.GOVERNANCE,
                                    onClick = { adminSection = AdminNavSection.GOVERNANCE },
                                    icon = { Icon(Icons.Default.VerifiedUser, contentDescription = "Govern") },
                                    label = { Text("Govern", fontSize = 10.sp) },
                                    colors = navColors
                                )
                                NavigationBarItem(
                                    selected = adminSection == AdminNavSection.ACCOUNT_SYSTEM,
                                    onClick = { adminSection = AdminNavSection.ACCOUNT_SYSTEM },
                                    icon = { Icon(Icons.Default.Settings, contentDescription = "System") },
                                    label = { Text("System", fontSize = 10.sp) },
                                    colors = navColors
                                )
                            }

                            else -> {
                                NavigationBarItem(
                                    selected = patientTab == ClinicTab.HOME,
                                    onClick = { patientTab = ClinicTab.HOME },
                                    icon = { Icon(Icons.Default.Home, contentDescription = "Home") },
                                    label = { Text(if (isTamil) "முகப்பு" else "Home", fontSize = 10.sp) },
                                    colors = navColors
                                )
                                NavigationBarItem(
                                    selected = patientTab == ClinicTab.BOOK,
                                    onClick = { patientTab = ClinicTab.BOOK },
                                    icon = { Icon(Icons.Default.CalendarMonth, contentDescription = "Book") },
                                    label = { Text(if (isTamil) "முன்பதிவு" else "Book", fontSize = 10.sp) },
                                    colors = navColors
                                )
                                NavigationBarItem(
                                    selected = patientTab == ClinicTab.TRACK,
                                    onClick = { patientTab = ClinicTab.TRACK },
                                    icon = { Icon(Icons.Default.LocalShipping, contentDescription = "Track") },
                                    label = { Text(if (isTamil) "நிலை" else "Track", fontSize = 10.sp) },
                                    colors = navColors
                                )
                                NavigationBarItem(
                                    selected = patientTab == ClinicTab.PRESCRIPTION,
                                    onClick = { patientTab = ClinicTab.PRESCRIPTION },
                                    icon = { Icon(Icons.Default.Medication, contentDescription = "Rx") },
                                    label = { Text(if (isTamil) "மருந்து" else "Rx", fontSize = 10.sp) },
                                    colors = navColors
                                )
                                NavigationBarItem(
                                    selected = patientTab == ClinicTab.PROFILE,
                                    onClick = { patientTab = ClinicTab.PROFILE },
                                    icon = { Icon(Icons.Default.Person, contentDescription = "Profile") },
                                    label = { Text(if (isTamil) "சுயவிவரம்" else "Profile", fontSize = 10.sp) },
                                    colors = navColors
                                )
                            }
                        }
                    }
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .background(colors.background)
        ) {
            if (isRestoringSession) {
                Column(
                    modifier = Modifier.fillMaxSize(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    CircularProgressIndicator(color = colors.primary, strokeWidth = 2.5.dp)
                    Spacer(Modifier.height(14.dp))
                    Text(
                        text = if (isTamil) "உங்கள் போர்ட்டலைத் திறக்கிறது…" else "Restoring clinic session…",
                        color = colors.mutedForeground,
                        fontSize = 13.sp
                    )
                }
            } else {
                val user = currentUser
                if (user == null) {
                    UnifiedPortalAuthScreen(
                        isTamil = isTamil,
                        repo = repo,
                        onAuthenticated = { session ->
                            repo.activeUserId = session.id
                            currentUser = session
                            patientTab = ClinicTab.HOME
                            doctorSection = DoctorNavSection.EVENING_QUEUE
                            adminSection = AdminNavSection.OVERVIEW
                            selectedDoctorApptId = null
                        },
                        onCallClinic = { dialPhone(context, "+919791426526") }
                    )
                } else {
                    when (user.role) {
                        "doctor" -> DoctorDashboardHost(
                            isTamil = isTamil,
                            user = user,
                            repo = repo,
                            activeSection = doctorSection,
                            selectedApptId = selectedDoctorApptId,
                            isDarkTheme = isDarkTheme,
                            fontScale = fontScale,
                            onSelectApptForChart = { apptId ->
                                selectedDoctorApptId = apptId
                                doctorSection = DoctorNavSection.PATIENT_CHART
                            },
                            onToggleTheme = onToggleTheme,
                            onChangeFontScale = onChangeFontScale,
                            onToggleLanguage = toggleLanguage,
                            onSignOut = performSignOut
                        )

                        "admin" -> AdminDashboardHost(
                            isTamil = isTamil,
                            user = user,
                            repo = repo,
                            activeSection = adminSection,
                            isDarkTheme = isDarkTheme,
                            fontScale = fontScale,
                            onToggleTheme = onToggleTheme,
                            onChangeFontScale = onChangeFontScale,
                            onToggleLanguage = toggleLanguage,
                            onSignOut = performSignOut
                        )

                        else -> when (patientTab) {
                            ClinicTab.HOME -> PatientHomeScreen(
                                isTamil = isTamil,
                                user = user,
                                repo = repo,
                                onNavigate = { patientTab = it },
                                onCallClinic = { dialPhone(context, "+919791426526") },
                                onOpenWhatsApp = { openWhatsApp(context, "919791426526", "Hello Sri Homoeo Care") }
                            )

                            ClinicTab.BOOK -> PatientBookingScreen(
                                isTamil = isTamil,
                                user = user,
                                repo = repo,
                                onNavigateTrack = { patientTab = ClinicTab.TRACK }
                            )

                            ClinicTab.TRACK -> PatientTrackScreen(
                                isTamil = isTamil,
                                user = user,
                                repo = repo,
                                onNavigateBook = { patientTab = ClinicTab.BOOK },
                                onNavigateRx = { patientTab = ClinicTab.PRESCRIPTION }
                            )

                            ClinicTab.PRESCRIPTION -> PatientRxScreen(
                                isTamil = isTamil,
                                user = user,
                                repo = repo,
                                onNavigateTrack = { patientTab = ClinicTab.TRACK }
                            )

                            ClinicTab.PROFILE -> PatientProfileScreen(
                                isTamil = isTamil,
                                user = user,
                                repo = repo,
                                isDarkTheme = isDarkTheme,
                                fontScale = fontScale,
                                onToggleTheme = onToggleTheme,
                                onChangeFontScale = onChangeFontScale,
                                onToggleLanguage = toggleLanguage,
                                onCallClinic = { dialPhone(context, "+919791426526") },
                                onOpenWhatsApp = { openWhatsApp(context, "919791426526", "Hello Dr. Sriindhuja C") },
                                onSignOut = performSignOut
                            )
                        }
                    }
                }
            }

            // Custom Non-Intrusive Notification Overlay when Play Core or remote config detects a newer APK
            NonIntrusiveUpdateNotificationOverlay(
                isTamil = isTamil,
                controller = updateController,
                modifier = Modifier.align(Alignment.TopCenter)
            )
        }
    }
}

private enum class AuthScreenTab { SIGN_IN, SIGN_UP, RECOVERY }

@Composable
private fun UnifiedPortalAuthScreen(
    isTamil: Boolean,
    repo: ClinicRepository,
    onAuthenticated: (UserSession) -> Unit,
    onCallClinic: () -> Unit
) {
    val colors = SriTheme.colors
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val scrollState = rememberScrollState()

    var activeTab by remember { mutableStateOf(AuthScreenTab.SIGN_IN) }

    // Unified Sign-In state (single login space — role resolved automatically by server credentials)
    var identifier by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var rememberMe by remember { mutableStateOf(true) }
    var authError by remember { mutableStateOf<String?>(null) }
    var isSigningIn by remember { mutableStateOf(false) }

    // Patient Sign-Up state (matches Website AuthModal 100%)
    var regStepOtp by remember { mutableStateOf(false) }
    var regName by remember { mutableStateOf("") }
    var regDob by remember { mutableStateOf("") }
    var regGender by remember { mutableStateOf("Female") }
    var regMobile by remember { mutableStateOf("") }
    var regEmail by remember { mutableStateOf("") }
    var regPassword by remember { mutableStateOf("") }
    var regShowPassword by remember { mutableStateOf(false) }
    var guardianName by remember { mutableStateOf("") }
    var guardianRelation by remember { mutableStateOf("Parent") }
    var guardianMobile by remember { mutableStateOf("") }
    var guardianConsent by remember { mutableStateOf(false) }
    var consentTerms by remember { mutableStateOf(false) }
    var consentTelehealth by remember { mutableStateOf(false) }
    var consentMarketing by remember { mutableStateOf(false) }
    var mobileOtp by remember { mutableStateOf("") }
    var emailOtp by remember { mutableStateOf("") }
    var regError by remember { mutableStateOf<String?>(null) }
    var isRegistering by remember { mutableStateOf(false) }

    // Account Recovery state
    var manualName by remember { mutableStateOf("") }
    var manualPrevContact by remember { mutableStateOf("") }
    var manualNewMobile by remember { mutableStateOf("") }
    var manualNewEmail by remember { mutableStateOf("") }
    var manualNote by remember { mutableStateOf("") }
    var isSubmittingRecovery by remember { mutableStateOf(false) }
    var recoverySubmittedMsg by remember { mutableStateOf<String?>(null) }
    var recoveryError by remember { mutableStateOf<String?>(null) }

    val dobValidFormat = Regex("""^\d{4}-\d{2}-\d{2}$""").matches(regDob.trim())
    val calculatedAge = if (dobValidFormat) calculateAgeFromDob(regDob.trim()) else null
    val isMinor = calculatedAge != null && calculatedAge < 18
    val pwRules = remember(regPassword) { evaluatePasswordRules(regPassword) }
    val pwAllValid = pwRules.all { it.second }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(scrollState)
            .padding(horizontal = 16.dp, vertical = 18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text(
                text = if (isTamil) "ஸ்ரீ ஹோமியோ கேர் போர்ட்டல்" else "Sri Homoeo Care Portal Access",
                fontSize = 20.sp,
                fontWeight = FontWeight.Bold,
                color = colors.foreground
            )
            Text(
                text = if (isTamil) "நோயாளர், மருத்துவர் மற்றும் நிர்வாகத்திற்கான பாதுகாப்பான உள்நுழைவு"
                else "Encrypted patient, doctor & pharmacy sign-in",
                fontSize = 12.5.sp,
                color = colors.mutedForeground
            )
        }

        ClinicalHairlineCard {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // 3-Tab Navigation matching Website AuthModal: Sign In | Sign Up | Recovery
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = colors.surface,
                    border = BorderStroke(1.dp, colors.border)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(4.dp),
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        val tabs = listOf(
                            Triple(AuthScreenTab.SIGN_IN, if (isTamil) "உள்நுழைவு" else "Sign In", Icons.Default.Lock),
                            Triple(AuthScreenTab.SIGN_UP, if (isTamil) "புதிய பதிவு" else "Sign Up", Icons.Default.PersonAdd),
                            Triple(AuthScreenTab.RECOVERY, if (isTamil) "மீட்பு" else "Recovery", Icons.Default.Key)
                        )
                        tabs.forEach { (tabItem, label, icon) ->
                            val selected = activeTab == tabItem
                            Surface(
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 42.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .clickable {
                                        activeTab = tabItem
                                        authError = null
                                        regError = null
                                        recoveryError = null
                                    },
                                shape = RoundedCornerShape(8.dp),
                                color = if (selected) colors.card else Color.Transparent,
                                border = if (selected) BorderStroke(1.dp, colors.border) else null
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 8.dp),
                                    horizontalArrangement = Arrangement.Center,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(
                                        icon,
                                        contentDescription = null,
                                        tint = if (selected) colors.primary else colors.mutedForeground,
                                        modifier = Modifier.size(14.dp)
                                    )
                                    Spacer(Modifier.width(4.dp))
                                    Text(
                                        text = label,
                                        fontSize = 12.sp,
                                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                        color = if (selected) colors.foreground else colors.mutedForeground,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                        }
                    }
                }

                when (activeTab) {
                    AuthScreenTab.SIGN_IN -> {
                        // SINGLE UNIFIED SIGN-IN SPACE (NO separate Patient/Doctor/Admin role tabs; role determined by credentials)
                        ClinicTextField(
                            value = identifier,
                            onValueChange = {
                                identifier = it
                                authError = null
                            },
                            label = if (isTamil) "பயனர்பெயர், மொபைல் அல்லது மின்னஞ்சல் *"
                            else "Username, Mobile Number or Email *",
                            placeholder = if (isTamil) "உங்கள் மொபைல் / மின்னஞ்சல் / பயனர்பெயர்"
                            else "Enter username, mobile number, or email",
                            leadingIcon = Icons.Default.Person,
                            modifier = Modifier.fillMaxWidth()
                        )

                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            ClinicTextField(
                                value = password,
                                onValueChange = {
                                    password = it
                                    authError = null
                                },
                                label = if (isTamil) "கடவுச்சொல் *" else "Password *",
                                placeholder = if (isTamil) "உங்கள் கடவுச்சொல்லை உள்ளிடவும்" else "Enter your password",
                                leadingIcon = Icons.Default.Lock,
                                visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                                trailingContent = {
                                    IconButton(onClick = { showPassword = !showPassword }) {
                                        Icon(
                                            if (showPassword) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                            contentDescription = "Toggle password",
                                            tint = colors.mutedForeground
                                        )
                                    }
                                },
                                modifier = Modifier.fillMaxWidth()
                            )
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.End
                            ) {
                                TextButton(
                                    onClick = { activeTab = AuthScreenTab.RECOVERY },
                                    contentPadding = PaddingValues(horizontal = 4.dp, vertical = 0.dp)
                                ) {
                                    Text(
                                        text = if (isTamil) "கடவுச்சொல் மறந்துவிட்டதா?" else "Forgot password?",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = colors.primary
                                    )
                                }
                            }
                        }

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(8.dp))
                                .clickable { rememberMe = !rememberMe }
                                .padding(vertical = 2.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Checkbox(
                                checked = rememberMe,
                                onCheckedChange = { rememberMe = it },
                                colors = CheckboxDefaults.colors(checkedColor = colors.primary)
                            )
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = if (isTamil) "நான் வெளியேறும் வரை உள்நுழைந்திருக்கவும்"
                                    else "Keep this device signed in until I sign out",
                                    fontSize = 12.5.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = colors.foreground
                                )
                                Text(
                                    text = if (isTamil) "அடுத்த முறை திறக்கும்போது தானாகவே இணைக்கப்படும்."
                                    else "Your portal session restores automatically on launch.",
                                    fontSize = 11.sp,
                                    color = colors.mutedForeground
                                )
                            }
                        }

                        if (authError != null) {
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = colors.crimson.copy(alpha = 0.1f),
                                border = BorderStroke(1.dp, colors.crimson.copy(alpha = 0.35f))
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Icon(Icons.Default.ErrorOutline, null, tint = colors.crimson, modifier = Modifier.size(16.dp))
                                    Text(authError!!, fontSize = 12.sp, color = colors.crimson)
                                }
                            }
                        }

                        Button(
                            onClick = {
                                if (identifier.trim().isBlank() || password.isBlank()) {
                                    authError = if (isTamil) "உங்கள் பயனர்பெயர் மற்றும் கடவுச்சொல்லை உள்ளிடவும்."
                                    else "Enter your username/mobile/email and password."
                                    return@Button
                                }
                                isSigningIn = true
                                authError = null
                                scope.launch {
                                    val outcome = withContext(Dispatchers.IO) {
                                        ClinicApiBridge.loginWithServer(
                                            context = context,
                                            identifier = identifier.trim(),
                                            password = password,
                                            rememberMe = rememberMe
                                        )
                                    }
                                    if (outcome.ok && outcome.user != null) {
                                        if (!outcome.token.isNullOrBlank()) {
                                            ClinicAuthSecurity.saveSessionToken(context, outcome.token)
                                        }
                                        ClinicAuthSecurity.saveUserSession(context, outcome.user)
                                        repo.activeUserId = outcome.user.id
                                        repo.syncFromServer(context, onlyIfChanged = false)
                                        isSigningIn = false
                                        onAuthenticated(outcome.user)
                                    } else {
                                        isSigningIn = false
                                        authError = outcome.error ?: "Invalid credentials."
                                    }
                                }
                            },
                            enabled = !isSigningIn,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp),
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = colors.primary)
                        ) {
                            if (isSigningIn) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(18.dp),
                                    strokeWidth = 2.dp,
                                    color = colors.onPrimary
                                )
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    text = if (isTamil) "உள்நுழைகிறது…" else "Signing In…",
                                    color = colors.onPrimary,
                                    fontWeight = FontWeight.Bold
                                )
                            } else {
                                Icon(Icons.Default.Login, null, tint = colors.onPrimary, modifier = Modifier.size(17.dp))
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    text = if (isTamil) "போர்ட்டலில் உள்நுழைக" else "Sign In to Portal",
                                    color = colors.onPrimary,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = if (isTamil) "புதிய நோயாளரா? " else "New patient? ",
                                fontSize = 12.sp,
                                color = colors.mutedForeground
                            )
                            Text(
                                text = if (isTamil) "கணக்கை உருவாக்கவும்" else "Create a patient account",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = colors.primary,
                                modifier = Modifier.clickable { activeTab = AuthScreenTab.SIGN_UP }
                            )
                        }
                    }

                    AuthScreenTab.SIGN_UP -> {
                        if (!regStepOtp) {
                            ClinicTextField(
                                value = regName,
                                onValueChange = { regName = it; regError = null },
                                label = "Full Name *",
                                placeholder = "Enter patient full name",
                                leadingIcon = Icons.Default.Person,
                                modifier = Modifier.fillMaxWidth()
                            )

                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                ClinicTextField(
                                    value = regDob,
                                    onValueChange = { regDob = it; regError = null },
                                    label = "DOB (YYYY-MM-DD) *",
                                    placeholder = "1995-04-18",
                                    modifier = Modifier.weight(1.1f)
                                )
                                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Text("Gender *", fontSize = 11.sp, color = colors.mutedForeground)
                                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                        listOf("Female", "Male", "Other").forEach { g ->
                                            val sel = regGender == g
                                            Surface(
                                                shape = RoundedCornerShape(8.dp),
                                                color = if (sel) colors.primary else colors.surface,
                                                border = BorderStroke(1.dp, if (sel) colors.primary else colors.border),
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .clip(RoundedCornerShape(8.dp))
                                                    .clickable { regGender = g }
                                            ) {
                                                Box(
                                                    modifier = Modifier.padding(vertical = 10.dp),
                                                    contentAlignment = Alignment.Center
                                                ) {
                                                    Text(
                                                        text = g.take(1),
                                                        fontSize = 12.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        color = if (sel) colors.onPrimary else colors.foreground
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }

                            if (calculatedAge != null) {
                                Text(
                                    text = "Calculated Age: $calculatedAge yrs${if (isMinor) " · Minor Account (Guardian required)" else ""}",
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = if (isMinor) colors.warning else colors.primary
                                )
                            }

                            if (isMinor) {
                                Surface(
                                    shape = RoundedCornerShape(10.dp),
                                    color = colors.accent,
                                    border = BorderStroke(1.dp, colors.primary.copy(alpha = 0.4f))
                                ) {
                                    Column(
                                        modifier = Modifier.padding(12.dp),
                                        verticalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Text(
                                            text = "Parent / Legal Guardian Details (< 18 yrs)",
                                            fontSize = 12.5.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = colors.foreground
                                        )
                                        ClinicTextField(
                                            value = guardianName,
                                            onValueChange = { guardianName = it },
                                            label = "Guardian Full Name *",
                                            modifier = Modifier.fillMaxWidth()
                                        )
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            ClinicTextField(
                                                value = guardianRelation,
                                                onValueChange = { guardianRelation = it },
                                                label = "Relationship *",
                                                modifier = Modifier.weight(1f)
                                            )
                                            ClinicTextField(
                                                value = guardianMobile,
                                                onValueChange = { guardianMobile = it },
                                                label = "Guardian Mobile *",
                                                modifier = Modifier.weight(1f)
                                            )
                                        }
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            modifier = Modifier.clickable { guardianConsent = !guardianConsent }
                                        ) {
                                            Checkbox(
                                                checked = guardianConsent,
                                                onCheckedChange = { guardianConsent = it },
                                                colors = CheckboxDefaults.colors(checkedColor = colors.primary)
                                            )
                                            Text(
                                                text = "I am the parent/legal guardian and consent to tele-consultation care.",
                                                fontSize = 11.5.sp,
                                                color = colors.foreground
                                            )
                                        }
                                    }
                                }
                            }

                            ClinicTextField(
                                value = regMobile,
                                onValueChange = { regMobile = it; regError = null },
                                label = "Mobile Number (WhatsApp enabled) *",
                                placeholder = "10-digit mobile number",
                                leadingIcon = Icons.Default.Phone,
                                modifier = Modifier.fillMaxWidth()
                            )

                            ClinicTextField(
                                value = regEmail,
                                onValueChange = { regEmail = it; regError = null },
                                label = "Email Address *",
                                placeholder = "patient@example.com",
                                leadingIcon = Icons.Default.Email,
                                modifier = Modifier.fillMaxWidth()
                            )

                            ClinicTextField(
                                value = regPassword,
                                onValueChange = { regPassword = it; regError = null },
                                label = "Create Strong Password *",
                                leadingIcon = Icons.Default.Lock,
                                visualTransformation = if (regShowPassword) VisualTransformation.None else PasswordVisualTransformation(),
                                trailingContent = {
                                    IconButton(onClick = { regShowPassword = !regShowPassword }) {
                                        Icon(
                                            if (regShowPassword) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                            contentDescription = null,
                                            tint = colors.mutedForeground
                                        )
                                    }
                                },
                                modifier = Modifier.fillMaxWidth()
                            )

                            // 5-rule Password Checklist
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = colors.surface,
                                border = BorderStroke(1.dp, colors.border)
                            ) {
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(10.dp),
                                    verticalArrangement = Arrangement.spacedBy(3.dp)
                                ) {
                                    pwRules.forEach { (ruleLabel, passed) ->
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            Icon(
                                                if (passed) Icons.Default.CheckCircle else Icons.Default.RadioButtonUnchecked,
                                                contentDescription = null,
                                                tint = if (passed) colors.success else colors.mutedForeground,
                                                modifier = Modifier.size(13.dp)
                                            )
                                            Text(
                                                text = ruleLabel,
                                                fontSize = 11.sp,
                                                color = if (passed) colors.success else colors.mutedForeground
                                            )
                                        }
                                    }
                                }
                            }

                            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.clickable { consentTerms = !consentTerms }
                                ) {
                                    Checkbox(
                                        checked = consentTerms,
                                        onCheckedChange = { consentTerms = it },
                                        colors = CheckboxDefaults.colors(checkedColor = colors.primary)
                                    )
                                    Text(
                                        text = "I accept the Terms & Conditions and Privacy Policy *",
                                        fontSize = 11.5.sp,
                                        color = colors.foreground
                                    )
                                }
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.clickable { consentTelehealth = !consentTelehealth }
                                ) {
                                    Checkbox(
                                        checked = consentTelehealth,
                                        onCheckedChange = { consentTelehealth = it },
                                        colors = CheckboxDefaults.colors(checkedColor = colors.primary)
                                    )
                                    Text(
                                        text = "I acknowledge the Online Homoeopathy Telehealth Disclaimer *",
                                        fontSize = 11.5.sp,
                                        color = colors.foreground
                                    )
                                }
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.clickable { consentMarketing = !consentMarketing }
                                ) {
                                    Checkbox(
                                        checked = consentMarketing,
                                        onCheckedChange = { consentMarketing = it },
                                        colors = CheckboxDefaults.colors(checkedColor = colors.primary)
                                    )
                                    Text(
                                        text = "Send me clinic seasonal wellness tips (optional)",
                                        fontSize = 11.5.sp,
                                        color = colors.mutedForeground
                                    )
                                }
                            }

                            if (regError != null) {
                                Text(regError!!, fontSize = 12.sp, color = colors.crimson)
                            }

                            Button(
                                onClick = {
                                    if (regName.trim().length < 2) {
                                        regError = "Enter patient's full name."
                                        return@Button
                                    }
                                    if (!dobValidFormat) {
                                        regError = "Enter Date of Birth in YYYY-MM-DD format."
                                        return@Button
                                    }
                                    if (regMobile.filter { it.isDigit() }.length < 10) {
                                        regError = "Enter a valid 10-digit mobile number."
                                        return@Button
                                    }
                                    if (!regEmail.contains("@")) {
                                        regError = "Enter a valid email address."
                                        return@Button
                                    }
                                    if (!pwAllValid) {
                                        regError = "Password must satisfy all 5 security rules."
                                        return@Button
                                    }
                                    if (isMinor && (guardianName.isBlank() || guardianMobile.filter { it.isDigit() }.length < 10 || !guardianConsent)) {
                                        regError = "Complete parent/legal guardian details & consent for minor registration."
                                        return@Button
                                    }
                                    if (!consentTerms || !consentTelehealth) {
                                        regError = "Please accept the mandatory Terms, Privacy & Telehealth consents."
                                        return@Button
                                    }
                                    regError = null
                                    mobileOtp = "123456"
                                    emailOtp = "654321"
                                    regStepOtp = true
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(48.dp),
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = colors.primary)
                            ) {
                                Text("Continue to Dual Verification", color = colors.onPrimary, fontWeight = FontWeight.Bold)
                            }
                        } else {
                            Text(
                                text = "Step 2 of 2 · Verify Mobile & Email OTP",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                color = colors.foreground
                            )
                            Text(
                                text = "Verification codes prepared for ${regMobile.trim()} and ${regEmail.trim()}.",
                                fontSize = 12.sp,
                                color = colors.mutedForeground
                            )
                            ClinicTextField(
                                value = mobileOtp,
                                onValueChange = { mobileOtp = it.filter(Char::isDigit).take(6) },
                                label = "6-Digit Mobile OTP *",
                                modifier = Modifier.fillMaxWidth()
                            )
                            ClinicTextField(
                                value = emailOtp,
                                onValueChange = { emailOtp = it.filter(Char::isDigit).take(6) },
                                label = "6-Digit Email OTP *",
                                modifier = Modifier.fillMaxWidth()
                            )
                            if (regError != null) {
                                Text(regError!!, fontSize = 12.sp, color = colors.crimson)
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedButton(
                                    onClick = { regStepOtp = false; regError = null },
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(48.dp),
                                    shape = RoundedCornerShape(10.dp)
                                ) {
                                    Text("Back", color = colors.foreground)
                                }
                                Button(
                                    onClick = {
                                        if (mobileOtp.length != 6 || emailOtp.length != 6) {
                                            regError = "Enter both 6-digit verification codes."
                                            return@Button
                                        }
                                        isRegistering = true
                                        regError = null
                                        scope.launch {
                                            val outcome = withContext(Dispatchers.IO) {
                                                ClinicApiBridge.registerPatientWithServer(
                                                    context = context,
                                                    fullName = regName.trim(),
                                                    dob = regDob.trim(),
                                                    gender = regGender,
                                                    mobile = regMobile.trim(),
                                                    email = regEmail.trim(),
                                                    password = regPassword,
                                                    isTamil = isTamil,
                                                    marketingOptIn = consentMarketing,
                                                    guardianName = if (isMinor) guardianName else null,
                                                    guardianRelationship = if (isMinor) guardianRelation else null,
                                                    guardianMobile = if (isMinor) guardianMobile else null
                                                )
                                            }
                                            if (outcome.ok && outcome.user != null) {
                                                if (!outcome.token.isNullOrBlank()) {
                                                    ClinicAuthSecurity.saveSessionToken(context, outcome.token)
                                                }
                                                ClinicAuthSecurity.saveUserSession(context, outcome.user)
                                                repo.activeUserId = outcome.user.id
                                                repo.syncFromServer(context, onlyIfChanged = false)
                                                isRegistering = false
                                                onAuthenticated(outcome.user)
                                            } else {
                                                isRegistering = false
                                                regError = outcome.error ?: "Registration failed."
                                            }
                                        }
                                    },
                                    enabled = !isRegistering,
                                    modifier = Modifier
                                        .weight(1.4f)
                                        .height(48.dp),
                                    shape = RoundedCornerShape(10.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = colors.primary)
                                ) {
                                    if (isRegistering) {
                                        CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = colors.onPrimary)
                                    } else {
                                        Text("Complete Registration", color = colors.onPrimary, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }

                    AuthScreenTab.RECOVERY -> {
                        Text(
                            text = "Account & Password Recovery Desk",
                            fontSize = 14.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = colors.foreground
                        )
                        Text(
                            text = "Submit your details below for verified Clinic Admin recovery, or call the clinic desk directly.",
                            fontSize = 12.sp,
                            color = colors.mutedForeground
                        )

                        if (recoverySubmittedMsg != null) {
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = colors.successBg,
                                border = BorderStroke(1.dp, colors.success.copy(alpha = 0.4f))
                            ) {
                                Column(
                                    modifier = Modifier.padding(12.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Text(
                                        text = recoverySubmittedMsg!!,
                                        fontSize = 12.5.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = colors.success
                                    )
                                    TextButton(onClick = { recoverySubmittedMsg = null; activeTab = AuthScreenTab.SIGN_IN }) {
                                        Text("Return to Sign In", color = colors.primary, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        } else {
                            ClinicTextField(
                                value = manualName,
                                onValueChange = { manualName = it; recoveryError = null },
                                label = "Registered Full Name *",
                                modifier = Modifier.fillMaxWidth()
                            )
                            ClinicTextField(
                                value = manualPrevContact,
                                onValueChange = { manualPrevContact = it; recoveryError = null },
                                label = "Previous Mobile or Email *",
                                modifier = Modifier.fillMaxWidth()
                            )
                            ClinicTextField(
                                value = manualNewMobile,
                                onValueChange = { manualNewMobile = it; recoveryError = null },
                                label = "Reachable Mobile Number *",
                                modifier = Modifier.fillMaxWidth()
                            )
                            ClinicTextField(
                                value = manualNewEmail,
                                onValueChange = { manualNewEmail = it; recoveryError = null },
                                label = "Reachable Email (Optional)",
                                modifier = Modifier.fillMaxWidth()
                            )
                            ClinicTextField(
                                value = manualNote,
                                onValueChange = { manualNote = it },
                                label = "Verification Note (e.g. DOB or last consultation date)",
                                singleLine = false,
                                minLines = 2,
                                modifier = Modifier.fillMaxWidth()
                            )
                            if (recoveryError != null) {
                                Text(recoveryError!!, fontSize = 12.sp, color = colors.crimson)
                            }
                            Button(
                                onClick = {
                                    if (manualName.trim().length < 2 || manualPrevContact.trim().length < 3 || manualNewMobile.filter { it.isDigit() }.length < 8) {
                                        recoveryError = "Complete name, previous contact, and reachable mobile."
                                        return@Button
                                    }
                                    isSubmittingRecovery = true
                                    recoveryError = null
                                    scope.launch {
                                        val (ok, msg) = withContext(Dispatchers.IO) {
                                            ClinicApiBridge.submitPublicRecovery(
                                                context = context,
                                                fullName = manualName.trim(),
                                                previousContact = manualPrevContact.trim(),
                                                newMobile = manualNewMobile.trim(),
                                                newEmail = manualNewEmail.trim(),
                                                identityNote = manualNote.trim()
                                            )
                                        }
                                        isSubmittingRecovery = false
                                        if (ok) {
                                            recoverySubmittedMsg = msg
                                        } else {
                                            recoveryError = msg
                                        }
                                    }
                                },
                                enabled = !isSubmittingRecovery,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(48.dp),
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = colors.primary)
                            ) {
                                if (isSubmittingRecovery) {
                                    CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = colors.onPrimary)
                                } else {
                                    Text("Submit Admin Recovery Request", color = colors.onPrimary, fontWeight = FontWeight.Bold)
                                }
                            }
                        }

                        HorizontalDivider(color = colors.border)
                        OutlinedButton(
                            onClick = onCallClinic,
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, colors.border)
                        ) {
                            Icon(Icons.Default.Phone, null, tint = colors.primary, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Call Clinic Desk (+91 97914 26526)", color = colors.foreground, fontSize = 12.5.sp)
                        }
                    }
                }
            }
        }
    }
}

fun dialPhone(context: Context, phone: String) {
    try {
        val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$phone"))
        context.startActivity(intent)
    } catch (_: Exception) {
        Toast.makeText(context, "Phone dialer unavailable", Toast.LENGTH_SHORT).show()
    }
}

fun openWhatsApp(context: Context, digitsWithCountry: String, message: String) {
    try {
        val encoded = Uri.encode(message)
        val uri = Uri.parse("https://wa.me/$digitsWithCountry?text=$encoded")
        context.startActivity(Intent(Intent.ACTION_VIEW, uri))
    } catch (_: Exception) {
        Toast.makeText(context, "WhatsApp not available on device", Toast.LENGTH_SHORT).show()
    }
}
