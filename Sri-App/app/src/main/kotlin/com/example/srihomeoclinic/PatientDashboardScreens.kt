package com.example.srihomeoclinic

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.srihomeoclinic.ui.theme.SriTheme
import kotlinx.coroutines.launch

// ==========================================
// TAB 1: PATIENT HOME DASHBOARD
// ==========================================
@Composable
fun PatientHomeScreen(
    isTamil: Boolean,
    user: UserSession,
    repo: ClinicRepository,
    onNavigate: (ClinicTab) -> Unit,
    onCallClinic: () -> Unit,
    onOpenWhatsApp: () -> Unit
) {
    val colors = SriTheme.colors
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    val account = remember(user.id, repo.users.size) { repo.ensureSelfAccountInList(user) }
    val patientAppts = repo.appointments.filter {
        it.patientUserId == user.id ||
            (user.phone.isNotBlank() && it.patientMobile.contains(user.phone, ignoreCase = true))
    }
    val activeAppts = patientAppts.filter { it.status != "Cancelled" && it.status != "Completed" }
    val allPrescriptions = patientAppts.flatMap { appt -> appt.prescriptions.map { appt to it } }
    val userNotifs = repo.notifications.filter { it.userId == user.id || it.userId.isBlank() }
    val unreadCount = repo.unreadNotificationsCount

    var showNotificationsSheet by remember { mutableStateOf(false) }
    var showWellnessModal by remember { mutableStateOf(false) }
    var sleepHours by remember { mutableStateOf("7.5") }
    var moodText by remember { mutableStateOf("Calm & Steady") }
    var stressLevel by remember { mutableFloatStateOf(3f) }
    var wellnessNotes by remember { mutableStateOf("") }

    var showVitalsModal by remember { mutableStateOf(false) }
    var bpSys by remember { mutableStateOf("118") }
    var bpDia by remember { mutableStateOf("76") }
    var pulseVal by remember { mutableStateOf("72") }
    var tempVal by remember { mutableStateOf("98.4") }
    var weightVal by remember { mutableStateOf("64.0") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Patient Greeting Banner
        ClinicalHairlineCard {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.Top
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            ClinicalStatusBadge(
                                text = if (isTamil) "நோயாளர் போர்ட்டல்" else "PATIENT PORTAL",
                                toneColor = colors.primary,
                                bgColor = colors.accent
                            )
                            ClinicalStatusBadge(
                                text = account.id.ifBlank { "PAT-2026" }.uppercase(),
                                toneColor = colors.success,
                                bgColor = colors.successBg
                            )
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = if (isTamil) "வணக்கம், ${user.name}" else "Welcome, ${user.name}",
                            color = colors.foreground,
                            fontSize = 20.sp,
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = if (isTamil) "தினசரி மாலை 6:00 – 8:00 PM IST • ஆன்லைன் ஆலோசனை செயலில் உள்ளது"
                            else "Daily 6:00 – 8:00 PM IST • Online Consultation Active",
                            color = colors.mutedForeground,
                            fontSize = 12.sp
                        )
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        IconButton(
                            onClick = { scope.launch { repo.syncFromServer(context, onlyIfChanged = false) } },
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(colors.surface)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Sync,
                                contentDescription = "Sync",
                                tint = colors.primary,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        Box {
                            IconButton(
                                onClick = { showNotificationsSheet = !showNotificationsSheet },
                                modifier = Modifier
                                    .size(38.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(colors.surface)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Notifications,
                                    contentDescription = "Alerts",
                                    tint = colors.foreground,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                            if (unreadCount > 0) {
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.TopEnd)
                                        .size(16.dp)
                                        .clip(CircleShape)
                                        .background(colors.crimson),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = "$unreadCount",
                                        color = Color.White,
                                        fontSize = 9.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        if (showNotificationsSheet) {
            ClinicalHairlineCard {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (isTamil) "அறிவிப்புகள் (${userNotifs.size})" else "Notifications (${userNotifs.size})",
                            color = colors.foreground,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold
                        )
                        TextButton(onClick = { repo.markAllNotificationsRead(context, user.id) }) {
                            Text(
                                text = if (isTamil) "அனைத்தையும் படித்ததாகக் குறி" else "Mark all read",
                                color = colors.primary,
                                fontSize = 11.sp
                            )
                        }
                    }
                    if (userNotifs.isEmpty()) {
                        Text("No notifications yet.", color = colors.mutedForeground, fontSize = 12.sp)
                    } else {
                        userNotifs.take(5).forEach { n ->
                            Column(modifier = Modifier.padding(vertical = 4.dp)) {
                                Text(
                                    text = n.title,
                                    color = colors.foreground,
                                    fontSize = 12.5.sp,
                                    fontWeight = if (!n.read) FontWeight.Bold else FontWeight.Medium
                                )
                                Text(
                                    text = n.message,
                                    color = colors.mutedForeground,
                                    fontSize = 11.5.sp
                                )
                            }
                            HorizontalDivider(color = colors.border)
                        }
                    }
                }
            }
        }

        // KPI Row
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            ClinicalKpiCard(
                label = if (isTamil) "வரவிருக்கும்" else "ACTIVE TOKENS",
                value = "${activeAppts.size}",
                meta = activeAppts.firstOrNull()?.let { "${it.date} • ${it.slotDisplay}" } ?: "Evening 6–8 PM",
                icon = Icons.Default.CalendarMonth,
                modifier = Modifier.weight(1f),
                valueColor = colors.primary,
                onClick = { onNavigate(ClinicTab.TRACK) }
            )
            ClinicalKpiCard(
                label = if (isTamil) "மருந்துச்சீட்டுகள்" else "PRESCRIPTIONS",
                value = "${allPrescriptions.size}",
                meta = "Digital Rx & Courier",
                icon = Icons.Default.Medication,
                modifier = Modifier.weight(1f),
                valueColor = colors.success,
                onClick = { onNavigate(ClinicTab.PRESCRIPTION) }
            )
        }

        // Primary Action Row
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Button(
                onClick = { onNavigate(ClinicTab.BOOK) },
                modifier = Modifier
                    .weight(1f)
                    .height(46.dp),
                shape = RoundedCornerShape(10.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = colors.primary,
                    contentColor = colors.onPrimary
                )
            ) {
                Icon(Icons.Default.CalendarMonth, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = if (isTamil) "முன்பதிவு" else "Book Slot",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold
                )
            }
            OutlinedButton(
                onClick = { onNavigate(ClinicTab.TRACK) },
                modifier = Modifier
                    .weight(1f)
                    .height(46.dp),
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, colors.primary)
            ) {
                Icon(Icons.Default.LocalShipping, contentDescription = null, tint = colors.primary, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = if (isTamil) "டோக்கன் நிலை" else "Live Queue",
                    color = colors.primary,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        }

        // Active Appointment Token Card
        activeAppts.firstOrNull()?.let { appt ->
            ClinicalHairlineCard {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = if (isTamil) "அடுத்த ஆலோசனை டோக்கன்" else "ACTIVE CONSULTATION TOKEN",
                                color = colors.primary,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "${appt.token} • ${appt.patientName}",
                                color = colors.foreground,
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        QueueStatusBadge(appt.status)
                    }
                    DetailRow(if (isTamil) "தேதி & நேரம்" else "Date & Slot", "${appt.date} • ${appt.slotDisplay} IST")
                    DetailRow(if (isTamil) "ஆலோசனை முறை" else "Channel", appt.channelDisplay)
                    DetailRow(if (isTamil) "காரணம்" else "Reason", appt.reason)

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Button(
                            onClick = onOpenWhatsApp,
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(8.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = colors.success,
                                contentColor = Color.White
                            )
                        ) {
                            Icon(Icons.Default.Videocam, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = if (isTamil) "வீடியோ அழைப்பு" else "WhatsApp Consult",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        OutlinedButton(
                            onClick = {
                                val (_, msg) = repo.checkInQrArrival(context, appt.id)
                                Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                            },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(8.dp),
                            border = BorderStroke(1.dp, colors.primary)
                        ) {
                            Icon(Icons.Default.QrCode, contentDescription = null, tint = colors.primary, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = if (appt.checkedInAt.isNotBlank()) "Checked In ✓" else "Desk Check-In",
                                color = colors.primary,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }

        // Daily Remedy Adherence Card
        val currentRemedies = allPrescriptions.lastOrNull()?.second?.remedies ?: listOf(
            ClinicRemedy("rem-1", "Arsenicum Album", "200C", "Globules", "4 pills · Morning & Night", "14 days"),
            ClinicRemedy("rem-2", "Nux Vomica", "30C", "Globules", "4 pills · Before Bedtime", "14 days")
        )
        ClinicalHairlineCard {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = if (isTamil) "இன்றைய ஹோமியோபதி மருந்து அட்டவணை" else "Daily Remedy Adherence",
                            color = colors.foreground,
                            fontSize = 15.sp,
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = if (isTamil) "உணவுக்கு 30 நிமிடம் முன்/பின் வெறும் வாயில்" else "Clean tongue 30 mins before/after meals",
                            color = colors.mutedForeground,
                            fontSize = 11.sp
                        )
                    }
                    val doneCount = currentRemedies.count { repo.medicationAdherence["${istTodayDate()}_${it.id}"] == true }
                    ClinicalStatusBadge(
                        text = "$doneCount/${currentRemedies.size} Done",
                        toneColor = colors.success,
                        bgColor = colors.successBg
                    )
                }

                currentRemedies.forEach { rem ->
                    val doseKey = "${istTodayDate()}_${rem.id}"
                    val checked = repo.medicationAdherence[doseKey] == true
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .clickable { repo.toggleMedicationAdherence(context, user.id, doseKey) }
                            .padding(vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Checkbox(
                            checked = checked,
                            onCheckedChange = { repo.toggleMedicationAdherence(context, user.id, doseKey) },
                            colors = CheckboxDefaults.colors(checkedColor = colors.success)
                        )
                        Column {
                            Text(
                                text = "${rem.remedyName} ${rem.potency}",
                                color = colors.foreground,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = "${rem.form} • ${rem.frequency}",
                                color = colors.mutedForeground,
                                fontSize = 11.sp
                            )
                        }
                    }
                }
            }
        }

        // Wellness Chart & Vitals Buttons
        WellnessTrendLineChart(
            entries = repo.wellnessTrendEntries.ifEmpty {
                listOf(
                    DailyWellnessEntry("w1", "Day 1", 72),
                    DailyWellnessEntry("w2", "Day 2", 78),
                    DailyWellnessEntry("w3", "Day 3", 84),
                    DailyWellnessEntry("w4", "Today", 88)
                )
            }
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            OutlinedButton(
                onClick = { showWellnessModal = !showWellnessModal },
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, colors.primary)
            ) {
                Icon(Icons.Default.TrendingUp, contentDescription = null, tint = colors.primary, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = if (isTamil) "நலன் பதிவு" else "Log Wellness",
                    color = colors.primary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold
                )
            }
            OutlinedButton(
                onClick = { showVitalsModal = !showVitalsModal },
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, colors.success)
            ) {
                Icon(Icons.Default.MonitorHeart, contentDescription = null, tint = colors.success, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = if (isTamil) "BP / நாடி" else "Log Vitals",
                    color = colors.success,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        }

        if (showWellnessModal) {
            ClinicalHairlineCard {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "Log Constitutional Wellness Check-In",
                        color = colors.foreground,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ClinicTextField(
                            value = sleepHours,
                            onValueChange = { sleepHours = it },
                            label = "Sleep Hours",
                            modifier = Modifier.weight(1f)
                        )
                        ClinicTextField(
                            value = moodText,
                            onValueChange = { moodText = it },
                            label = "Mood / Energy",
                            modifier = Modifier.weight(1.3f)
                        )
                    }
                    Text(
                        text = "Stress Level: ${stressLevel.toInt()}/10",
                        color = colors.primary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Slider(
                        value = stressLevel,
                        onValueChange = { stressLevel = it },
                        valueRange = 1f..10f
                    )
                    ClinicTextField(
                        value = wellnessNotes,
                        onValueChange = { wellnessNotes = it },
                        label = "Notes for Dr. Sriindhuja C",
                        modifier = Modifier.fillMaxWidth()
                    )
                    Button(
                        onClick = {
                            repo.addWellnessCheckIn(
                                context = context,
                                userId = user.id,
                                sleepHours = sleepHours.toDoubleOrNull() ?: 7.5,
                                mood = moodText,
                                stressLevel = stressLevel.toInt(),
                                notes = wellnessNotes.ifBlank { "Steady response to remedies" }
                            )
                            showWellnessModal = false
                            Toast.makeText(context, "Wellness check-in synced!", Toast.LENGTH_SHORT).show()
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(8.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = colors.primary)
                    ) {
                        Text("Save Wellness Entry", color = colors.onPrimary, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        if (showVitalsModal) {
            ClinicalHairlineCard {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "Log Clinical Vitals",
                        color = colors.foreground,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ClinicTextField(
                            value = bpSys,
                            onValueChange = { bpSys = it },
                            label = "BP Systolic",
                            modifier = Modifier.weight(1f)
                        )
                        ClinicTextField(
                            value = bpDia,
                            onValueChange = { bpDia = it },
                            label = "BP Diastolic",
                            modifier = Modifier.weight(1f)
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ClinicTextField(
                            value = pulseVal,
                            onValueChange = { pulseVal = it },
                            label = "Pulse (bpm)",
                            modifier = Modifier.weight(1f)
                        )
                        ClinicTextField(
                            value = tempVal,
                            onValueChange = { tempVal = it },
                            label = "Temp (°F)",
                            modifier = Modifier.weight(1f)
                        )
                        ClinicTextField(
                            value = weightVal,
                            onValueChange = { weightVal = it },
                            label = "Weight (kg)",
                            modifier = Modifier.weight(1f)
                        )
                    }
                    Button(
                        onClick = {
                            repo.addVitalsLog(
                                context = context,
                                userId = user.id,
                                bpSystolic = bpSys.toIntOrNull() ?: 118,
                                bpDiastolic = bpDia.toIntOrNull() ?: 76,
                                pulse = pulseVal.toIntOrNull() ?: 72,
                                tempF = tempVal.toDoubleOrNull() ?: 98.4,
                                weightKg = weightVal.toDoubleOrNull() ?: 64.0
                            )
                            showVitalsModal = false
                            Toast.makeText(context, "Vitals saved to clinical chart!", Toast.LENGTH_SHORT).show()
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(8.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = colors.success)
                    ) {
                        Text("Save Vitals", color = Color.White, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        // Clinician Direct Contact Card
        ClinicalHairlineCard {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Dr. Sriindhuja C, BHMS, MSc (Psychology)",
                        color = colors.foreground,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Reg. No: 9496 • Evening 6:00 – 8:00 PM IST",
                        color = colors.mutedForeground,
                        fontSize = 11.5.sp
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    IconButton(
                        onClick = onCallClinic,
                        modifier = Modifier
                            .size(38.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(colors.accent)
                    ) {
                        Icon(Icons.Default.Call, contentDescription = "Call", tint = colors.primary, modifier = Modifier.size(18.dp))
                    }
                    IconButton(
                        onClick = onOpenWhatsApp,
                        modifier = Modifier
                            .size(38.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(colors.successBg)
                    ) {
                        Icon(Icons.Default.Chat, contentDescription = "WhatsApp", tint = colors.success, modifier = Modifier.size(18.dp))
                    }
                }
            }
        }
    }
}

// ==========================================
// TAB 2: PATIENT BOOKING SCREEN
// ==========================================
@Composable
fun PatientBookingScreen(
    isTamil: Boolean,
    user: UserSession,
    repo: ClinicRepository,
    onNavigateTrack: () -> Unit
) {
    val colors = SriTheme.colors
    val context = LocalContext.current

    val account = remember(user.id, repo.users.size) { repo.ensureSelfAccountInList(user) }
    val dates = remember { istUpcomingDates(14) }
    var selectedDate by remember { mutableStateOf(dates.first()) }
    var selectedSlot by remember(selectedDate) {
        mutableStateOf(repo.nextAvailableSlotForDate(selectedDate) ?: CLINIC_EVENING_SLOTS.first())
    }
    var selectedChannel by remember { mutableStateOf("whatsapp_video") }
    var reason by remember { mutableStateOf("Constitutional Homoeopathy Consultation") }
    var symptoms by remember { mutableStateOf("") }
    var duration by remember { mutableStateOf("2 Weeks") }
    var currentMedications by remember { mutableStateOf("None") }
    var allergies by remember { mutableStateOf("None") }
    var patientNote by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        ClinicalHairlineCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = if (isTamil) "மாலை ஆலோசனை முன்பதிவு (6:00 – 8:00 PM)" else "Book Evening Consultation (6:00 – 8:00 PM IST)",
                    color = colors.foreground,
                    fontSize = 18.sp,
                    fontFamily = FontFamily.Serif,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = if (isTamil) "டாக்டர் ஸ்ரீஇந்துஜா சி • 15 நிமிட ஆன்லைன் ஆலோசனை"
                    else "Dr. Sriindhuja C, BHMS, MSc (Psychology) • 15-Min Online Slot",
                    color = colors.mutedForeground,
                    fontSize = 12.sp
                )
            }
        }

        // Patient Profile Selector
        ClinicalHairlineCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = if (isTamil) "1. யாருக்காக முன்பதிவு?" else "1. Select Patient Profile",
                    color = colors.foreground,
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Bold
                )
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    val selfSelected = repo.selectedProfileId == null || repo.selectedProfileId == account.id
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = if (selfSelected) colors.primary else colors.surface,
                        border = BorderStroke(1.dp, if (selfSelected) colors.primary else colors.border),
                        modifier = Modifier.clickable { repo.selectedProfileId = account.id }
                    ) {
                        Text(
                            text = "Self (${account.fullName})",
                            color = if (selfSelected) colors.onPrimary else colors.foreground,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                        )
                    }
                    account.minorProfiles.forEach { mp ->
                        val isSel = repo.selectedProfileId == mp.id
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = if (isSel) colors.primary else colors.surface,
                            border = BorderStroke(1.dp, if (isSel) colors.primary else colors.border),
                            modifier = Modifier.clickable { repo.selectedProfileId = mp.id }
                        ) {
                            Text(
                                text = "${mp.fullName} (${mp.relationship})",
                                color = if (isSel) colors.onPrimary else colors.foreground,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                            )
                        }
                    }
                }
            }
        }

        // Date & Slot Picker
        ClinicalHairlineCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = if (isTamil) "2. தேதி & மாலை நேரத்தைத் தேர்ந்தெடுக்கவும்" else "2. Select Date & Evening 15-Min Slot",
                    color = colors.foreground,
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Bold
                )
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    dates.forEach { d ->
                        val isSelected = selectedDate == d
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = if (isSelected) colors.primary else colors.surface,
                            border = BorderStroke(1.dp, if (isSelected) colors.primary else colors.border),
                            modifier = Modifier.clickable { selectedDate = d }
                        ) {
                            Column(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Text(
                                    text = formatDateHuman(d),
                                    color = if (isSelected) colors.onPrimary else colors.foreground,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "${repo.remainingSlotCountForDate(d)} open",
                                    color = if (isSelected) colors.onPrimary.copy(alpha = 0.85f) else colors.mutedForeground,
                                    fontSize = 10.sp
                                )
                            }
                        }
                    }
                }

                val unavailableReason = repo.unavailableReasonForDate(selectedDate)
                if (unavailableReason != null) {
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = colors.warningBg,
                        border = BorderStroke(1.dp, colors.warning)
                    ) {
                        Text(
                            text = "Clinic unavailable on $selectedDate: $unavailableReason",
                            color = colors.warning,
                            fontSize = 12.sp,
                            modifier = Modifier.padding(10.dp)
                        )
                    }
                } else {
                    CLINIC_EVENING_SLOTS.chunked(2).forEach { pair ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            pair.forEach { slot ->
                                val occupied = repo.isSlotOccupied(selectedDate, slot)
                                val paused = repo.isSlotPaused(selectedDate, slot)
                                val disabled = occupied || paused
                                val isSelected = selectedSlot == slot && !disabled

                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = when {
                                        disabled -> colors.surface.copy(alpha = 0.45f)
                                        isSelected -> colors.primary
                                        else -> colors.surface
                                    },
                                    border = BorderStroke(
                                        1.dp,
                                        if (isSelected) colors.primary else colors.border
                                    ),
                                    modifier = Modifier
                                        .weight(1f)
                                        .clickable(enabled = !disabled) { selectedSlot = slot }
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 10.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            text = formatSlotDisplay(slot),
                                            color = when {
                                                disabled -> colors.mutedForeground
                                                isSelected -> colors.onPrimary
                                                else -> colors.foreground
                                            },
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Text(
                                            text = when {
                                                occupied -> "Booked"
                                                paused -> "Paused"
                                                else -> "Open"
                                            },
                                            color = when {
                                                disabled -> colors.crimson
                                                isSelected -> colors.onPrimary
                                                else -> colors.success
                                            },
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Consultation Channel & Clinical Details
        ClinicalHairlineCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = if (isTamil) "3. ஆலோசனை முறை & அறிகுறிகள்" else "3. Call Channel & Clinical Intake",
                    color = colors.foreground,
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Bold
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(
                        "whatsapp_video" to "WhatsApp Video",
                        "whatsapp_voice" to "WhatsApp Voice",
                        "cellular_phone" to "Phone Call"
                    ).forEach { (chKey, chLabel) ->
                        val sel = selectedChannel == chKey
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = if (sel) colors.primary else colors.surface,
                            border = BorderStroke(1.dp, if (sel) colors.primary else colors.border),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { selectedChannel = chKey }
                        ) {
                            Box(
                                modifier = Modifier.padding(vertical = 8.dp, horizontal = 4.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = chLabel,
                                    color = if (sel) colors.onPrimary else colors.foreground,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }
                }

                ClinicTextField(
                    value = reason,
                    onValueChange = { reason = it },
                    label = "Primary Consultation Reason *",
                    modifier = Modifier.fillMaxWidth()
                )
                ClinicTextField(
                    value = symptoms,
                    onValueChange = { symptoms = it },
                    label = "Chief Symptoms & Modalities *",
                    placeholder = "Describe symptoms, triggers, sleep, and duration...",
                    singleLine = false,
                    minLines = 2,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ClinicTextField(
                        value = duration,
                        onValueChange = { duration = it },
                        label = "Duration",
                        modifier = Modifier.weight(1f)
                    )
                    ClinicTextField(
                        value = allergies,
                        onValueChange = { allergies = it },
                        label = "Known Allergies",
                        modifier = Modifier.weight(1f)
                    )
                }

                Button(
                    onClick = {
                        val (ok, msg) = repo.bookAppointment(
                            context = context,
                            user = user,
                            date = selectedDate,
                            slotTime = selectedSlot,
                            callChannel = selectedChannel,
                            reason = reason,
                            symptoms = symptoms.ifBlank { "Constitutional homoeopathy evaluation" },
                            duration = duration,
                            currentMedications = currentMedications,
                            allergies = allergies,
                            patientNote = patientNote
                        )
                        Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                        if (ok) onNavigateTrack()
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = colors.primary)
                ) {
                    Icon(Icons.Default.Verified, contentDescription = null, tint = colors.onPrimary, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (isTamil) "டோக்கன் உறுதிசெய்" else "Confirm Evening Token (${formatSlotDisplay(selectedSlot)})",
                        color = colors.onPrimary,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold
                    )
                }

                OutlinedButton(
                    onClick = {
                        val (_, msg) = repo.joinWaitlist(context, user, selectedDate)
                        Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                    },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, colors.border)
                ) {
                    Text("Join Standby Waitlist for $selectedDate", color = colors.foreground, fontSize = 12.sp)
                }
            }
        }
    }
}

