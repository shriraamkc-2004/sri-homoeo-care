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
fun AdminDashboardHost(
    isTamil: Boolean,
    user: UserSession,
    repo: ClinicRepository,
    activeSection: AdminNavSection,
    isDarkTheme: Boolean,
    fontScale: Float,
    onToggleTheme: () -> Unit,
    onChangeFontScale: (Float) -> Unit,
    onToggleLanguage: () -> Unit,
    onSignOut: () -> Unit
) {
    val colors = SriTheme.colors
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var trackingMap by remember { mutableStateOf(mapOf<String, String>()) }
    var partnerMap by remember { mutableStateOf(mapOf<String, String>()) }
    var replyMap by remember { mutableStateOf(mapOf<String, String>()) }

    var emgReason by remember { mutableStateOf("Urgent Acute Care Slot") }
    var emgSlot by remember { mutableStateOf(CLINIC_EVENING_SLOTS.first()) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Admin Header Card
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
                        ClinicalStatusBadge("ADMIN & PHARMACY", colors.primary, colors.accent)
                        ClinicalStatusBadge("LIVE SYNC", colors.success, colors.successBg)
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = user.name.ifBlank { "Sri Homoeo Care Operations Desk" },
                        color = colors.foreground,
                        fontSize = 18.sp,
                        fontFamily = FontFamily.Serif,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Evening Clinic Operations • Remedy Courier Dispatch • Governance",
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
            // 1. OVERVIEW & ANALYTICS
            // ==========================================
            AdminNavSection.OVERVIEW -> {
                val completedCount = repo.appointments.count { it.status == "Completed" || it.status == "Prescription Ready" }
                val activeCount = repo.appointments.count { it.status == "Booked" || it.status == "Waiting" || it.status == "In Consultation" }
                val missedCount = repo.appointments.count { it.status == "Cancelled" || it.status == "No-Show" }
                val paidConsultsTotal = repo.appointments.filter { it.consultationFeeStatus == "Paid" }.sumOf { it.consultationFeeAmount }
                val courierTotal = repo.deliveries.sumOf { it.totalAmount }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    ClinicalKpiCard(
                        label = "ACTIVE QUEUE",
                        value = "$activeCount",
                        meta = "Evening 6–8 PM IST",
                        icon = Icons.Default.Groups,
                        modifier = Modifier.weight(1f),
                        valueColor = colors.primary
                    )
                    ClinicalKpiCard(
                        label = "REVENUE (INR)",
                        value = "₹${paidConsultsTotal + courierTotal}",
                        meta = "Consults + Pharmacy",
                        icon = Icons.Default.Payments,
                        modifier = Modifier.weight(1f),
                        valueColor = colors.success
                    )
                }

                PipelineDonutChartCard(
                    title = "Evening Consultation Pipeline",
                    subtitle = "Live breakdown of booked, completed & cancelled tokens",
                    completedCount = completedCount,
                    activeCount = activeCount,
                    missedCount = missedCount
                )

                AdminRevenueBarChartCard(
                    todayCollected = paidConsultsTotal,
                    couriersCount = repo.deliveries.size
                )

                // Emergency Slot Override Card
                ClinicalHairlineCard {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Insert Priority Emergency Token (SHC-EMG)",
                            color = colors.foreground,
                            fontSize = 15.sp,
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold
                        )
                        ClinicTextField(
                            value = emgReason,
                            onValueChange = { emgReason = it },
                            label = "Priority Reason",
                            modifier = Modifier.fillMaxWidth()
                        )
                        Button(
                            onClick = {
                                val targetPatientId = repo.patientAccounts.firstOrNull()?.id ?: ""
                                val (_, msg) = repo.insertEmergencySlot(
                                    context = context,
                                    patientUserId = targetPatientId,
                                    date = istTodayDate(),
                                    slotTime = emgSlot,
                                    reason = emgReason
                                )
                                Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                            },
                            shape = RoundedCornerShape(8.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = colors.primary)
                        ) {
                            Text("Insert Priority Evening Slot", color = colors.onPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }

            // ==========================================
            // 2. APPOINTMENTS & BILLING LEDGER
            // ==========================================
            AdminNavSection.APPOINTMENTS -> {
                ClinicalHairlineCard {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Appointments & Fee Ledger (${repo.appointments.size})",
                            color = colors.foreground,
                            fontSize = 16.sp,
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold
                        )
                        OutlinedButton(
                            onClick = { shareTextContent(context, "Appointments CSV", repo.exportAppointmentsCsv()) },
                            shape = RoundedCornerShape(8.dp)
                        ) {
                            Text("Export CSV", color = colors.primary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }

                repo.appointments.forEach { appt ->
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
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "${appt.token} • ${appt.patientName}",
                                        color = colors.foreground,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Text(
                                        text = "${appt.date} • ${appt.slotDisplay} • ₹${appt.consultationFeeAmount}",
                                        color = colors.mutedForeground,
                                        fontSize = 11.5.sp
                                    )
                                }
                                QueueStatusBadge(appt.consultationFeeStatus)
                            }

                            Row(
                                modifier = Modifier.horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                listOf("Paid" to "UPI", "Paid" to "Bank Transfer", "Pending" to "").forEach { (st, method) ->
                                    OutlinedButton(
                                        onClick = {
                                            repo.recordConsultationPayment(context, appt.id, st, method)
                                            Toast.makeText(context, "${appt.token} fee marked $st", Toast.LENGTH_SHORT).show()
                                        },
                                        shape = RoundedCornerShape(8.dp),
                                        border = BorderStroke(1.dp, colors.border)
                                    ) {
                                        Text(
                                            text = if (method.isNotBlank()) "Mark Paid ($method)" else "Mark Pending",
                                            color = colors.foreground,
                                            fontSize = 10.5.sp,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // ==========================================
            // 3. COURIERS & PHARMACY DISPATCH
            // ==========================================
            AdminNavSection.COURIERS -> {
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
                                text = "Pharmacy Remedy Courier Dispatch (${repo.deliveries.size})",
                                color = colors.foreground,
                                fontSize = 16.sp,
                                fontFamily = FontFamily.Serif,
                                fontWeight = FontWeight.Bold
                            )
                            Text("Doorstep Homoeopathy Kit Fulfillment", color = colors.mutedForeground, fontSize = 11.5.sp)
                        }
                        OutlinedButton(
                            onClick = { shareTextContent(context, "Couriers CSV", repo.exportCouriersCsv()) },
                            shape = RoundedCornerShape(8.dp)
                        ) {
                            Text("CSV", color = colors.primary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }

                repo.deliveries.forEach { del ->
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
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("${del.token} • ${del.patientName}", color = colors.foreground, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                                    Text("₹${del.totalAmount} • ${del.paymentMethod} (${del.paymentRef})", color = colors.mutedForeground, fontSize = 11.5.sp)
                                }
                                QueueStatusBadge(del.stage)
                            }
                            DetailRow("Delivery Address", del.address.formatted())

                            val curPartner = partnerMap[del.id] ?: del.courierPartner.ifBlank { "Professional Couriers" }
                            val curTracking = trackingMap[del.id] ?: del.trackingNumber.ifBlank { "SRDC-CHN-99412" }

                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                ClinicTextField(
                                    value = curPartner,
                                    onValueChange = { partnerMap = partnerMap + (del.id to it) },
                                    label = "Courier Partner",
                                    modifier = Modifier.weight(1f)
                                )
                                ClinicTextField(
                                    value = curTracking,
                                    onValueChange = { trackingMap = trackingMap + (del.id to it) },
                                    label = "AWB Tracking No.",
                                    modifier = Modifier.weight(1f)
                                )
                            }

                            Row(
                                modifier = Modifier.horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                DELIVERY_STAGES.forEach { st ->
                                    val selected = del.stage == st
                                    Surface(
                                        shape = RoundedCornerShape(6.dp),
                                        color = if (selected) colors.primary else colors.surface,
                                        border = BorderStroke(1.dp, if (selected) colors.primary else colors.border),
                                        modifier = Modifier.clickable {
                                            repo.updateDeliveryOrder(
                                                context = context,
                                                deliveryId = del.id,
                                                newStage = st,
                                                partner = curPartner,
                                                trackingNumber = curTracking,
                                                checklist = del.packingChecklist.map { it.copy(packed = true) }
                                            )
                                            Toast.makeText(context, "Courier updated: $st", Toast.LENGTH_SHORT).show()
                                        }
                                    ) {
                                        Text(
                                            text = st,
                                            color = if (selected) colors.onPrimary else colors.foreground,
                                            fontSize = 10.5.sp,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // ==========================================
            // 4. GOVERNANCE: DOB, RECOVERY, DIRECTORY & HELPDESK
            // ==========================================
            AdminNavSection.GOVERNANCE -> {
                // DOB Correction Requests
                ClinicalHairlineCard {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "DOB Correction Governance (${repo.dobRequests.size})",
                            color = colors.foreground,
                            fontSize = 15.sp,
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold
                        )
                        if (repo.dobRequests.isEmpty()) {
                            Text("No pending DOB correction requests.", color = colors.mutedForeground, fontSize = 12.sp)
                        }
                        repo.dobRequests.forEach { req ->
                            Surface(
                                shape = RoundedCornerShape(8.dp),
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
                                        Text(req.patientName, color = colors.foreground, fontSize = 13.5.sp, fontWeight = FontWeight.Bold)
                                        QueueStatusBadge(req.status)
                                    }
                                    Text("Current DOB: ${req.currentDob} → Requested: ${req.requestedDob}", color = colors.mutedForeground, fontSize = 11.5.sp)
                                    Text("Reason: ${req.reason}", color = colors.mutedForeground, fontSize = 11.5.sp)
                                    if (req.status == "Pending") {
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Button(
                                                onClick = { repo.reviewDobRequest(context, req.id, true) },
                                                shape = RoundedCornerShape(8.dp),
                                                colors = ButtonDefaults.buttonColors(containerColor = colors.success)
                                            ) {
                                                Text("Approve", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                            }
                                            OutlinedButton(
                                                onClick = { repo.reviewDobRequest(context, req.id, false) },
                                                shape = RoundedCornerShape(8.dp),
                                                border = BorderStroke(1.dp, colors.crimson)
                                            ) {
                                                Text("Reject", color = colors.crimson, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Account Recovery Requests
                ClinicalHairlineCard {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Account Recovery Requests (${repo.recoveryRequests.size})",
                            color = colors.foreground,
                            fontSize = 15.sp,
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold
                        )
                        if (repo.recoveryRequests.isEmpty()) {
                            Text("No pending account recovery requests.", color = colors.mutedForeground, fontSize = 12.sp)
                        }
                        repo.recoveryRequests.forEach { rec ->
                            Surface(
                                shape = RoundedCornerShape(8.dp),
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
                                        Text(rec.fullName, color = colors.foreground, fontSize = 13.5.sp, fontWeight = FontWeight.Bold)
                                        QueueStatusBadge(rec.status)
                                    }
                                    Text("Old: ${rec.previousContact} → New Mobile: ${rec.newMobile}", color = colors.mutedForeground, fontSize = 11.5.sp)
                                    if (rec.status == "Pending") {
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Button(
                                                onClick = { repo.reviewRecoveryRequest(context, rec.id, true) },
                                                shape = RoundedCornerShape(8.dp),
                                                colors = ButtonDefaults.buttonColors(containerColor = colors.success)
                                            ) {
                                                Text("Verify & Approve", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                            }
                                            OutlinedButton(
                                                onClick = { repo.reviewRecoveryRequest(context, rec.id, false) },
                                                shape = RoundedCornerShape(8.dp),
                                                border = BorderStroke(1.dp, colors.crimson)
                                            ) {
                                                Text("Reject", color = colors.crimson, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Helpdesk Support Tickets
                ClinicalHairlineCard {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Helpdesk Support Tickets (${repo.tickets.size})",
                            color = colors.foreground,
                            fontSize = 15.sp,
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold
                        )
                        repo.tickets.forEach { tkt ->
                            Surface(
                                shape = RoundedCornerShape(8.dp),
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

                                    val replyText = replyMap[tkt.id] ?: ""
                                    ClinicTextField(
                                        value = replyText,
                                        onValueChange = { replyMap = replyMap + (tkt.id to it) },
                                        label = "Admin Reply",
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Button(
                                        onClick = {
                                            val (_, msg) = repo.replySupportTicket(
                                                context = context,
                                                ticketId = tkt.id,
                                                senderName = "Clinic Admin",
                                                message = replyText.ifBlank { "Resolved by Clinic Operations Desk." },
                                                nextStatus = "Resolved"
                                            )
                                            replyMap = replyMap - tkt.id
                                            Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                                        },
                                        shape = RoundedCornerShape(8.dp),
                                        colors = ButtonDefaults.buttonColors(containerColor = colors.success)
                                    ) {
                                        Text("Send Reply & Resolve", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // ==========================================
            // 5. ACCOUNT & SYSTEM SETTINGS (ZERO EXPOSED URLS)
            // ==========================================
            AdminNavSection.ACCOUNT_SYSTEM -> {
                ClinicalHairlineCard {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = "System Operations & Security",
                            color = colors.foreground,
                            fontSize = 16.sp,
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold
                        )
                        DetailRow("Operator Role", "Clinic Operations Administrator")
                        DetailRow("Sync Architecture", "Bidirectional Cloud Sync (10s Live Polling)")
                        DetailRow("Registered Patients", "${repo.patientAccounts.size} Active Profiles")
                        DetailRow("Audit Log Events", "${repo.auditLogs.size} Recorded Actions")

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("Automated SMS / Queue Alerts", color = colors.foreground, fontSize = 12.5.sp)
                            Switch(
                                checked = repo.smsAutomation.enabled,
                                onCheckedChange = {
                                    repo.updateSmsAutomation(context, repo.smsAutomation.copy(enabled = it))
                                }
                            )
                        }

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
                            Text("Sign Out of Admin Console", color = colors.crimson, fontWeight = FontWeight.Bold)
                        }
                    }
                }

                // App Updates ('Check for updates' menu item) & Firebase Cloud Messaging (FCM) Push Settings
                AppSettingsUpdateAndPushCard(
                    isTamil = isTamil,
                    controller = ApkUpdateManager.sharedController
                )

                // Registered Patient Directory Card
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
                            Text(
                                text = "Patient Directory (${repo.patientAccounts.size})",
                                color = colors.foreground,
                                fontSize = 15.sp,
                                fontFamily = FontFamily.Serif,
                                fontWeight = FontWeight.Bold
                            )
                            OutlinedButton(
                                onClick = { shareTextContent(context, "Patients CSV", repo.exportPatientsCsv()) },
                                shape = RoundedCornerShape(8.dp)
                            ) {
                                Text("Export CSV", color = colors.primary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                        repo.patientAccounts.forEach { pat ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 4.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(pat.fullName, color = colors.foreground, fontSize = 13.5.sp, fontWeight = FontWeight.Bold)
                                    Text("${pat.mobile} • DOB: ${pat.dob}", color = colors.mutedForeground, fontSize = 11.sp)
                                }
                                TextButton(onClick = { repo.togglePatientAccountStatus(context, pat.id) }) {
                                    Text(
                                        text = if (pat.deactivated) "Activate" else "Deactivate",
                                        color = if (pat.deactivated) colors.success else colors.crimson,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                            HorizontalDivider(color = colors.border)
                        }
                    }
                }
            }
        }
    }
}
