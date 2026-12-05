package com.example.srihomeoclinic

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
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

@Composable
fun DoctorDashboardHost(
    isTamil: Boolean,
    user: UserSession,
    repo: ClinicRepository,
    activeSection: DoctorNavSection,
    selectedApptId: String?,
    isDarkTheme: Boolean,
    fontScale: Float,
    onSelectApptForChart: (String) -> Unit,
    onToggleTheme: () -> Unit,
    onChangeFontScale: (Float) -> Unit,
    onToggleLanguage: () -> Unit,
    onSignOut: () -> Unit
) {
    val colors = SriTheme.colors
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    val allAppts = repo.appointments
    val activeQueueAppts = allAppts.filter { it.status != "Cancelled" && it.status != "Completed" }
    val currentAppt = allAppts.firstOrNull { it.id == selectedApptId }
        ?: activeQueueAppts.firstOrNull()
        ?: allAppts.firstOrNull()

    var privateNotes by remember(currentAppt?.id) {
        mutableStateOf(currentAppt?.privateClinicalNotes ?: "Constitutional evaluation: steady vital force response.")
    }
    var visibleSummary by remember(currentAppt?.id) {
        mutableStateOf(currentAppt?.patientVisibleSummary ?: "Constitutional Homoeopathic Remedy Plan")
    }
    var remedy1Name by remember(currentAppt?.id) { mutableStateOf("Arsenicum Album") }
    var remedy1Potency by remember(currentAppt?.id) { mutableStateOf("200C") }
    var remedy1Freq by remember(currentAppt?.id) { mutableStateOf("4 pills · Twice daily") }

    var remedy2Name by remember(currentAppt?.id) { mutableStateOf("Nux Vomica") }
    var remedy2Potency by remember(currentAppt?.id) { mutableStateOf("30C") }
    var remedy2Freq by remember(currentAppt?.id) { mutableStateOf("4 pills · At bedtime") }

    var dietaryText by remember(currentAppt?.id) {
        mutableStateOf("30-min clean tongue gap before/after food · Avoid raw onion, strong coffee & camphor")
    }

    var selectedDateForSlots by remember { mutableStateOf(istTodayDate()) }
    var unavailableReason by remember { mutableStateOf("Clinical Conference") }
    var replyTextMap by remember { mutableStateOf(mapOf<String, String>()) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Clinician Header Card
        ClinicalHairlineCard {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        ClinicalStatusBadge("DOCTOR CONSOLE", colors.primary, colors.accent)
                        ClinicalStatusBadge("REG: 9496", colors.success, colors.successBg)
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = user.name.ifBlank { "Dr. Sriindhuja C, BHMS, MSc (Psychology)" },
                        color = colors.foreground,
                        fontSize = 18.sp,
                        fontFamily = FontFamily.Serif,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Evening Queue 6:00 – 8:00 PM IST • Live Web Portal Sync",
                        color = colors.mutedForeground,
                        fontSize = 11.5.sp
                    )
                }
                IconButton(
                    onClick = {
                        scope.launch {
                            repo.syncFromServer(context, onlyIfChanged = false)
                            Toast.makeText(context, "Synced with Web Portal!", Toast.LENGTH_SHORT).show()
                        }
                    },
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(colors.accent)
                ) {
                    Icon(Icons.Default.Sync, contentDescription = "Sync", tint = colors.primary)
                }
            }
        }

        when (activeSection) {
            // ==========================================
            // 1. EVENING QUEUE
            // ==========================================
            DoctorNavSection.EVENING_QUEUE -> {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    ClinicalKpiCard(
                        label = "ACTIVE QUEUE",
                        value = "${activeQueueAppts.size}",
                        meta = "6:00 – 8:00 PM IST",
                        icon = Icons.Default.Groups,
                        modifier = Modifier.weight(1f),
                        valueColor = colors.primary
                    )
                    ClinicalKpiCard(
                        label = "RX ISSUED",
                        value = "${allAppts.count { it.prescriptions.isNotEmpty() }}",
                        meta = "Versioned Digital Rx",
                        icon = Icons.Default.Verified,
                        modifier = Modifier.weight(1f),
                        valueColor = colors.success
                    )
                }

                allAppts.forEach { appt ->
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
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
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
                                            text = "${appt.patientName} (${appt.patientAge}y, ${appt.patientGender})",
                                            color = colors.foreground,
                                            fontSize = 14.5.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Text(
                                            text = "${appt.date} • ${appt.slotDisplay} • ${appt.channelDisplay}",
                                            color = colors.mutedForeground,
                                            fontSize = 11.sp
                                        )
                                    }
                                }
                                QueueStatusBadge(appt.status)
                            }

                            DetailRow("Reason", appt.reason)
                            DetailRow("Symptoms", appt.symptoms)
                            DetailRow("Mobile", appt.patientMobile)

                            Row(
                                modifier = Modifier.horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                listOf("Call Answered", "Call Not Answered", "Completed", "No-Show").forEach { outcome ->
                                    OutlinedButton(
                                        onClick = {
                                            val msg = repo.recordDoctorCallOutcome(context, appt.id, outcome)
                                            Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                                        },
                                        shape = RoundedCornerShape(8.dp),
                                        border = BorderStroke(1.dp, colors.border)
                                    ) {
                                        Text(outcome, color = colors.foreground, fontSize = 10.5.sp, fontWeight = FontWeight.SemiBold)
                                    }
                                }
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Button(
                                    onClick = { onSelectApptForChart(appt.id) },
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(8.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = colors.primary)
                                ) {
                                    Icon(Icons.Default.MedicalServices, contentDescription = null, tint = colors.onPrimary, modifier = Modifier.size(15.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Open Chart & Rx", color = colors.onPrimary, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                                }
                                OutlinedButton(
                                    onClick = {
                                        openWhatsApp(context, "91${appt.patientMobile.filter(Char::isDigit).takeLast(10)}", "Hello ${appt.patientName}, Dr. Sriindhuja C from Sri Homoeo Care is ready for your consultation (${appt.token}).")
                                    },
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(8.dp),
                                    border = BorderStroke(1.dp, colors.success)
                                ) {
                                    Icon(Icons.Default.Videocam, contentDescription = null, tint = colors.success, modifier = Modifier.size(15.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Call Patient", color = colors.success, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                }
            }

            // ==========================================
            // 2. PATIENT CHART & DIGITAL RX BUILDER
            // ==========================================
            DoctorNavSection.PATIENT_CHART -> {
                if (currentAppt == null) {
                    ClinicalHairlineCard {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Text("Select a patient from the Evening Queue to open their chart.", color = colors.foreground, fontSize = 14.sp)
                        }
                    }
                } else {
                    ClinicalHairlineCard {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "ACTIVE PATIENT CHART • ${currentAppt.token}",
                                        color = colors.primary,
                                        fontSize = 10.5.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Text(
                                        text = "${currentAppt.patientName} (${currentAppt.patientAge}y • ${currentAppt.patientGender})",
                                        color = colors.foreground,
                                        fontSize = 17.sp,
                                        fontFamily = FontFamily.Serif,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                                QueueStatusBadge(currentAppt.status)
                            }
                            DetailRow("Reason", currentAppt.reason)
                            DetailRow("Symptoms", currentAppt.symptoms)
                            DetailRow("Allergies / Meds", "${currentAppt.allergies} • ${currentAppt.currentMedications}")
                        }
                    }

                    ClinicalHairlineCard {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(
                                text = "Digital Homoeopathic Prescription Pad",
                                color = colors.foreground,
                                fontSize = 16.sp,
                                fontFamily = FontFamily.Serif,
                                fontWeight = FontWeight.Bold
                            )
                            ClinicTextField(
                                value = visibleSummary,
                                onValueChange = { visibleSummary = it },
                                label = "Patient-Visible Clinical Summary / Diagnosis",
                                modifier = Modifier.fillMaxWidth()
                            )
                            ClinicTextField(
                                value = privateNotes,
                                onValueChange = { privateNotes = it },
                                label = "Doctor-Only Confidential Case Notes",
                                singleLine = false,
                                minLines = 2,
                                modifier = Modifier.fillMaxWidth()
                            )

                            Text("Primary Constitutional Remedy", color = colors.primary, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                ClinicTextField(
                                    value = remedy1Name,
                                    onValueChange = { remedy1Name = it },
                                    label = "Remedy Name",
                                    modifier = Modifier.weight(1.3f)
                                )
                                ClinicTextField(
                                    value = remedy1Potency,
                                    onValueChange = { remedy1Potency = it },
                                    label = "Potency",
                                    modifier = Modifier.weight(0.7f)
                                )
                            }
                            ClinicTextField(
                                value = remedy1Freq,
                                onValueChange = { remedy1Freq = it },
                                label = "Frequency & Dosage",
                                modifier = Modifier.fillMaxWidth()
                            )

                            Text("Complementary / Acute Remedy (Optional)", color = colors.success, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                ClinicTextField(
                                    value = remedy2Name,
                                    onValueChange = { remedy2Name = it },
                                    label = "Second Remedy",
                                    modifier = Modifier.weight(1.3f)
                                )
                                ClinicTextField(
                                    value = remedy2Potency,
                                    onValueChange = { remedy2Potency = it },
                                    label = "Potency",
                                    modifier = Modifier.weight(0.7f)
                                )
                            }
                            ClinicTextField(
                                value = remedy2Freq,
                                onValueChange = { remedy2Freq = it },
                                label = "Frequency & Timing",
                                modifier = Modifier.fillMaxWidth()
                            )

                            ClinicTextField(
                                value = dietaryText,
                                onValueChange = { dietaryText = it },
                                label = "Dietary & Regimen Guidelines",
                                modifier = Modifier.fillMaxWidth()
                            )

                            Button(
                                onClick = {
                                    val remedies = mutableListOf(
                                        ClinicRemedy(
                                            id = "rem-1-${System.currentTimeMillis()}",
                                            remedyName = remedy1Name,
                                            potency = remedy1Potency,
                                            form = "Globules",
                                            frequency = remedy1Freq,
                                            duration = "14 days"
                                        )
                                    )
                                    if (remedy2Name.isNotBlank()) {
                                        remedies.add(
                                            ClinicRemedy(
                                                id = "rem-2-${System.currentTimeMillis()}",
                                                remedyName = remedy2Name,
                                                potency = remedy2Potency,
                                                form = "Globules",
                                                frequency = remedy2Freq,
                                                duration = "14 days"
                                            )
                                        )
                                    }
                                    val (_, msg) = repo.issueVersionedPrescription(
                                        context = context,
                                        apptId = currentAppt.id,
                                        privateClinicalNotes = privateNotes,
                                        patientVisibleSummary = visibleSummary,
                                        remedies = remedies,
                                        dietaryGuidelines = dietaryText.split("·").map { it.trim() }.filter { it.isNotBlank() }
                                    )
                                    Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(48.dp),
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = colors.success)
                            ) {
                                Icon(Icons.Default.Verified, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Issue Versioned Digital Rx & Sync", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }

            // ==========================================
            // 3. REFILLS, TICKETS & LAB DOCUMENTS
            // ==========================================
            DoctorNavSection.REFILLS_ALERTS -> {
                ClinicalHairlineCard {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Refill Requests & Patient Queries (${repo.tickets.size})",
                            color = colors.foreground,
                            fontSize = 16.sp,
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold
                        )
                        repo.tickets.forEach { tkt ->
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = colors.surface,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(
                                    modifier = Modifier.padding(12.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Text("${tkt.ticketCode} • ${tkt.patientName}", color = colors.foreground, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                                        QueueStatusBadge(tkt.status)
                                    }
                                    Text(tkt.subject, color = colors.primary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                                    Text(tkt.description, color = colors.mutedForeground, fontSize = 11.5.sp)

                                    val replyMsg = replyTextMap[tkt.id] ?: ""
                                    ClinicTextField(
                                        value = replyMsg,
                                        onValueChange = { replyTextMap = replyTextMap + (tkt.id to it) },
                                        label = "Doctor Reply / Refill Approval Note",
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Button(
                                            onClick = {
                                                val (_, msg) = repo.replySupportTicket(
                                                    context = context,
                                                    ticketId = tkt.id,
                                                    senderName = "Dr. Sriindhuja C",
                                                    message = replyMsg.ifBlank { "Approved for 14-day repeat course." },
                                                    nextStatus = "Resolved"
                                                )
                                                replyTextMap = replyTextMap - tkt.id
                                                Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                                            },
                                            shape = RoundedCornerShape(8.dp),
                                            colors = ButtonDefaults.buttonColors(containerColor = colors.success)
                                        ) {
                                            Text("Approve & Resolve", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                ClinicalHairlineCard {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Patient Uploaded Lab Vault (${repo.documents.size})",
                            color = colors.foreground,
                            fontSize = 16.sp,
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold
                        )
                        repo.documents.forEach { doc ->
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = colors.surface,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(modifier = Modifier.padding(10.dp)) {
                                    Text(doc.fileName, color = colors.foreground, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                                    Text("${doc.category} • ${doc.uploadedAt.take(10)}", color = colors.mutedForeground, fontSize = 11.sp)
                                    if (doc.previewNote.isNotBlank()) {
                                        Text(doc.previewNote, color = colors.primary, fontSize = 11.5.sp)
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // ==========================================
            // 4. SCHEDULE & EVENING SLOTS
            // ==========================================
            DoctorNavSection.SCHEDULE_SLOTS -> {
                ClinicalHairlineCard {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = "Evening Clinic Slot Governance (6:00 – 8:00 PM IST)",
                            color = colors.foreground,
                            fontSize = 16.sp,
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold
                        )
                        ClinicTextField(
                            value = selectedDateForSlots,
                            onValueChange = { selectedDateForSlots = it },
                            label = "Target Date (YYYY-MM-DD)",
                            modifier = Modifier.fillMaxWidth()
                        )
                        Text("Tap any evening slot below to pause or resume booking:", color = colors.mutedForeground, fontSize = 11.5.sp)

                        CLINIC_EVENING_SLOTS.chunked(2).forEach { pair ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                pair.forEach { slot ->
                                    val paused = repo.isSlotPaused(selectedDateForSlots, slot)
                                    Surface(
                                        shape = RoundedCornerShape(8.dp),
                                        color = if (paused) colors.warningBg else colors.surface,
                                        border = BorderStroke(1.dp, if (paused) colors.warning else colors.border),
                                        modifier = Modifier
                                            .weight(1f)
                                            .clickable { repo.toggleSlotPause(context, selectedDateForSlots, slot) }
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(10.dp),
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            Text(formatSlotDisplay(slot), color = colors.foreground, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                            Text(
                                                text = if (paused) "Paused" else "Open",
                                                color = if (paused) colors.warning else colors.success,
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        HorizontalDivider(color = colors.border)
                        ClinicTextField(
                            value = unavailableReason,
                            onValueChange = { unavailableReason = it },
                            label = "Full-Day Unavailable Reason",
                            modifier = Modifier.fillMaxWidth()
                        )
                        Button(
                            onClick = {
                                repo.toggleUnavailableDate(context, selectedDateForSlots, unavailableReason)
                                Toast.makeText(context, "Updated availability for $selectedDateForSlots", Toast.LENGTH_SHORT).show()
                            },
                            shape = RoundedCornerShape(8.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = colors.primary)
                        ) {
                            Text("Toggle Full-Day Holiday / Unavailable", color = colors.onPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }

            // ==========================================
            // 5. CLINICIAN PROFILE & SETTINGS
            // ==========================================
            DoctorNavSection.CLINICIAN_PROFILE -> {
                ClinicalHairlineCard {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = "Dr. Sriindhuja C",
                            color = colors.foreground,
                            fontSize = 19.sp,
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "BHMS, MSc (Psychology) • Classical Constitutional Homoeopathy",
                            color = colors.primary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        DetailRow("Registration No.", "TN Homoeopathy Council Reg. No: 9496")
                        DetailRow("Evening Clinic Hours", "Monday – Saturday • 6:00 PM – 8:00 PM IST")
                        DetailRow("Consultation Mode", "100% Online Video / Audio Tele-Consultation")

                        HorizontalDivider(color = colors.border)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("Theme Mode", color = colors.mutedForeground, fontSize = 12.sp)
                            HorizonDomeThemeToggle(isDark = isDarkTheme, onToggle = onToggleTheme)
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("Bilingual Mode", color = colors.mutedForeground, fontSize = 12.sp)
                            OutlinedButton(onClick = onToggleLanguage, shape = RoundedCornerShape(8.dp)) {
                                Text(if (isTamil) "English" else "தமிழ்", color = colors.primary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                        OutlinedButton(
                            onClick = onSignOut,
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(8.dp),
                            border = BorderStroke(1.dp, colors.crimson)
                        ) {
                            Icon(Icons.Default.Logout, contentDescription = null, tint = colors.crimson, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Sign Out of Physician Console", color = colors.crimson, fontWeight = FontWeight.Bold)
                        }
                    }
                }

                AppSettingsUpdateAndPushCard(
                    isTamil = isTamil,
                    controller = ApkUpdateManager.sharedController
                )
            }
        }
    }
}