// ==========================================
// TAB 3: PATIENT LIVE QUEUE & TRACKING
// ==========================================
@Composable
fun PatientTrackScreen(
    isTamil: Boolean,
    user: UserSession,
    repo: ClinicRepository,
    onNavigateBook: () -> Unit,
    onNavigateRx: () -> Unit
) {
    val colors = SriTheme.colors
    val context = LocalContext.current
    val patientAppts = repo.appointments.filter {
        it.patientUserId == user.id ||
            (user.phone.isNotBlank() && it.patientMobile.contains(user.phone, ignoreCase = true))
    }

    var rescheduleApptId by remember { mutableStateOf<String?>(null) }
    var rescheduleSlot by remember { mutableStateOf(CLINIC_EVENING_SLOTS.first()) }
    var feedbackApptId by remember { mutableStateOf<String?>(null) }
    var feedbackComment by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        ClinicalHairlineCard {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = if (isTamil) "நேரலை டோக்கன் & ஆலோசனை வரிசை" else "Live Evening Queue & Token Tracker",
                        color = colors.foreground,
                        fontSize = 18.sp,
                        fontFamily = FontFamily.Serif,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Real-time sync with Dr. Sriindhuja C's consultation desk",
                        color = colors.mutedForeground,
                        fontSize = 12.sp
                    )
                }
                ClinicalStatusBadge("${patientAppts.size} Tokens", colors.primary, colors.accent)
            }
        }

        if (patientAppts.isEmpty()) {
            ClinicalHairlineCard {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("No Appointments Found", color = colors.foreground, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    Text("Book an evening consultation slot between 6:00 PM and 8:00 PM IST.", color = colors.mutedForeground, fontSize = 12.sp)
                    Button(
                        onClick = onNavigateBook,
                        shape = RoundedCornerShape(8.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = colors.primary)
                    ) {
                        Text("Book Evening Slot", color = colors.onPrimary, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        patientAppts.forEach { appt ->
            ClinicalHairlineCard {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Surface(shape = RoundedCornerShape(8.dp), color = colors.accent) {
                                Text(
                                    text = appt.token,
                                    color = colors.primary,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                                )
                            }
                            Column {
                                Text(
                                    text = appt.patientName,
                                    color = colors.foreground,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "${appt.date} • ${appt.slotDisplay} IST",
                                    color = colors.mutedForeground,
                                    fontSize = 11.sp
                                )
                            }
                        }
                        QueueStatusBadge(appt.status)
                    }

                    DetailRow("Channel", appt.channelDisplay)
                    DetailRow("Reason", appt.reason)
                    DetailRow("Symptoms", appt.symptoms)
                    if (appt.patientVisibleSummary.isNotBlank()) {
                        DetailRow("Doctor Summary", appt.patientVisibleSummary)
                    }

                    if (appt.prescriptions.isNotEmpty()) {
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = colors.successBg,
                            border = BorderStroke(1.dp, colors.success.copy(alpha = 0.35f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onNavigateRx() }
                        ) {
                            Row(
                                modifier = Modifier.padding(10.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Digital Prescription Ready — Tap to View & Order Kit",
                                    color = colors.success,
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Icon(Icons.Default.ArrowForward, contentDescription = null, tint = colors.success, modifier = Modifier.size(16.dp))
                            }
                        }
                    }

                    if (appt.status != "Cancelled" && appt.status != "Completed" && appt.status != "Prescription Ready") {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedButton(
                                onClick = {
                                    val (_, msg) = repo.checkInQrArrival(context, appt.id)
                                    Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                                },
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(8.dp),
                                border = BorderStroke(1.dp, colors.primary)
                            ) {
                                Text("Check-In", color = colors.primary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                            OutlinedButton(
                                onClick = { rescheduleApptId = if (rescheduleApptId == appt.id) null else appt.id },
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(8.dp),
                                border = BorderStroke(1.dp, colors.primary)
                            ) {
                                Text("Reschedule", color = colors.primary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                            OutlinedButton(
                                onClick = {
                                    val (_, msg) = repo.cancelAppointment(context, appt.id, CANCELLATION_REASONS.first(), "Cancelled via mobile portal")
                                    Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                                },
                                shape = RoundedCornerShape(8.dp),
                                border = BorderStroke(1.dp, colors.crimson)
                            ) {
                                Text("Cancel", color = colors.crimson, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }

                    if (rescheduleApptId == appt.id) {
                        Row(
                            modifier = Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            CLINIC_EVENING_SLOTS.forEach { slot ->
                                val sel = rescheduleSlot == slot
                                Surface(
                                    shape = RoundedCornerShape(6.dp),
                                    color = if (sel) colors.primary else colors.surface,
                                    modifier = Modifier.clickable { rescheduleSlot = slot }
                                ) {
                                    Text(
                                        text = formatSlotDisplay(slot),
                                        color = if (sel) colors.onPrimary else colors.foreground,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                    )
                                }
                            }
                        }
                        Button(
                            onClick = {
                                val (_, msg) = repo.rescheduleAppointment(context, appt.id, appt.date, rescheduleSlot, bypassRules = true)
                                rescheduleApptId = null
                                Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                            },
                            shape = RoundedCornerShape(8.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = colors.primary)
                        ) {
                            Text("Confirm New Slot", color = colors.onPrimary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    }

                    if (appt.status == "Completed" || appt.status == "Prescription Ready") {
                        TextButton(onClick = { feedbackApptId = if (feedbackApptId == appt.id) null else appt.id }) {
                            Text(
                                text = if (appt.feedback != null) "Update Consultation Feedback (★${appt.feedback.consultationRating})"
                                else "Rate Consultation Experience",
                                color = colors.primary,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        if (feedbackApptId == appt.id) {
                            ClinicTextField(
                                value = feedbackComment,
                                onValueChange = { feedbackComment = it },
                                label = "Confidential Feedback for Dr. Sriindhuja C",
                                modifier = Modifier.fillMaxWidth()
                            )
                            Button(
                                onClick = {
                                    val (_, msg) = repo.submitPatientFeedback(
                                        context = context,
                                        apptId = appt.id,
                                        consultationRating = 5,
                                        platformRating = 5,
                                        comment = feedbackComment.ifBlank { "Very thorough constitutional consultation." }
                                    )
                                    feedbackApptId = null
                                    Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                                },
                                shape = RoundedCornerShape(8.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = colors.success)
                            ) {
                                Text("Submit 5★ Review", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
        }
    }
}

// ==========================================
// TAB 4: PATIENT PRESCRIPTIONS, COURIER & VAULT
// ==========================================
@Composable
fun PatientRxScreen(
    isTamil: Boolean,
    user: UserSession,
    repo: ClinicRepository,
    onNavigateTrack: () -> Unit
) {
    val colors = SriTheme.colors
    val context = LocalContext.current
    val account = remember(user.id, repo.users.size) { repo.ensureSelfAccountInList(user) }

    val patientAppts = repo.appointments.filter {
        it.patientUserId == user.id ||
            (user.phone.isNotBlank() && it.patientMobile.contains(user.phone, ignoreCase = true))
    }
    val apptPrescriptions = patientAppts.mapNotNull { appt ->
        appt.currentRx?.let { rx -> appt to rx }
    }
    val userDeliveries = repo.deliveries.filter { it.patientUserId == user.id }
    val userDocs = repo.documents.filter { it.patientUserId == user.id }

    var activeSubTab by remember { mutableIntStateOf(0) }
    var docFileName by remember { mutableStateOf("") }
    var docCategory by remember { mutableStateOf(DOCUMENT_CATEGORIES.first()) }
    var docNote by remember { mutableStateOf("") }

    var deliveryCity by remember { mutableStateOf("Chennai") }
    var deliveryPin by remember { mutableStateOf("600011") }
    var deliveryStreet by remember { mutableStateOf("Perambur High Road") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Sub-Tab Switcher
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .background(colors.surface)
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            listOf(
                "Digital Rx (${apptPrescriptions.size})",
                "Couriers (${userDeliveries.size})",
                "Lab Vault (${userDocs.size})"
            ).forEachIndexed { idx, label ->
                val selected = activeSubTab == idx
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(8.dp))
                        .background(if (selected) colors.primary else Color.Transparent)
                        .clickable { activeSubTab = idx }
                        .padding(vertical = 9.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = label,
                        color = if (selected) colors.onPrimary else colors.mutedForeground,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }

        if (activeSubTab == 0) {
            if (apptPrescriptions.isEmpty()) {
                ClinicalHairlineCard {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("No Active Digital Prescriptions", color = colors.foreground, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        Text("Once Dr. Sriindhuja C issues your digital prescription after consultation, it will appear here automatically.", color = colors.mutedForeground, fontSize = 12.sp)
                    }
                }
            }
            apptPrescriptions.forEach { (appt, rx) ->
                ClinicalHairlineCard {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "${appt.token} • Rx v${rx.version}",
                                    color = colors.primary,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = rx.patientSummaryNote.ifBlank { appt.reason },
                                    color = colors.foreground,
                                    fontSize = 16.sp,
                                    fontFamily = FontFamily.Serif,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "${rx.issuedBy} • ${appt.date}",
                                    color = colors.mutedForeground,
                                    fontSize = 11.sp
                                )
                            }
                            QueueStatusBadge(if (rx.acknowledgedAt.isNotBlank()) "Completed" else "Prescription Ready")
                        }

                        rx.remedies.forEach { rem ->
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = colors.surface,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(modifier = Modifier.padding(10.dp)) {
                                    Text(
                                        text = "${rem.remedyName} ${rem.potency}",
                                        color = colors.foreground,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Text(
                                        text = "${rem.form} • ${rem.frequency} • ${rem.duration}",
                                        color = colors.mutedForeground,
                                        fontSize = 11.sp
                                    )
                                    if (rem.instructions.isNotBlank()) {
                                        Text(
                                            text = rem.instructions,
                                            color = colors.primary,
                                            fontSize = 10.5.sp
                                        )
                                    }
                                }
                            }
                        }

                        if (rx.dietaryGuidelines.isNotEmpty()) {
                            DetailRow("Dietary Advice", rx.dietaryGuidelines.joinToString(" • "))
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedButton(
                                onClick = { printPrescriptionHtml(context, appt, rx) },
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(8.dp),
                                border = BorderStroke(1.dp, colors.primary)
                            ) {
                                Icon(Icons.Default.Print, contentDescription = null, tint = colors.primary, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Print / PDF", color = colors.primary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                            Button(
                                onClick = {
                                    val addr = account.addresses.firstOrNull() ?: ClinicSavedAddress(
                                        id = "addr-default",
                                        label = "Home",
                                        doorNo = "15",
                                        street = deliveryStreet,
                                        town = "Perambur",
                                        city = deliveryCity,
                                        state = "Tamil Nadu",
                                        pinCode = deliveryPin,
                                        isDefault = true
                                    )
                                    val (_, msg) = repo.createPaidDeliveryOrder(
                                        context = context,
                                        appt = appt,
                                        rx = rx,
                                        address = addr,
                                        paymentMethod = "UPI"
                                    )
                                    Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                                    activeSubTab = 1
                                },
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(8.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = colors.success)
                            ) {
                                Icon(Icons.Default.LocalShipping, contentDescription = null, tint = Color.White, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Order Kit", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                        }

                        OutlinedButton(
                            onClick = {
                                val (_, msg) = repo.requestMedicationRefill(context, user, appt, "Requesting 14-day refill kit.")
                                Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                            },
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(8.dp),
                            border = BorderStroke(1.dp, colors.border)
                        ) {
                            Text("Request 14-Day Remedy Refill", color = colors.foreground, fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        } else if (activeSubTab == 1) {
            if (userDeliveries.isEmpty()) {
                ClinicalHairlineCard {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("No Remedy Kit Deliveries Yet", color = colors.foreground, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        Text("Order doorstep remedy delivery from any issued Digital Prescription.", color = colors.mutedForeground, fontSize = 12.sp)
                    }
                }
            }
            userDeliveries.forEach { del ->
                ClinicalHairlineCard {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("${del.token} • ₹${del.totalAmount}", color = colors.foreground, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                            QueueStatusBadge(del.stage)
                        }
                        DetailRow("Delivery Address", del.address.formatted())
                        DetailRow("Payment Ref", "${del.paymentMethod} • ${del.paymentRef}")
                        if (del.trackingNumber.isNotBlank()) {
                            DetailRow("Courier Tracking", "${del.courierPartner} • ${del.trackingNumber}")
                        }
                    }
                }
            }
        } else {
            // Lab Vault Upload & List
            ClinicalHairlineCard {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Upload Medical Report to Clinical Vault",
                        color = colors.foreground,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold
                    )
                    ClinicTextField(
                        value = docFileName,
                        onValueChange = { docFileName = it },
                        label = "Report Title / File Name (e.g. Thyroid_Panel.pdf)",
                        modifier = Modifier.fillMaxWidth()
                    )
                    ClinicTextField(
                        value = docNote,
                        onValueChange = { docNote = it },
                        label = "Key Lab Observations for Dr. Sriindhuja C",
                        modifier = Modifier.fillMaxWidth()
                    )
                    Button(
                        onClick = {
                            val (ok, msg) = repo.uploadMedicalDocument(
                                context = context,
                                user = user,
                                fileName = docFileName.ifBlank { "Lab_Report_${istTodayDate()}.pdf" },
                                category = docCategory,
                                previewNote = docNote.ifBlank { "Uploaded from Android Patient Portal" }
                            )
                            Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                            if (ok) {
                                docFileName = ""
                                docNote = ""
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(8.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = colors.primary)
                    ) {
                        Icon(Icons.Default.UploadFile, contentDescription = null, tint = colors.onPrimary, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Upload to Vault", color = colors.onPrimary, fontWeight = FontWeight.Bold)
                    }
                }
            }

            userDocs.forEach { doc ->
                ClinicalHairlineCard {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(doc.fileName, color = colors.foreground, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                        Text("${doc.category} • ${doc.uploadedAt.take(10)}", color = colors.mutedForeground, fontSize = 11.sp)
                        if (doc.previewNote.isNotBlank()) {
                            Text(doc.previewNote, color = colors.foreground, fontSize = 12.sp)
                        }
                    }
                }
            }
        }
    }
}

// ==========================================
// TAB 5: PATIENT PROFILE, FAMILY, SUPPORT & SETTINGS
// ==========================================
@Composable
fun PatientProfileScreen(
    isTamil: Boolean,
    user: UserSession,
    repo: ClinicRepository,
    isDarkTheme: Boolean,
    fontScale: Float,
    onToggleTheme: () -> Unit,
    onChangeFontScale: (Float) -> Unit,
    onToggleLanguage: () -> Unit,
    onCallClinic: () -> Unit,
    onOpenWhatsApp: () -> Unit,
    onSignOut: () -> Unit
) {
    val colors = SriTheme.colors
    val context = LocalContext.current
    val account = remember(user.id, repo.users.size) { repo.ensureSelfAccountInList(user) }

    var famName by remember { mutableStateOf("") }
    var famDob by remember { mutableStateOf("2016-05-10") }
    var famRelation by remember { mutableStateOf("Child") }

    var requestedDob by remember { mutableStateOf("") }
    var dobReason by remember { mutableStateOf("") }

    var ticketSubject by remember { mutableStateOf("") }
    var ticketDesc by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Patient Identity Card
        ClinicalHairlineCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        ClinicalStatusBadge(account.id.ifBlank { "PAT-2026" }.uppercase(), colors.primary, colors.accent)
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = user.name,
                            color = colors.foreground,
                            fontSize = 19.sp,
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "${user.phone} • ${user.email.ifBlank { "Verified Patient" }}",
                            color = colors.mutedForeground,
                            fontSize = 12.sp
                        )
                    }
                    OutlinedButton(
                        onClick = onSignOut,
                        shape = RoundedCornerShape(8.dp),
                        border = BorderStroke(1.dp, colors.crimson)
                    ) {
                        Icon(Icons.Default.Logout, contentDescription = null, tint = colors.crimson, modifier = Modifier.size(15.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(if (isTamil) "வெளியேறு" else "Sign Out", color = colors.crimson, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }
                DetailRow("Date of Birth", "${account.dob} (${account.age} yrs)")
                DetailRow("Gender", account.gender)
            }
        }

        // Appearance & Bilingual Controls
        ClinicalHairlineCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = if (isTamil) "தோற்றம் & மொழி அமைப்புகள்" else "Appearance & Bilingual Settings",
                    color = colors.foreground,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Warm Ivory / Smoked Charcoal Theme", color = colors.mutedForeground, fontSize = 12.sp)
                    HorizonDomeThemeToggle(isDark = isDarkTheme, onToggle = onToggleTheme)
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Interface Language (English / தமிழ்)", color = colors.mutedForeground, fontSize = 12.sp)
                    OutlinedButton(onClick = onToggleLanguage, shape = RoundedCornerShape(8.dp)) {
                        Text(if (isTamil) "Switch to English" else "தமிழ் மொழி", color = colors.primary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Reading Font Scale", color = colors.mutedForeground, fontSize = 12.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf(0.95f to "A-", 1.0f to "A", 1.1f to "A+").forEach { (scale, label) ->
                            Surface(
                                shape = RoundedCornerShape(6.dp),
                                color = if (fontScale == scale) colors.primary else colors.surface,
                                modifier = Modifier.clickable { onChangeFontScale(scale) }
                            ) {
                                Text(
                                    text = label,
                                    color = if (fontScale == scale) colors.onPrimary else colors.foreground,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                )
                            }
                        }
                    }
                }
            }
        }

        // App Updates ('Check for updates' menu item) & Firebase Cloud Messaging (FCM) Push Settings
        AppSettingsUpdateAndPushCard(
            isTamil = isTamil,
            controller = ApkUpdateManager.sharedController
        )

        // Family Care Profiles
        ClinicalHairlineCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Linked Family Care Profiles (${account.minorProfiles.size})",
                    color = colors.foreground,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold
                )
                account.minorProfiles.forEach { fm ->
                    DetailRow("${fm.fullName} (${fm.relationship})", "DOB: ${fm.dob} (${fm.age} yrs)")
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ClinicTextField(
                        value = famName,
                        onValueChange = { famName = it },
                        label = "Member Name",
                        modifier = Modifier.weight(1f)
                    )
                    ClinicTextField(
                        value = famDob,
                        onValueChange = { famDob = it },
                        label = "DOB (YYYY-MM-DD)",
                        modifier = Modifier.weight(1f)
                    )
                }
                Button(
                    onClick = {
                        val (ok, msg) = repo.addFamilyMember(
                            context = context,
                            user = user,
                            fullName = famName,
                            dob = famDob,
                            gender = "Female",
                            relationship = famRelation,
                            bloodGroup = "O+",
                            knownAllergies = "None"
                        )
                        Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                        if (ok) famName = ""
                    },
                    shape = RoundedCornerShape(8.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = colors.primary)
                ) {
                    Text("Add Family Member", color = colors.onPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }

        // DOB Correction Governance Request
        ClinicalHairlineCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "DOB Correction Request (Admin Approval)",
                    color = colors.foreground,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ClinicTextField(
                        value = requestedDob,
                        onValueChange = { requestedDob = it },
                        label = "Correct DOB (YYYY-MM-DD)",
                        modifier = Modifier.weight(1f)
                    )
                    ClinicTextField(
                        value = dobReason,
                        onValueChange = { dobReason = it },
                        label = "Reason",
                        modifier = Modifier.weight(1f)
                    )
                }
                OutlinedButton(
                    onClick = {
                        val (ok, msg) = repo.submitDobCorrectionRequest(context, user, requestedDob, dobReason)
                        Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                        if (ok) {
                            requestedDob = ""
                            dobReason = ""
                        }
                    },
                    shape = RoundedCornerShape(8.dp),
                    border = BorderStroke(1.dp, colors.primary)
                ) {
                    Text("Submit DOB Change Request", color = colors.primary, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                }
            }
        }

        // Clinic Helpdesk Support Ticket
        ClinicalHairlineCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Clinic Helpdesk & Support Tickets",
                    color = colors.foreground,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold
                )
                ClinicTextField(
                    value = ticketSubject,
                    onValueChange = { ticketSubject = it },
                    label = "Subject (e.g. Courier Tracking / Dosage Query)",
                    modifier = Modifier.fillMaxWidth()
                )
                ClinicTextField(
                    value = ticketDesc,
                    onValueChange = { ticketDesc = it },
                    label = "Message to Clinic Desk",
                    modifier = Modifier.fillMaxWidth()
                )
                Button(
                    onClick = {
                        val (ok, msg) = repo.createSupportTicket(
                            context = context,
                            user = user,
                            topic = "Clinical Support",
                            subject = ticketSubject,
                            description = ticketDesc
                        )
                        Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                        if (ok) {
                            ticketSubject = ""
                            ticketDesc = ""
                        }
                    },
                    shape = RoundedCornerShape(8.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = colors.success)
                ) {
                    Text("Send Message to Helpdesk", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}
