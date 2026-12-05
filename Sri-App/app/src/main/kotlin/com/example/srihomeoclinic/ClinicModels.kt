package com.example.srihomeoclinic

import android.content.Context
import android.content.Intent
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

val CLINIC_EVENING_SLOTS = listOf(
    "18:00", "18:15", "18:30", "18:45", "19:00", "19:15", "19:30", "19:45"
)

val CANCELLATION_REASONS = listOf(
    "Changed plans",
    "Unavailable at time",
    "No longer need consultation",
    "Technical issue",
    "Booked by mistake",
    "Other"
)

val DOCUMENT_CATEGORIES = listOf(
    "Laboratory Reports",
    "Blood Test Reports",
    "Scan & Imaging Reports",
    "Previous Prescriptions",
    "Discharge Summaries",
    "Other Medical Documents"
)

val DELIVERY_STAGES = listOf(
    "Request Received",
    "Delivery Fee Paid",
    "Preparing Remedies",
    "Dispatched",
    "Out for Delivery",
    "Delivered"
)

enum class ClinicTab {
    HOME, BOOK, TRACK, PRESCRIPTION, PROFILE
}

enum class DoctorNavSection {
    EVENING_QUEUE,
    PATIENT_CHART,
    REFILLS_ALERTS,
    SCHEDULE_SLOTS,
    CLINICIAN_PROFILE
}

enum class AdminNavSection {
    OVERVIEW,
    APPOINTMENTS,
    COURIERS,
    GOVERNANCE,
    ACCOUNT_SYSTEM
}

data class UserSession(
    val id: String = "",
    val name: String,
    val phone: String,
    val email: String = "",
    val role: String = "patient", // patient | doctor | admin
    val dob: String = "1995-01-01",
    val gender: String = "Prefer not to say",
    val preferredLanguage: String = "en"
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("name", name)
        put("phone", phone)
        put("email", email)
        put("role", role)
        put("dob", dob)
        put("gender", gender)
        put("preferredLanguage", preferredLanguage)
    }

    companion object {
        fun fromJson(json: JSONObject): UserSession = UserSession(
            id = json.optString("id", ""),
            name = json.optString("name", "Clinic User"),
            phone = json.optString("phone", ""),
            email = json.optString("email", ""),
            role = json.optString("role", "patient"),
            dob = json.optString("dob", "1995-01-01"),
            gender = json.optString("gender", "Prefer not to say"),
            preferredLanguage = json.optString("preferredLanguage", "en")
        )
    }
}

data class ClinicSavedAddress(
    val id: String,
    val label: String,
    val doorNo: String,
    val street: String,
    val town: String,
    val city: String,
    val state: String,
    val pinCode: String,
    val isDefault: Boolean = false
) {
    fun formatted(): String =
        listOf(doorNo, street, town, city, "$state - $pinCode")
            .filter { it.isNotBlank() }
            .joinToString(", ")

    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("label", label)
        put("doorNo", doorNo)
        put("street", street)
        put("town", town)
        put("city", city)
        put("state", state)
        put("pinCode", pinCode)
        put("isDefault", isDefault)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicSavedAddress = ClinicSavedAddress(
            id = j.optString("id", "addr-${System.currentTimeMillis()}"),
            label = j.optString("label", "Home"),
            doorNo = j.optString("doorNo", ""),
            street = j.optString("street", ""),
            town = j.optString("town", ""),
            city = j.optString("city", ""),
            state = j.optString("state", "Tamil Nadu"),
            pinCode = j.optString("pinCode", ""),
            isDefault = j.optBoolean("isDefault", false)
        )
    }
}

data class ClinicEmergencyContact(
    val name: String,
    val relationship: String,
    val mobile: String
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("name", name)
        put("relationship", relationship)
        put("mobile", mobile)
    }

    companion object {
        fun fromJson(j: JSONObject?): ClinicEmergencyContact? {
            if (j == null) return null
            val name = j.optString("name", "")
            val mobile = j.optString("mobile", "")
            if (name.isBlank() && mobile.isBlank()) return null
            return ClinicEmergencyContact(
                name = name,
                relationship = j.optString("relationship", "Family"),
                mobile = mobile
            )
        }
    }
}

data class ClinicMinorProfile(
    val id: String,
    val fullName: String,
    val dob: String,
    val gender: String,
    val relationship: String,
    val bloodGroup: String = "",
    val knownAllergies: String = "",
    val isMinor: Boolean = true,
    val guardianConsentAt: String = "",
    val handoverNotified: Boolean = false
) {
    val age: Int get() = calculateAgeFromDob(dob)

    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("fullName", fullName)
        put("dob", dob)
        put("gender", gender)
        put("relationship", relationship)
        if (bloodGroup.isNotBlank()) put("bloodGroup", bloodGroup)
        if (knownAllergies.isNotBlank()) put("knownAllergies", knownAllergies)
        put("isMinor", isMinor)
        put("guardianConsentAt", guardianConsentAt)
        put("handoverNotified", handoverNotified)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicMinorProfile = ClinicMinorProfile(
            id = j.optString("id", "fam-${System.currentTimeMillis()}"),
            fullName = j.optString("fullName", "Family Member"),
            dob = j.optString("dob", "2018-01-01"),
            gender = j.optString("gender", "Prefer not to say"),
            relationship = j.optString("relationship", "Child"),
            bloodGroup = j.optString("bloodGroup", ""),
            knownAllergies = j.optString("knownAllergies", ""),
            isMinor = j.optBoolean("isMinor", calculateAgeFromDob(j.optString("dob", "2018-01-01")) < 18),
            guardianConsentAt = j.optString("guardianConsentAt", ""),
            handoverNotified = j.optBoolean("handoverNotified", false)
        )
    }
}

data class ClinicNotificationPrefs(
    val whatsapp: Boolean = true,
    val sms: Boolean = true,
    val email: Boolean = true,
    val inApp: Boolean = true,
    val push: Boolean = true
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("whatsapp", whatsapp)
        put("sms", sms)
        put("email", email)
        put("inApp", inApp)
        put("push", push)
    }

    companion object {
        fun fromJson(j: JSONObject?): ClinicNotificationPrefs {
            if (j == null) return ClinicNotificationPrefs()
            return ClinicNotificationPrefs(
                whatsapp = j.optBoolean("whatsapp", true),
                sms = j.optBoolean("sms", true),
                email = j.optBoolean("email", true),
                inApp = j.optBoolean("inApp", true),
                push = j.optBoolean("push", true)
            )
        }
    }
}

data class ClinicUserAccount(
    val id: String,
    val role: String,
    val fullName: String,
    val username: String = "",
    val dob: String = "1995-01-01",
    val gender: String = "Prefer not to say",
    val mobile: String = "",
    val email: String = "",
    val preferredLanguage: String = "en",
    val occupation: String = "",
    val addresses: List<ClinicSavedAddress> = emptyList(),
    val emergencyContact: ClinicEmergencyContact? = null,
    val minorProfiles: List<ClinicMinorProfile> = emptyList(),
    val notificationPrefs: ClinicNotificationPrefs = ClinicNotificationPrefs(),
    val deactivated: Boolean = false,
    val mobileVerified: Boolean = true,
    val emailVerified: Boolean = true,
    val noShowCount: Int = 0,
    val createdAt: String = ""
) {
    val age: Int get() = calculateAgeFromDob(dob)

    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("role", role)
        put("fullName", fullName)
        if (username.isNotBlank()) put("username", username)
        put("dob", dob)
        put("gender", gender)
        put("mobile", mobile)
        put("email", email)
        put("password", "")
        put("preferredLanguage", preferredLanguage)
        if (occupation.isNotBlank()) put("occupation", occupation)
        put("addresses", JSONArray(addresses.map { it.toJson() }))
        if (emergencyContact != null) put("emergencyContact", emergencyContact.toJson())
        put("minorProfiles", JSONArray(minorProfiles.map { it.toJson() }))
        put("trustedDevices", JSONArray())
        put("consents", JSONObject().apply {
            val now = createdAt.ifBlank { istNowIso() }
            put("termsAcceptedAt", now)
            put("privacyAcceptedAt", now)
            put("telehealthDisclaimerAt", now)
            put("dataProcessingAt", now)
            put("marketingOptIn", false)
            put("marketingUpdatedAt", now)
        })
        put("notificationPrefs", notificationPrefs.toJson())
        put("deactivated", deactivated)
        put("mobileVerified", mobileVerified)
        put("emailVerified", emailVerified)
        put("noShowCount", noShowCount)
        put("createdAt", createdAt.ifBlank { istNowIso() })
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicUserAccount {
            val addrs = mutableListOf<ClinicSavedAddress>()
            j.optJSONArray("addresses")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let { addrs.add(ClinicSavedAddress.fromJson(it)) }
                }
            }
            val minors = mutableListOf<ClinicMinorProfile>()
            j.optJSONArray("minorProfiles")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let { minors.add(ClinicMinorProfile.fromJson(it)) }
                }
            }
            return ClinicUserAccount(
                id = j.optString("id", ""),
                role = j.optString("role", "patient"),
                fullName = j.optString("fullName", "Clinic User"),
                username = j.optString("username", ""),
                dob = j.optString("dob", "1995-01-01"),
                gender = j.optString("gender", "Prefer not to say"),
                mobile = j.optString("mobile", ""),
                email = j.optString("email", ""),
                preferredLanguage = j.optString("preferredLanguage", "en"),
                occupation = j.optString("occupation", ""),
                addresses = addrs,
                emergencyContact = ClinicEmergencyContact.fromJson(j.optJSONObject("emergencyContact")),
                minorProfiles = minors,
                notificationPrefs = ClinicNotificationPrefs.fromJson(j.optJSONObject("notificationPrefs")),
                deactivated = j.optBoolean("deactivated", false),
                mobileVerified = j.optBoolean("mobileVerified", true),
                emailVerified = j.optBoolean("emailVerified", true),
                noShowCount = j.optInt("noShowCount", 0),
                createdAt = j.optString("createdAt", "")
            )
        }
    }
}

data class ClinicCallAttempt(
    val attemptNumber: Int,
    val timestamp: String,
    val outcome: String,
    val channel: String,
    val doctorId: String
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("attemptNumber", attemptNumber)
        put("timestamp", timestamp)
        put("outcome", outcome)
        put("channel", channel)
        put("doctorId", doctorId)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicCallAttempt = ClinicCallAttempt(
            attemptNumber = j.optInt("attemptNumber", 1),
            timestamp = j.optString("timestamp", ""),
            outcome = j.optString("outcome", "Call Answered"),
            channel = j.optString("channel", "whatsapp_video"),
            doctorId = j.optString("doctorId", "usr-doctor")
        )
    }
}

data class ClinicFeedback(
    val consultationRating: Int,
    val platformRating: Int,
    val comment: String,
    val highlights: List<String> = emptyList(),
    val doctorOnlyVisibility: Boolean = true,
    val doctorReviewedAt: String = "",
    val doctorPrivateReflection: String = "",
    val submittedAt: String = "",
    val updatedAt: String = "",
    val hiddenByAdmin: Boolean = false
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("consultationRating", consultationRating)
        put("platformRating", platformRating)
        put("comment", comment)
        if (highlights.isNotEmpty()) put("highlights", JSONArray(highlights))
        put("doctorOnlyVisibility", true)
        if (doctorReviewedAt.isNotBlank()) put("doctorReviewedAt", doctorReviewedAt)
        if (doctorPrivateReflection.isNotBlank()) put("doctorPrivateReflection", doctorPrivateReflection)
        put("submittedAt", submittedAt)
        if (updatedAt.isNotBlank()) put("updatedAt", updatedAt)
        put("hiddenByAdmin", hiddenByAdmin)
    }

    companion object {
        fun fromJson(j: JSONObject?): ClinicFeedback? {
            if (j == null) return null
            val hl = mutableListOf<String>()
            j.optJSONArray("highlights")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optString(i).takeIf(String::isNotBlank)?.let { hl.add(it) }
                }
            }
            return ClinicFeedback(
                consultationRating = j.optInt("consultationRating", 0),
                platformRating = j.optInt("platformRating", 0),
                comment = j.optString("comment", ""),
                highlights = hl,
                doctorOnlyVisibility = j.optBoolean("doctorOnlyVisibility", true),
                doctorReviewedAt = j.optString("doctorReviewedAt", ""),
                doctorPrivateReflection = j.optString("doctorPrivateReflection", ""),
                submittedAt = j.optString("submittedAt", ""),
                updatedAt = j.optString("updatedAt", ""),
                hiddenByAdmin = j.optBoolean("hiddenByAdmin", false)
            )
        }
    }
}

data class ClinicRemedy(
    val id: String,
    val remedyName: String,
    val potency: String,
    val form: String = "Globules",
    val frequency: String = "4 pills · 3 times daily",
    val duration: String = "14 days",
    val instructions: String = "30 mins before food; avoid coffee/mint"
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("remedyName", remedyName)
        put("potency", potency)
        put("form", form)
        put("frequency", frequency)
        put("duration", duration)
        if (instructions.isNotBlank()) put("instructions", instructions)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicRemedy = ClinicRemedy(
            id = j.optString("id", "rem-${System.currentTimeMillis()}"),
            remedyName = j.optString("remedyName", "Constitutional Remedy"),
            potency = j.optString("potency", "200C"),
            form = j.optString("form", "Globules"),
            frequency = j.optString("frequency", "4 pills · 3 times daily"),
            duration = j.optString("duration", "14 days"),
            instructions = j.optString("instructions", "")
        )
    }
}

data class ClinicPrescriptionVersion(
    val id: String,
    val version: Int,
    val isCurrent: Boolean,
    val issuedAt: String,
    val issuedBy: String,
    val remedies: List<ClinicRemedy>,
    val dietaryGuidelines: List<String>,
    val externalPdfName: String = "",
    val patientSummaryNote: String,
    val acknowledgedAt: String = ""
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("version", version)
        put("isCurrent", isCurrent)
        put("issuedAt", issuedAt)
        put("issuedBy", issuedBy)
        put("remedies", JSONArray(remedies.map { it.toJson() }))
        put("dietaryGuidelines", JSONArray(dietaryGuidelines))
        if (externalPdfName.isNotBlank()) put("externalPdfName", externalPdfName)
        put("patientSummaryNote", patientSummaryNote)
        if (acknowledgedAt.isNotBlank()) put("acknowledgedAt", acknowledgedAt)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicPrescriptionVersion {
            val rems = mutableListOf<ClinicRemedy>()
            j.optJSONArray("remedies")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let { rems.add(ClinicRemedy.fromJson(it)) }
                }
            }
            val diet = mutableListOf<String>()
            j.optJSONArray("dietaryGuidelines")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optString(i).takeIf(String::isNotBlank)?.let { diet.add(it) }
                }
            }
            return ClinicPrescriptionVersion(
                id = j.optString("id", "rx-${System.currentTimeMillis()}"),
                version = j.optInt("version", 1),
                isCurrent = j.optBoolean("isCurrent", true),
                issuedAt = j.optString("issuedAt", ""),
                issuedBy = j.optString("issuedBy", "Dr. Sriindhuja C"),
                remedies = rems,
                dietaryGuidelines = diet,
                externalPdfName = j.optString("externalPdfName", ""),
                patientSummaryNote = j.optString("patientSummaryNote", ""),
                acknowledgedAt = j.optString("acknowledgedAt", "")
            )
        }
    }
}

data class ClinicAppointment(
    val id: String = "apt-1",
    val token: String = "SHC-101",
    val date: String = "2026-11-29",
    val slotTime: String = "18:00",
    val patientUserId: String = "usr-1",
    val profileId: String = "usr-1",
    val patientName: String = "Patient",
    val patientAge: Int = 30,
    val patientGender: String = "Female",
    val patientMobile: String = "9876543210",
    val patientEmail: String = "",
    val callChannel: String = "whatsapp_video",
    val reason: String = "Consultation",
    val symptoms: String = "General",
    val duration: String = "14 days",
    val currentMedications: String = "None",
    val allergies: String = "None",
    val patientNote: String = "",
    val emergencyContact: ClinicEmergencyContact? = null,
    val attachedDocumentIds: List<String> = emptyList(),
    val status: String = "Booked",
    val rescheduleCount: Int = 0,
    val cancellationReason: String = "",
    val cancellationNote: String = "",
    val cancelledAt: String = "",
    val callAttempts: List<ClinicCallAttempt> = emptyList(),
    val privateClinicalNotes: String = "",
    val patientVisibleSummary: String = "",
    val prescriptions: List<ClinicPrescriptionVersion> = emptyList(),
    val consultationFeeAmount: Int = 500,
    val consultationFeeStatus: String = "Pending",
    val consultationFeeMethod: String = "",
    val consultationFeeRecordedAt: String = "",
    val feedback: ClinicFeedback? = null,
    val checkedInAt: String = "",
    val checkedInVia: String = "",
    val checkInDeskCode: String = "",
    val createdAt: String = ""
) {
    val slotDisplay: String get() = formatSlotDisplay(slotTime)
    val channelDisplay: String get() = formatChannelDisplay(callChannel)
    val currentRx: ClinicPrescriptionVersion?
        get() = prescriptions.lastOrNull { it.isCurrent } ?: prescriptions.lastOrNull()

    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("token", token)
        put("date", date)
        put("slotTime", slotTime)
        put("patientUserId", patientUserId)
        put("profileId", profileId)
        put("patientName", patientName)
        put("patientAge", patientAge)
        put("patientGender", patientGender)
        put("patientMobile", patientMobile)
        put("patientEmail", patientEmail)
        put("callChannel", callChannel)
        put("reason", reason)
        put("symptoms", symptoms)
        put("duration", duration)
        put("currentMedications", currentMedications)
        put("allergies", allergies)
        if (patientNote.isNotBlank()) put("patientNote", patientNote)
        if (emergencyContact != null) put("emergencyContact", emergencyContact.toJson())
        put("attachedDocumentIds", JSONArray(attachedDocumentIds))
        put("status", status)
        put("rescheduleCount", rescheduleCount)
        if (cancellationReason.isNotBlank()) put("cancellationReason", cancellationReason)
        if (cancellationNote.isNotBlank()) put("cancellationNote", cancellationNote)
        if (cancelledAt.isNotBlank()) put("cancelledAt", cancelledAt)
        put("callAttempts", JSONArray(callAttempts.map { it.toJson() }))
        put("privateClinicalNotes", privateClinicalNotes)
        put("patientVisibleSummary", patientVisibleSummary)
        put("prescriptions", JSONArray(prescriptions.map { it.toJson() }))
        put("consultationFeeAmount", consultationFeeAmount)
        put("consultationFeeStatus", consultationFeeStatus)
        if (consultationFeeMethod.isNotBlank()) put("consultationFeeMethod", consultationFeeMethod)
        if (consultationFeeRecordedAt.isNotBlank()) put("consultationFeeRecordedAt", consultationFeeRecordedAt)
        if (feedback != null) put("feedback", feedback.toJson())
        if (checkedInAt.isNotBlank()) put("checkedInAt", checkedInAt)
        if (checkedInVia.isNotBlank()) put("checkedInVia", checkedInVia)
        if (checkInDeskCode.isNotBlank()) put("checkInDeskCode", checkInDeskCode)
        put("createdAt", createdAt.ifBlank { istNowIso() })
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicAppointment {
            val docs = mutableListOf<String>()
            j.optJSONArray("attachedDocumentIds")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optString(i).takeIf(String::isNotBlank)?.let { docs.add(it) }
                }
            }
            val attempts = mutableListOf<ClinicCallAttempt>()
            j.optJSONArray("callAttempts")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let { attempts.add(ClinicCallAttempt.fromJson(it)) }
                }
            }
            val rxList = mutableListOf<ClinicPrescriptionVersion>()
            j.optJSONArray("prescriptions")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let { rxList.add(ClinicPrescriptionVersion.fromJson(it)) }
                }
            }
            return ClinicAppointment(
                id = j.optString("id", "apt-${System.currentTimeMillis()}"),
                token = j.optString("token", "SHC-001"),
                date = j.optString("date", istTodayDate()),
                slotTime = j.optString("slotTime", "18:00"),
                patientUserId = j.optString("patientUserId", ""),
                profileId = j.optString("profileId", ""),
                patientName = j.optString("patientName", "Patient"),
                patientAge = j.optInt("patientAge", 30),
                patientGender = j.optString("patientGender", "Prefer not to say"),
                patientMobile = j.optString("patientMobile", ""),
                patientEmail = j.optString("patientEmail", ""),
                callChannel = j.optString("callChannel", "whatsapp_video"),
                reason = j.optString("reason", ""),
                symptoms = j.optString("symptoms", ""),
                duration = j.optString("duration", ""),
                currentMedications = j.optString("currentMedications", ""),
                allergies = j.optString("allergies", ""),
                patientNote = j.optString("patientNote", ""),
                emergencyContact = ClinicEmergencyContact.fromJson(j.optJSONObject("emergencyContact")),
                attachedDocumentIds = docs,
                status = j.optString("status", "Booked"),
                rescheduleCount = j.optInt("rescheduleCount", 0),
                cancellationReason = j.optString("cancellationReason", ""),
                cancellationNote = j.optString("cancellationNote", ""),
                cancelledAt = j.optString("cancelledAt", ""),
                callAttempts = attempts,
                privateClinicalNotes = j.optString("privateClinicalNotes", ""),
                patientVisibleSummary = j.optString("patientVisibleSummary", ""),
                prescriptions = rxList,
                consultationFeeAmount = j.optInt("consultationFeeAmount", 500),
                consultationFeeStatus = j.optString("consultationFeeStatus", "Pending"),
                consultationFeeMethod = j.optString("consultationFeeMethod", ""),
                consultationFeeRecordedAt = j.optString("consultationFeeRecordedAt", ""),
                feedback = ClinicFeedback.fromJson(j.optJSONObject("feedback")),
                checkedInAt = j.optString("checkedInAt", ""),
                checkedInVia = j.optString("checkedInVia", ""),
                checkInDeskCode = j.optString("checkInDeskCode", ""),
                createdAt = j.optString("createdAt", "")
            )
        }
    }
}

data class ClinicDocument(
    val id: String,
    val patientUserId: String,
    val profileId: String,
    val appointmentId: String = "",
    val fileName: String,
    val mimeType: String = "application/pdf",
    val sizeBytes: Long = 128_000,
    val category: String,
    val source: String = "patient_upload",
    val uploadedAt: String,
    val previewNote: String = ""
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("patientUserId", patientUserId)
        put("profileId", profileId)
        if (appointmentId.isNotBlank()) put("appointmentId", appointmentId)
        put("fileName", fileName)
        put("mimeType", mimeType)
        put("sizeBytes", sizeBytes)
        put("category", category)
        put("source", source)
        put("uploadedAt", uploadedAt)
        if (previewNote.isNotBlank()) put("previewNote", previewNote)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicDocument = ClinicDocument(
            id = j.optString("id", "doc-${System.currentTimeMillis()}"),
            patientUserId = j.optString("patientUserId", ""),
            profileId = j.optString("profileId", ""),
            appointmentId = j.optString("appointmentId", ""),
            fileName = j.optString("fileName", "report.pdf"),
            mimeType = j.optString("mimeType", "application/pdf"),
            sizeBytes = j.optLong("sizeBytes", 102400L),
            category = j.optString("category", "Laboratory Reports"),
            source = j.optString("source", "patient_upload"),
            uploadedAt = j.optString("uploadedAt", ""),
            previewNote = j.optString("previewNote", "")
        )
    }
}

data class ClinicWaitlistEntry(
    val id: String,
    val date: String,
    val patientUserId: String,
    val profileId: String,
    val patientName: String,
    val joinedAt: String,
    val offerExpiresAt: String = ""
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("date", date)
        put("patientUserId", patientUserId)
        put("profileId", profileId)
        put("patientName", patientName)
        put("joinedAt", joinedAt)
        if (offerExpiresAt.isNotBlank()) put("offerExpiresAt", offerExpiresAt)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicWaitlistEntry = ClinicWaitlistEntry(
            id = j.optString("id", "wl-${System.currentTimeMillis()}"),
            date = j.optString("date", istTodayDate()),
            patientUserId = j.optString("patientUserId", ""),
            profileId = j.optString("profileId", ""),
            patientName = j.optString("patientName", "Patient"),
            joinedAt = j.optString("joinedAt", ""),
            offerExpiresAt = j.optString("offerExpiresAt", "")
        )
    }
}

data class ClinicPackingItem(
    val remedyName: String,
    val packed: Boolean = false
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("remedyName", remedyName)
        put("packed", packed)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicPackingItem = ClinicPackingItem(
            remedyName = j.optString("remedyName", "Remedy"),
            packed = j.optBoolean("packed", false)
        )
    }
}

data class ClinicDeliveryOrder(
    val id: String,
    val appointmentId: String,
    val prescriptionId: String,
    val patientUserId: String,
    val patientName: String,
    val token: String,
    val address: ClinicSavedAddress,
    val remediesCost: Int,
    val packagingFee: Int,
    val courierCharge: Int,
    val totalAmount: Int,
    val paymentMethod: String = "UPI",
    val paymentRef: String = "",
    val paidAt: String = "",
    val stage: String = "Request Received",
    val packingChecklist: List<ClinicPackingItem> = emptyList(),
    val courierPartner: String = "",
    val trackingNumber: String = "",
    val dispatchedAt: String = "",
    val deliveredAt: String = "",
    val createdAt: String = ""
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("appointmentId", appointmentId)
        put("prescriptionId", prescriptionId)
        put("patientUserId", patientUserId)
        put("patientName", patientName)
        put("token", token)
        put("address", address.toJson())
        put("remediesCost", remediesCost)
        put("packagingFee", packagingFee)
        put("courierCharge", courierCharge)
        put("totalAmount", totalAmount)
        if (paymentMethod.isNotBlank()) put("paymentMethod", paymentMethod)
        if (paymentRef.isNotBlank()) put("paymentRef", paymentRef)
        if (paidAt.isNotBlank()) put("paidAt", paidAt)
        put("stage", stage)
        put("packingChecklist", JSONArray(packingChecklist.map { it.toJson() }))
        if (courierPartner.isNotBlank()) put("courierPartner", courierPartner)
        if (trackingNumber.isNotBlank()) put("trackingNumber", trackingNumber)
        if (dispatchedAt.isNotBlank()) put("dispatchedAt", dispatchedAt)
        if (deliveredAt.isNotBlank()) put("deliveredAt", deliveredAt)
        put("createdAt", createdAt.ifBlank { istNowIso() })
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicDeliveryOrder {
            val checklist = mutableListOf<ClinicPackingItem>()
            j.optJSONArray("packingChecklist")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let { checklist.add(ClinicPackingItem.fromJson(it)) }
                }
            }
            val addr = j.optJSONObject("address")?.let { ClinicSavedAddress.fromJson(it) }
                ?: ClinicSavedAddress("addr", "Home", "", "", "", "Tamil Nadu", "Tamil Nadu", "", true)
            return ClinicDeliveryOrder(
                id = j.optString("id", "del-${System.currentTimeMillis()}"),
                appointmentId = j.optString("appointmentId", ""),
                prescriptionId = j.optString("prescriptionId", ""),
                patientUserId = j.optString("patientUserId", ""),
                patientName = j.optString("patientName", "Patient"),
                token = j.optString("token", "SHC-001"),
                address = addr,
                remediesCost = j.optInt("remediesCost", 350),
                packagingFee = j.optInt("packagingFee", 30),
                courierCharge = j.optInt("courierCharge", 70),
                totalAmount = j.optInt("totalAmount", 450),
                paymentMethod = j.optString("paymentMethod", "UPI"),
                paymentRef = j.optString("paymentRef", ""),
                paidAt = j.optString("paidAt", ""),
                stage = j.optString("stage", "Request Received"),
                packingChecklist = checklist,
                courierPartner = j.optString("courierPartner", ""),
                trackingNumber = j.optString("trackingNumber", ""),
                dispatchedAt = j.optString("dispatchedAt", ""),
                deliveredAt = j.optString("deliveredAt", ""),
                createdAt = j.optString("createdAt", "")
            )
        }
    }
}

data class ClinicNotificationItem(
    val id: String,
    val userId: String,
    val category: String,
    val title: String,
    val message: String,
    val read: Boolean,
    val channelUsed: String,
    val createdAt: String
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("userId", userId)
        put("category", category)
        put("title", title)
        put("message", message)
        put("read", read)
        put("channelUsed", channelUsed)
        put("createdAt", createdAt)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicNotificationItem = ClinicNotificationItem(
            id = j.optString("id", "not-${System.currentTimeMillis()}"),
            userId = j.optString("userId", ""),
            category = j.optString("category", "General"),
            title = j.optString("title", "Clinic Alert"),
            message = j.optString("message", ""),
            read = j.optBoolean("read", false),
            channelUsed = j.optString("channelUsed", "In-App"),
            createdAt = j.optString("createdAt", "")
        )
    }
}

data class ClinicTicketReply(
    val id: String,
    val sender: String,
    val message: String,
    val at: String
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("sender", sender)
        put("message", message)
        put("at", at)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicTicketReply = ClinicTicketReply(
            id = j.optString("id", "rep-${System.currentTimeMillis()}"),
            sender = j.optString("sender", "Clinic"),
            message = j.optString("message", ""),
            at = j.optString("at", "")
        )
    }
}

data class ClinicSupportTicket(
    val id: String,
    val ticketCode: String,
    val patientUserId: String,
    val patientName: String,
    val topic: String,
    val subject: String,
    val description: String,
    val attachmentName: String = "",
    val status: String = "Submitted",
    val replies: List<ClinicTicketReply> = emptyList(),
    val createdAt: String = "",
    val updatedAt: String = ""
) {
    val isRefillRequest: Boolean
        get() = ticketCode.startsWith("SHC-RFL") ||
            subject.contains("refill", ignoreCase = true)

    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("ticketCode", ticketCode)
        put("patientUserId", patientUserId)
        put("patientName", patientName)
        put("topic", topic)
        put("subject", subject)
        put("description", description)
        if (attachmentName.isNotBlank()) put("attachmentName", attachmentName)
        put("status", status)
        put("replies", JSONArray(replies.map { it.toJson() }))
        put("createdAt", createdAt.ifBlank { istNowIso() })
        put("updatedAt", updatedAt.ifBlank { istNowIso() })
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicSupportTicket {
            val reps = mutableListOf<ClinicTicketReply>()
            j.optJSONArray("replies")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let { reps.add(ClinicTicketReply.fromJson(it)) }
                }
            }
            return ClinicSupportTicket(
                id = j.optString("id", "tkt-${System.currentTimeMillis()}"),
                ticketCode = j.optString("ticketCode", "SHC-SUP-101"),
                patientUserId = j.optString("patientUserId", ""),
                patientName = j.optString("patientName", "Patient"),
                topic = j.optString("topic", "Prescription"),
                subject = j.optString("subject", ""),
                description = j.optString("description", ""),
                attachmentName = j.optString("attachmentName", ""),
                status = j.optString("status", "Submitted"),
                replies = reps,
                createdAt = j.optString("createdAt", ""),
                updatedAt = j.optString("updatedAt", "")
            )
        }
    }
}

data class ClinicDobRequest(
    val id: String,
    val patientUserId: String,
    val patientName: String,
    val currentDob: String,
    val requestedDob: String,
    val reason: String,
    val status: String,
    val createdAt: String,
    val reviewedAt: String = ""
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("patientUserId", patientUserId)
        put("patientName", patientName)
        put("currentDob", currentDob)
        put("requestedDob", requestedDob)
        put("reason", reason)
        put("status", status)
        put("createdAt", createdAt)
        if (reviewedAt.isNotBlank()) put("reviewedAt", reviewedAt)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicDobRequest = ClinicDobRequest(
            id = j.optString("id", "dob-${System.currentTimeMillis()}"),
            patientUserId = j.optString("patientUserId", ""),
            patientName = j.optString("patientName", "Patient"),
            currentDob = j.optString("currentDob", ""),
            requestedDob = j.optString("requestedDob", ""),
            reason = j.optString("reason", ""),
            status = j.optString("status", "Pending"),
            createdAt = j.optString("createdAt", ""),
            reviewedAt = j.optString("reviewedAt", "")
        )
    }
}

data class ClinicRecoveryRequest(
    val id: String,
    val fullName: String,
    val previousContact: String,
    val newMobile: String,
    val newEmail: String,
    val identityNote: String,
    val status: String,
    val createdAt: String,
    val reviewedAt: String = ""
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("fullName", fullName)
        put("previousContact", previousContact)
        put("newMobile", newMobile)
        put("newEmail", newEmail)
        put("identityNote", identityNote)
        put("status", status)
        put("createdAt", createdAt)
        if (reviewedAt.isNotBlank()) put("reviewedAt", reviewedAt)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicRecoveryRequest = ClinicRecoveryRequest(
            id = j.optString("id", "rec-${System.currentTimeMillis()}"),
            fullName = j.optString("fullName", "Patient"),
            previousContact = j.optString("previousContact", ""),
            newMobile = j.optString("newMobile", ""),
            newEmail = j.optString("newEmail", ""),
            identityNote = j.optString("identityNote", ""),
            status = j.optString("status", "Pending"),
            createdAt = j.optString("createdAt", ""),
            reviewedAt = j.optString("reviewedAt", "")
        )
    }
}

data class ClinicAuditEvent(
    val id: String,
    val actorId: String,
    val actorName: String,
    val actorRole: String,
    val action: String,
    val targetPatientId: String = "",
    val details: String,
    val timestamp: String
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("actorId", actorId)
        put("actorName", actorName)
        put("actorRole", actorRole)
        put("action", action)
        if (targetPatientId.isNotBlank()) put("targetPatientId", targetPatientId)
        put("details", details)
        put("timestamp", timestamp)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicAuditEvent = ClinicAuditEvent(
            id = j.optString("id", "aud-${System.currentTimeMillis()}"),
            actorId = j.optString("actorId", "system"),
            actorName = j.optString("actorName", "Clinic"),
            actorRole = j.optString("actorRole", "system"),
            action = j.optString("action", "EVENT"),
            targetPatientId = j.optString("targetPatientId", ""),
            details = j.optString("details", ""),
            timestamp = j.optString("timestamp", "")
        )
    }
}

data class ClinicUnavailableDate(
    val date: String,
    val reason: String,
    val setBy: String = "doctor"
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("date", date)
        put("reason", reason)
        put("setBy", setBy)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicUnavailableDate = ClinicUnavailableDate(
            date = j.optString("date", ""),
            reason = j.optString("reason", "Clinic Unavailable"),
            setBy = j.optString("setBy", "doctor")
        )
    }
}

data class ClinicSmsAutomation(
    val enabled: Boolean = true,
    val autoBookingConfirmation: Boolean = true,
    val autoAppointmentReminder: Boolean = true,
    val reminderLeadMinutes: Int = 30,
    val autoQueuePositionUpdates: Boolean = true,
    val notifyTopNInQueue: Int = 3
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("enabled", enabled)
        put("autoBookingConfirmation", autoBookingConfirmation)
        put("autoAppointmentReminder", autoAppointmentReminder)
        put("reminderLeadMinutes", reminderLeadMinutes)
        put("autoQueuePositionUpdates", autoQueuePositionUpdates)
        put("notifyTopNInQueue", notifyTopNInQueue)
    }

    companion object {
        fun fromJson(j: JSONObject?): ClinicSmsAutomation {
            if (j == null) return ClinicSmsAutomation()
            return ClinicSmsAutomation(
                enabled = j.optBoolean("enabled", true),
                autoBookingConfirmation = j.optBoolean("autoBookingConfirmation", true),
                autoAppointmentReminder = j.optBoolean("autoAppointmentReminder", true),
                reminderLeadMinutes = j.optInt("reminderLeadMinutes", 30),
                autoQueuePositionUpdates = j.optBoolean("autoQueuePositionUpdates", true),
                notifyTopNInQueue = j.optInt("notifyTopNInQueue", 3)
            )
        }
    }
}

data class ClinicWellnessLog(
    val id: String,
    val date: String,
    val sleepHours: Double,
    val mood: String,
    val stressLevel: Int,
    val notes: String,
    val loggedAt: String
) {
    val compositePercent: Int
        get() {
            val sleepScore = ((sleepHours / 8.0) * 50.0).coerceIn(10.0, 50.0)
            val calmScore = (((11 - stressLevel).coerceIn(1, 10) / 10.0) * 50.0)
            return (sleepScore + calmScore).toInt().coerceIn(5, 100)
        }

    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("date", date)
        put("sleepHours", sleepHours)
        put("mood", mood)
        put("stressLevel", stressLevel)
        put("notes", notes)
        put("loggedAt", loggedAt)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicWellnessLog = ClinicWellnessLog(
            id = j.optString("id", "wl-${System.currentTimeMillis()}"),
            date = j.optString("date", istTodayDate()),
            sleepHours = j.optDouble("sleepHours", 7.0),
            mood = j.optString("mood", "Balanced"),
            stressLevel = j.optInt("stressLevel", 3),
            notes = j.optString("notes", ""),
            loggedAt = j.optString("loggedAt", "")
        )
    }
}

data class ClinicVitalsLog(
    val id: String,
    val date: String,
    val bpSystolic: Int,
    val bpDiastolic: Int,
    val pulse: Int,
    val tempF: Double,
    val weightKg: Double,
    val loggedAt: String
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("date", date)
        put("bpSystolic", bpSystolic)
        put("bpDiastolic", bpDiastolic)
        put("pulse", pulse)
        put("tempF", tempF)
        put("weightKg", weightKg)
        put("loggedAt", loggedAt)
    }

    companion object {
        fun fromJson(j: JSONObject): ClinicVitalsLog = ClinicVitalsLog(
            id = j.optString("id", "vit-${System.currentTimeMillis()}"),
            date = j.optString("date", istTodayDate()),
            bpSystolic = j.optInt("bpSystolic", 120),
            bpDiastolic = j.optInt("bpDiastolic", 80),
            pulse = j.optInt("pulse", 74),
            tempF = j.optDouble("tempF", 98.4),
            weightKg = j.optDouble("weightKg", 64.0),
            loggedAt = j.optString("loggedAt", "")
        )
    }
}

data class DailyWellnessEntry(
    val id: String,
    val dateLabel: String,
    val compositePercent: Int
)

fun istNowIso(): String {
    val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
    sdf.timeZone = TimeZone.getTimeZone("UTC")
    return sdf.format(Date())
}

fun istTodayDate(): String {
    val sdf = SimpleDateFormat("yyyy-MM-dd", Locale.US)
    sdf.timeZone = TimeZone.getTimeZone("Asia/Kolkata")
    return sdf.format(Date())
}

fun istNowClock(): String {
    val sdf = SimpleDateFormat("hh:mm a", Locale.US)
    sdf.timeZone = TimeZone.getTimeZone("Asia/Kolkata")
    return sdf.format(Date())
}

fun istUpcomingDates(days: Int = 21): List<String> {
    val cal = Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata"))
    val sdf = SimpleDateFormat("yyyy-MM-dd", Locale.US)
    sdf.timeZone = TimeZone.getTimeZone("Asia/Kolkata")
    return (0 until days).map { offset ->
        val c = cal.clone() as Calendar
        c.add(Calendar.DAY_OF_MONTH, offset)
        sdf.format(c.time)
    }
}

fun formatDateHuman(isoDate: String): String {
    return try {
        val parser = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        val dt = parser.parse(isoDate) ?: return isoDate
        SimpleDateFormat("EEE, dd MMM", Locale.US).format(dt)
    } catch (_: Exception) {
        isoDate
    }
}

fun formatSlotDisplay(slot24: String): String {
    return when (slot24.trim()) {
        "18:00" -> "6:00 PM"
        "18:15" -> "6:15 PM"
        "18:30" -> "6:30 PM"
        "18:45" -> "6:45 PM"
        "19:00" -> "7:00 PM"
        "19:15" -> "7:15 PM"
        "19:30" -> "7:30 PM"
        "19:45" -> "7:45 PM"
        else -> slot24.ifBlank { "6:00 PM" }
    }
}

fun formatChannelDisplay(ch: String): String {
    return when (ch) {
        "whatsapp_video" -> "WhatsApp Video"
        "whatsapp_voice" -> "WhatsApp Voice"
        "cellular_phone" -> "Cellular Phone"
        else -> ch.ifBlank { "WhatsApp Video" }
    }
}

fun calculateAgeFromDob(dob: String): Int {
    return try {
        val parts = dob.split("-")
        if (parts.size != 3) return 30
        val y = parts[0].toInt()
        val m = parts[1].toInt() - 1
        val d = parts[2].toInt()
        val now = Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata"))
        var age = now.get(Calendar.YEAR) - y
        val curM = now.get(Calendar.MONTH)
        val curD = now.get(Calendar.DAY_OF_MONTH)
        if (curM < m || (curM == m && curD < d)) age -= 1
        age.coerceAtLeast(0)
    } catch (_: Exception) {
        30
    }
}

fun hoursUntilSlotIst(dateIso: String, slotTime: String): Double {
    return try {
        val sdf = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("Asia/Kolkata")
        val target = sdf.parse("$dateIso $slotTime") ?: return 999.0
        (target.time - System.currentTimeMillis()) / (1000.0 * 60.0 * 60.0)
    } catch (_: Exception) {
        999.0
    }
}

fun evaluatePasswordRules(password: String): List<Pair<String, Boolean>> = listOf(
    "At least 8 characters" to (password.length >= 8),
    "Uppercase letter (A–Z)" to password.any { it.isUpperCase() },
    "Lowercase letter (a–z)" to password.any { it.isLowerCase() },
    "Number (0–9)" to password.any { it.isDigit() },
    "Special symbol (!@#...)" to password.any { !it.isLetterOrDigit() }
)

object ClinicAuthSecurity {
    private const val PREFS_NAME = "sri_homoeo_care_auth"
    private const val KEY_SESSION_TOKEN = "clinic_session_token"
    private const val KEY_USER_SESSION_JSON = "clinic_user_session_json"
    private const val KEY_CACHED_STATE_JSON = "clinic_cached_state_json"
    private const val KEY_LAST_UPDATED_AT = "clinic_last_updated_at"
    private const val KEY_PENDING_PATCHES_JSON = "clinic_pending_patches_json"
    private const val KEY_DARK_MODE = "clinic_dark_mode"
    private const val KEY_FONT_SCALE = "clinic_font_scale"
    private const val KEY_LANGUAGE_TAMIL = "clinic_lang_tamil"

    fun getSessionToken(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getString(KEY_SESSION_TOKEN, "") ?: ""
    }

    fun saveSessionToken(context: Context, token: String?) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (token.isNullOrBlank()) {
            prefs.edit().remove(KEY_SESSION_TOKEN).apply()
        } else {
            prefs.edit().putString(KEY_SESSION_TOKEN, token).apply()
        }
    }

    fun saveUserSession(context: Context, user: UserSession?) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (user == null) {
            prefs.edit().remove(KEY_USER_SESSION_JSON).apply()
        } else {
            prefs.edit().putString(KEY_USER_SESSION_JSON, user.toJson().toString()).apply()
        }
    }

    fun getUserSession(context: Context): UserSession? {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_USER_SESSION_JSON, "") ?: ""
        if (raw.isBlank()) return null
        return try {
            UserSession.fromJson(JSONObject(raw))
        } catch (_: Exception) {
            null
        }
    }

    fun saveCachedStateJson(context: Context, jsonStr: String?) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (jsonStr.isNullOrBlank()) {
            prefs.edit().remove(KEY_CACHED_STATE_JSON).apply()
        } else {
            prefs.edit().putString(KEY_CACHED_STATE_JSON, jsonStr).apply()
        }
    }

    fun getCachedStateJson(context: Context): JSONObject? {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_CACHED_STATE_JSON, "") ?: ""
        if (raw.isBlank()) return null
        return try {
            JSONObject(raw)
        } catch (_: Exception) {
            null
        }
    }

    fun saveLastUpdatedAt(context: Context, iso: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (iso.isBlank()) prefs.edit().remove(KEY_LAST_UPDATED_AT).apply()
        else prefs.edit().putString(KEY_LAST_UPDATED_AT, iso).apply()
    }

    fun getLastUpdatedAt(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getString(KEY_LAST_UPDATED_AT, "") ?: ""
    }

    fun enqueuePendingPatch(context: Context, patch: JSONObject) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val arr = try {
            JSONArray(prefs.getString(KEY_PENDING_PATCHES_JSON, "[]") ?: "[]")
        } catch (_: Exception) {
            JSONArray()
        }
        arr.put(patch)
        val capped = JSONArray()
        val start = (arr.length() - 10).coerceAtLeast(0)
        for (i in start until arr.length()) {
            capped.put(arr.get(i))
        }
        prefs.edit().putString(KEY_PENDING_PATCHES_JSON, capped.toString()).apply()
    }

    fun getPendingPatches(context: Context): List<JSONObject> {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val arr = try {
            JSONArray(prefs.getString(KEY_PENDING_PATCHES_JSON, "[]") ?: "[]")
        } catch (_: Exception) {
            JSONArray()
        }
        val list = mutableListOf<JSONObject>()
        for (i in 0 until arr.length()) {
            arr.optJSONObject(i)?.let { list.add(it) }
        }
        return list
    }

    fun clearPendingPatches(context: Context) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().remove(KEY_PENDING_PATCHES_JSON).apply()
    }

    fun clearSessionAll(context: Context) {
        saveSessionToken(context, null)
        saveUserSession(context, null)
        saveCachedStateJson(context, null)
        saveLastUpdatedAt(context, "")
        clearPendingPatches(context)
    }

    fun isDarkTheme(context: Context): Boolean {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getBoolean(KEY_DARK_MODE, false)
    }

    fun saveDarkTheme(context: Context, dark: Boolean) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putBoolean(KEY_DARK_MODE, dark).apply()
    }

    fun getFontScale(context: Context): Float {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getFloat(KEY_FONT_SCALE, 1.0f)
    }

    fun saveFontScale(context: Context, scale: Float) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putFloat(KEY_FONT_SCALE, scale).apply()
    }

    fun isTamilLanguage(context: Context): Boolean {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getBoolean(KEY_LANGUAGE_TAMIL, false)
    }

    fun saveTamilLanguage(context: Context, tamil: Boolean) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putBoolean(KEY_LANGUAGE_TAMIL, tamil).apply()
    }
}

class ClinicRepository {
    val users = mutableStateListOf<ClinicUserAccount>()
    val appointments = mutableStateListOf<ClinicAppointment>()
    val documents = mutableStateListOf<ClinicDocument>()
    val waitlist = mutableStateListOf<ClinicWaitlistEntry>()
    val deliveries = mutableStateListOf<ClinicDeliveryOrder>()
    val notifications = mutableStateListOf<ClinicNotificationItem>()
    val tickets = mutableStateListOf<ClinicSupportTicket>()
    val dobRequests = mutableStateListOf<ClinicDobRequest>()
    val recoveryRequests = mutableStateListOf<ClinicRecoveryRequest>()
    val auditLogs = mutableStateListOf<ClinicAuditEvent>()
    val unavailableDates = mutableStateListOf<ClinicUnavailableDate>()
    val pausedSlotTimesByDate = mutableStateMapOf<String, List<String>>()
    val occupiedSlotsByDate = mutableStateMapOf<String, List<String>>()
    val tokenCountersByDate = mutableStateMapOf<String, Int>()
    var smsAutomation by mutableStateOf(ClinicSmsAutomation())

    val vitalsLogs = mutableStateListOf<ClinicVitalsLog>()
    val wellnessLogs = mutableStateListOf<ClinicWellnessLog>()
    val medicationAdherence = mutableStateMapOf<String, Boolean>()

    var activeUserId by mutableStateOf<String?>(null)
    var selectedProfileId by mutableStateOf<String?>(null)

    var liveConnected by mutableStateOf(false)
    var syncStatusMessage by mutableStateOf("Syncing with Clinic Portal...")
    var lastSyncedAt by mutableStateOf("")
    var serverPersistenceMode by mutableStateOf("memory")
    var lastServerUpdatedAt by mutableStateOf("")
    var sessionExpiredSignal by mutableStateOf(false)

    val activeAccount: ClinicUserAccount?
        get() = users.firstOrNull { it.id == activeUserId } ?: users.firstOrNull { it.role == "patient" }

    val patientAccounts: List<ClinicUserAccount>
        get() = users.filter { it.role == "patient" }

    val unreadNotificationsCount: Int
        get() = notifications.count { !it.read && (activeUserId == null || it.userId == activeUserId) }

    val wellnessTrendEntries: List<DailyWellnessEntry>
        get() = wellnessLogs
            .sortedBy { it.loggedAt }
            .takeLast(10)
            .map { log ->
                DailyWellnessEntry(
                    id = log.id,
                    dateLabel = log.date.takeLast(5),
                    compositePercent = log.compositePercent
                )
            }

    fun loadOfflineSnapshot(context: Context) {
        val cached = ClinicAuthSecurity.getCachedStateJson(context)
        if (cached != null) {
            applyServerStateJson(cached, context = null)
        }
        lastServerUpdatedAt = ClinicAuthSecurity.getLastUpdatedAt(context)
    }

    fun resetSessionData() {
        users.clear()
        appointments.clear()
        documents.clear()
        waitlist.clear()
        deliveries.clear()
        notifications.clear()
        tickets.clear()
        dobRequests.clear()
        recoveryRequests.clear()
        auditLogs.clear()
        unavailableDates.clear()
        pausedSlotTimesByDate.clear()
        occupiedSlotsByDate.clear()
        tokenCountersByDate.clear()
        wellnessLogs.clear()
        vitalsLogs.clear()
        medicationAdherence.clear()
        activeUserId = null
        selectedProfileId = null
        liveConnected = false
        lastServerUpdatedAt = ""
    }

    suspend fun syncFromServer(context: Context, onlyIfChanged: Boolean = false): Boolean {
        val token = ClinicAuthSecurity.getSessionToken(context)
        if (token.isBlank()) {
            liveConnected = false
            syncStatusMessage = "Offline · Sign in required"
            return false
        }

        val pending = ClinicAuthSecurity.getPendingPatches(context)
        if (pending.isNotEmpty()) {
            var allFlushed = true
            for (patch in pending) {
                val pushRes = withContext(Dispatchers.IO) {
                    ClinicApiBridge.pushClinicStatePatch(context, token, patch)
                }
                if (pushRes.unauthorized) {
                    sessionExpiredSignal = true
                    return false
                }
                if (!pushRes.ok) {
                    allFlushed = false
                    break
                } else {
                    if (pushRes.updatedAt.isNotBlank()) {
                        lastServerUpdatedAt = pushRes.updatedAt
                        ClinicAuthSecurity.saveLastUpdatedAt(context, pushRes.updatedAt)
                    }
                    pushRes.stateJson?.let { applyServerStateJson(it, context) }
                }
            }
            if (allFlushed) {
                ClinicAuthSecurity.clearPendingPatches(context)
            }
        }

        val since = if (onlyIfChanged) lastServerUpdatedAt else ""
        val outcome = withContext(Dispatchers.IO) {
            ClinicApiBridge.pullClinicState(context, token, since)
        }

        if (outcome.unauthorized) {
            liveConnected = false
            sessionExpiredSignal = true
            syncStatusMessage = outcome.error ?: "Session expired."
            return false
        }

        if (outcome.ok) {
            serverPersistenceMode = outcome.persistence
            if (outcome.changed && outcome.stateJson != null) {
                applyServerStateJson(outcome.stateJson, context)
            }
            if (outcome.updatedAt.isNotBlank()) {
                lastServerUpdatedAt = outcome.updatedAt
                ClinicAuthSecurity.saveLastUpdatedAt(context, outcome.updatedAt)
            }
            liveConnected = true
            lastSyncedAt = istNowClock()
            syncStatusMessage = "Live Synced ($serverPersistenceMode · $lastSyncedAt)"
            return true
        }

        liveConnected = false
        syncStatusMessage = "Local Cache (${outcome.error ?: "Portal unreachable"})"
        return false
    }

    fun applyServerStateJson(state: JSONObject, context: Context? = null) {
        context?.let { ClinicAuthSecurity.saveCachedStateJson(it, state.toString()) }

        val srvActive = state.optString("activeUserId", "")
        if (srvActive.isNotBlank()) {
            activeUserId = srvActive
        }

        state.optJSONArray("users")?.let { arr ->
            val list = mutableListOf<ClinicUserAccount>()
            for (i in 0 until arr.length()) {
                arr.optJSONObject(i)?.let { list.add(ClinicUserAccount.fromJson(it)) }
            }
            users.clear()
            users.addAll(list)
        }

        state.optJSONArray("appointments")?.let { arr ->
            val list = mutableListOf<ClinicAppointment>()
            for (i in 0 until arr.length()) {
                arr.optJSONObject(i)?.let { list.add(ClinicAppointment.fromJson(it)) }
            }
            appointments.clear()
            appointments.addAll(list)
        }

        state.optJSONArray("documents")?.let { arr ->
            val list = mutableListOf<ClinicDocument>()
            for (i in 0 until arr.length()) {
                arr.optJSONObject(i)?.let { list.add(ClinicDocument.fromJson(it)) }
            }
            documents.clear()
            documents.addAll(list)
        }

        state.optJSONArray("waitlist")?.let { arr ->
            val list = mutableListOf<ClinicWaitlistEntry>()
            for (i in 0 until arr.length()) {
                arr.optJSONObject(i)?.let { list.add(ClinicWaitlistEntry.fromJson(it)) }
            }
            waitlist.clear()
            waitlist.addAll(list)
        }

        state.optJSONArray("deliveries")?.let { arr ->
            val list = mutableListOf<ClinicDeliveryOrder>()
            for (i in 0 until arr.length()) {
                arr.optJSONObject(i)?.let { list.add(ClinicDeliveryOrder.fromJson(it)) }
            }
            deliveries.clear()
            deliveries.addAll(list)
        }

        state.optJSONArray("notifications")?.let { arr ->
            val list = mutableListOf<ClinicNotificationItem>()
            for (i in 0 until arr.length()) {
                arr.optJSONObject(i)?.let { list.add(ClinicNotificationItem.fromJson(it)) }
            }
            notifications.clear()
            notifications.addAll(list)
        }

        state.optJSONArray("tickets")?.let { arr ->
            val list = mutableListOf<ClinicSupportTicket>()
            for (i in 0 until arr.length()) {
                arr.optJSONObject(i)?.let { list.add(ClinicSupportTicket.fromJson(it)) }
            }
            tickets.clear()
            tickets.addAll(list)
        }

        state.optJSONArray("dobRequests")?.let { arr ->
            val list = mutableListOf<ClinicDobRequest>()
            for (i in 0 until arr.length()) {
                arr.optJSONObject(i)?.let { list.add(ClinicDobRequest.fromJson(it)) }
            }
            dobRequests.clear()
            dobRequests.addAll(list)
        }

        state.optJSONArray("recoveryRequests")?.let { arr ->
            val list = mutableListOf<ClinicRecoveryRequest>()
            for (i in 0 until arr.length()) {
                arr.optJSONObject(i)?.let { list.add(ClinicRecoveryRequest.fromJson(it)) }
            }
            recoveryRequests.clear()
            recoveryRequests.addAll(list)
        }

        state.optJSONArray("auditLogs")?.let { arr ->
            val list = mutableListOf<ClinicAuditEvent>()
            for (i in 0 until arr.length()) {
                arr.optJSONObject(i)?.let { list.add(ClinicAuditEvent.fromJson(it)) }
            }
            auditLogs.clear()
            auditLogs.addAll(list)
        }

        state.optJSONArray("unavailableDates")?.let { arr ->
            val list = mutableListOf<ClinicUnavailableDate>()
            for (i in 0 until arr.length()) {
                arr.optJSONObject(i)?.let { list.add(ClinicUnavailableDate.fromJson(it)) }
            }
            unavailableDates.clear()
            unavailableDates.addAll(list)
        }

        state.optJSONObject("pausedSlotTimesByDate")?.let { obj ->
            pausedSlotTimesByDate.clear()
            val keys = obj.keys()
            while (keys.hasNext()) {
                val date = keys.next()
                val arr = obj.optJSONArray(date) ?: continue
                val slots = (0 until arr.length()).mapNotNull { arr.optString(it).takeIf(String::isNotBlank) }
                pausedSlotTimesByDate[date] = slots
            }
        }

        state.optJSONObject("occupiedSlotsByDate")?.let { obj ->
            occupiedSlotsByDate.clear()
            val keys = obj.keys()
            while (keys.hasNext()) {
                val date = keys.next()
                val arr = obj.optJSONArray(date) ?: continue
                val slots = (0 until arr.length()).mapNotNull { arr.optString(it).takeIf(String::isNotBlank) }
                occupiedSlotsByDate[date] = slots
            }
        }

        state.optJSONObject("tokenCountersByDate")?.let { obj ->
            tokenCountersByDate.clear()
            val keys = obj.keys()
            while (keys.hasNext()) {
                val date = keys.next()
                tokenCountersByDate[date] = obj.optInt(date, 0)
            }
        }

        state.optJSONObject("smsAutomation")?.let { obj ->
            smsAutomation = ClinicSmsAutomation.fromJson(obj)
        }

        val uid = activeUserId ?: activeAccount?.id ?: ""
        state.optJSONObject("wellnessLogsByUser")?.let { mapObj ->
            val arr = if (uid.isNotBlank()) mapObj.optJSONArray(uid) else null
            if (arr != null) {
                val parsed = (0 until arr.length()).mapNotNull {
                    arr.optJSONObject(it)?.let { j -> ClinicWellnessLog.fromJson(j) }
                }
                wellnessLogs.clear()
                wellnessLogs.addAll(parsed)
            }
        }

        state.optJSONObject("vitalsLogsByUser")?.let { mapObj ->
            val arr = if (uid.isNotBlank()) mapObj.optJSONArray(uid) else null
            if (arr != null) {
                val parsed = (0 until arr.length()).mapNotNull {
                    arr.optJSONObject(it)?.let { j -> ClinicVitalsLog.fromJson(j) }
                }
                vitalsLogs.clear()
                vitalsLogs.addAll(parsed)
            }
        }

        state.optJSONObject("medicationAdherenceByUser")?.let { mapObj ->
            val userMap = if (uid.isNotBlank()) mapObj.optJSONObject(uid) else null
            if (userMap != null) {
                medicationAdherence.clear()
                val keys = userMap.keys()
                while (keys.hasNext()) {
                    val k = keys.next()
                    medicationAdherence[k] = userMap.optBoolean(k, false)
                }
            }
        }
    }

    private fun buildCurrentJsonSnapshot(): JSONObject {
        val uid = activeUserId ?: activeAccount?.id ?: ""
        return JSONObject().apply {
            put("activeUserId", uid)
            put("users", JSONArray(users.map { it.toJson() }))
            put("appointments", JSONArray(appointments.map { it.toJson() }))
            put("documents", JSONArray(documents.map { it.toJson() }))
            put("waitlist", JSONArray(waitlist.map { it.toJson() }))
            put("deliveries", JSONArray(deliveries.map { it.toJson() }))
            put("notifications", JSONArray(notifications.map { it.toJson() }))
            put("tickets", JSONArray(tickets.map { it.toJson() }))
            put("dobRequests", JSONArray(dobRequests.map { it.toJson() }))
            put("recoveryRequests", JSONArray(recoveryRequests.map { it.toJson() }))
            put("auditLogs", JSONArray(auditLogs.map { it.toJson() }))
            put("unavailableDates", JSONArray(unavailableDates.map { it.toJson() }))
            put("pausedSlotTimesByDate", JSONObject().apply {
                pausedSlotTimesByDate.forEach { (d, slots) -> put(d, JSONArray(slots)) }
            })
            put("occupiedSlotsByDate", JSONObject().apply {
                occupiedSlotsByDate.forEach { (d, slots) -> put(d, JSONArray(slots)) }
            })
            put("tokenCountersByDate", JSONObject().apply {
                tokenCountersByDate.forEach { (d, c) -> put(d, c) }
            })
            put("smsAutomation", smsAutomation.toJson())
            if (uid.isNotBlank()) {
                put("wellnessLogsByUser", JSONObject().put(uid, JSONArray(wellnessLogs.map { it.toJson() })))
                put("vitalsLogsByUser", JSONObject().put(uid, JSONArray(vitalsLogs.map { it.toJson() })))
                put("medicationAdherenceByUser", JSONObject().put(uid, JSONObject().apply {
                    medicationAdherence.forEach { (k, v) -> put(k, v) }
                }))
            }
        }
    }

    private fun pushPatchAsync(context: Context, patch: JSONObject) {
        ClinicAuthSecurity.saveCachedStateJson(context, buildCurrentJsonSnapshot().toString())
        val token = ClinicAuthSecurity.getSessionToken(context)
        if (token.isBlank()) return

        CoroutineScope(Dispatchers.IO).launch {
            val res = ClinicApiBridge.pushClinicStatePatch(context, token, patch)
            withContext(Dispatchers.Main) {
                if (res.unauthorized) {
                    sessionExpiredSignal = true
                    liveConnected = false
                    return@withContext
                }
                if (res.ok) {
                    liveConnected = true
                    serverPersistenceMode = res.persistence
                    lastSyncedAt = istNowClock()
                    if (res.updatedAt.isNotBlank()) {
                        lastServerUpdatedAt = res.updatedAt
                        ClinicAuthSecurity.saveLastUpdatedAt(context, res.updatedAt)
                    }
                    res.stateJson?.let { applyServerStateJson(it, context) }
                    syncStatusMessage = "Live Synced ($serverPersistenceMode · $lastSyncedAt)"
                } else {
                    liveConnected = false
                    ClinicAuthSecurity.enqueuePendingPatch(context, patch)
                    syncStatusMessage = "Queued offline · Will auto-sync"
                }
            }
        }
    }

    fun isSlotOccupied(date: String, slotTime: String): Boolean {
        val fromMap = occupiedSlotsByDate[date]?.contains(slotTime) == true
        val fromAppts = appointments.any { it.date == date && it.slotTime == slotTime && it.status != "Cancelled" }
        return fromMap || fromAppts
    }

    fun isSlotPaused(date: String, slotTime: String): Boolean =
        pausedSlotTimesByDate[date]?.contains(slotTime) == true

    fun unavailableReasonForDate(date: String): String? =
        unavailableDates.firstOrNull { it.date == date }?.reason

    fun nextAvailableSlotForDate(date: String): String? {
        if (unavailableReasonForDate(date) != null) return null
        return CLINIC_EVENING_SLOTS.firstOrNull { !isSlotOccupied(date, it) && !isSlotPaused(date, it) }
    }

    fun remainingSlotCountForDate(date: String): Int {
        if (unavailableReasonForDate(date) != null) return 0
        return CLINIC_EVENING_SLOTS.count { !isSlotOccupied(date, it) && !isSlotPaused(date, it) }
    }

    fun ensureSelfAccountInList(user: UserSession): ClinicUserAccount {
        val existing = users.firstOrNull { it.id == user.id }
        if (existing != null) return existing
        val created = ClinicUserAccount(
            id = user.id,
            role = user.role,
            fullName = user.name,
            dob = user.dob,
            gender = user.gender,
            mobile = user.phone,
            email = user.email,
            preferredLanguage = user.preferredLanguage,
            createdAt = istNowIso()
        )
        users.add(created)
        return created
    }

    fun addFamilyMember(
        context: Context,
        user: UserSession,
        fullName: String,
        dob: String,
        gender: String,
        relationship: String,
        bloodGroup: String,
        knownAllergies: String
    ): Pair<Boolean, String> {
        if (fullName.isBlank() || dob.isBlank()) return false to "Enter family member name & DOB."
        val account = ensureSelfAccountInList(user)
        val profile = ClinicMinorProfile(
            id = "fam-${System.currentTimeMillis()}",
            fullName = fullName.trim(),
            dob = dob.trim(),
            gender = gender,
            relationship = relationship.trim().ifBlank { "Family" },
            bloodGroup = bloodGroup.trim(),
            knownAllergies = knownAllergies.trim(),
            isMinor = calculateAgeFromDob(dob) < 18,
            guardianConsentAt = istNowIso(),
            handoverNotified = false
        )
        val idx = users.indexOfFirst { it.id == account.id }
        if (idx >= 0) {
            users[idx] = account.copy(minorProfiles = account.minorProfiles + profile)
        }
        selectedProfileId = profile.id
        pushPatchAsync(context, JSONObject().put("users", JSONArray(users.map { it.toJson() })))
        return true to "Added ${profile.fullName} to Family Care Profiles."
    }

    fun addSavedAddress(
        context: Context,
        user: UserSession,
        label: String,
        doorNo: String,
        street: String,
        town: String,
        city: String,
        state: String,
        pinCode: String
    ): Pair<Boolean, String> {
        if (city.isBlank() || pinCode.trim().length < 5) {
            return false to "Enter street/town, city, and 6-digit PIN code."
        }
        val account = ensureSelfAccountInList(user)
        val newAddr = ClinicSavedAddress(
            id = "addr-${System.currentTimeMillis()}",
            label = label.trim().ifBlank { "Home" },
            doorNo = doorNo.trim(),
            street = street.trim(),
            town = town.trim(),
            city = city.trim(),
            state = state.trim().ifBlank { "Tamil Nadu" },
            pinCode = pinCode.trim(),
            isDefault = account.addresses.isEmpty()
        )
        val idx = users.indexOfFirst { it.id == account.id }
        if (idx >= 0) {
            users[idx] = account.copy(addresses = account.addresses + newAddr)
        }
        pushPatchAsync(context, JSONObject().put("users", JSONArray(users.map { it.toJson() })))
        return true to "Delivery address saved."
    }

    fun updateNotificationPrefs(
        context: Context,
        user: UserSession,
        prefs: ClinicNotificationPrefs
    ) {
        val account = ensureSelfAccountInList(user)
        val idx = users.indexOfFirst { it.id == account.id }
        if (idx >= 0) {
            users[idx] = account.copy(notificationPrefs = prefs)
        }
        pushPatchAsync(context, JSONObject().put("users", JSONArray(users.map { it.toJson() })))
    }

    fun bookAppointment(
        context: Context,
        user: UserSession,
        date: String,
        slotTime: String,
        callChannel: String,
        reason: String,
        symptoms: String,
        duration: String,
        currentMedications: String,
        allergies: String,
        patientNote: String
    ): Pair<Boolean, String> {
        if (unavailableReasonForDate(date) != null) {
            return false to "Selected date is marked unavailable by clinic."
        }
        if (isSlotPaused(date, slotTime)) {
            return false to "This time slot is paused by the clinic."
        }
        if (isSlotOccupied(date, slotTime)) {
            return false to "This time slot was just booked. Please pick another slot."
        }

        val account = ensureSelfAccountInList(user)
        val member = account.minorProfiles.firstOrNull { it.id == selectedProfileId }
        val pName = member?.fullName ?: account.fullName.ifBlank { user.name }
        val pAge = member?.age ?: account.age
        val pGender = member?.gender ?: account.gender
        val profileId = member?.id ?: account.id

        val nextCount = (tokenCountersByDate[date] ?: appointments.count { it.date == date }) + 1
        tokenCountersByDate[date] = nextCount
        val tokenStr = "SHC-${nextCount.toString().padStart(3, '0')}"
        val now = istNowIso()

        val appt = ClinicAppointment(
            id = "apt-${System.currentTimeMillis()}",
            token = tokenStr,
            date = date,
            slotTime = slotTime,
            patientUserId = user.id,
            profileId = profileId,
            patientName = pName,
            patientAge = pAge,
            patientGender = pGender,
            patientMobile = account.mobile.ifBlank { user.phone },
            patientEmail = account.email.ifBlank { user.email },
            callChannel = callChannel,
            reason = reason.trim().ifBlank { "Online Homoeopathy Consultation" },
            symptoms = symptoms.trim(),
            duration = duration.trim().ifBlank { "Recent" },
            currentMedications = currentMedications.trim().ifBlank { "None" },
            allergies = allergies.trim().ifBlank { member?.knownAllergies ?: "None reported" },
            patientNote = patientNote.trim(),
            emergencyContact = account.emergencyContact,
            status = "Booked",
            consultationFeeAmount = 500,
            consultationFeeStatus = "Pending",
            createdAt = now
        )
        appointments.add(0, appt)
        occupiedSlotsByDate[date] = ((occupiedSlotsByDate[date] ?: emptyList()) + slotTime).distinct().sorted()

        val notif = ClinicNotificationItem(
            id = "not-${System.currentTimeMillis()}",
            userId = user.id,
            category = "Appointments",
            title = "Appointment Confirmed ($tokenStr)",
            message = "$pName booked $date at ${formatSlotDisplay(slotTime)} (${formatChannelDisplay(callChannel)}).",
            read = false,
            channelUsed = "In-App",
            createdAt = now
        )
        notifications.add(0, notif)

        pushPatchAsync(context, JSONObject().apply {
            put("appointments", JSONArray(appointments.map { it.toJson() }))
            put("tokenCountersByDate", JSONObject().apply {
                tokenCountersByDate.forEach { (d, c) -> put(d, c) }
            })
            put("notifications", JSONArray(notifications.map { it.toJson() }))
        })
        return true to "Confirmed! Token $tokenStr reserved for ${formatSlotDisplay(slotTime)}."
    }

    fun rescheduleAppointment(
        context: Context,
        apptId: String,
        newDate: String,
        newSlotTime: String,
        bypassRules: Boolean = false
    ): Pair<Boolean, String> {
        val idx = appointments.indexOfFirst { it.id == apptId }
        if (idx < 0) return false to "Appointment not found."
        val appt = appointments[idx]

        if (!bypassRules) {
            if (appt.rescheduleCount >= 2) {
                return false to "Maximum 2 reschedules reached for this consultation."
            }
            if (hoursUntilSlotIst(appt.date, appt.slotTime) < 2.0) {
                return false to "Rescheduling is locked within 2 hours of consultation."
            }
        }
        if (unavailableReasonForDate(newDate) != null) {
            return false to "Selected date is unavailable."
        }
        if (isSlotPaused(newDate, newSlotTime) || isSlotOccupied(newDate, newSlotTime)) {
            return false to "Chosen slot is unavailable. Select another slot."
        }

        val updated = appt.copy(
            date = newDate,
            slotTime = newSlotTime,
            status = "Rescheduled",
            rescheduleCount = appt.rescheduleCount + 1
        )
        appointments[idx] = updated

        occupiedSlotsByDate[appt.date] = (occupiedSlotsByDate[appt.date] ?: emptyList()).filter { it != appt.slotTime }
        occupiedSlotsByDate[newDate] = ((occupiedSlotsByDate[newDate] ?: emptyList()) + newSlotTime).distinct().sorted()

        pushPatchAsync(context, JSONObject().put("appointments", JSONArray(appointments.map { it.toJson() })))
        return true to "Rescheduled to $newDate (${formatSlotDisplay(newSlotTime)})."
    }

    fun cancelAppointment(
        context: Context,
        apptId: String,
        reason: String,
        note: String
    ): Pair<Boolean, String> {
        val idx = appointments.indexOfFirst { it.id == apptId }
        if (idx < 0) return false to "Appointment not found."
        val appt = appointments[idx]
        val updated = appt.copy(
            status = "Cancelled",
            cancellationReason = reason,
            cancellationNote = note.trim(),
            cancelledAt = istNowIso()
        )
        appointments[idx] = updated
        occupiedSlotsByDate[appt.date] = (occupiedSlotsByDate[appt.date] ?: emptyList()).filter { it != appt.slotTime }
        pushPatchAsync(context, JSONObject().put("appointments", JSONArray(appointments.map { it.toJson() })))
        return true to "Appointment ${appt.token} cancelled & slot released."
    }

    fun checkInQrArrival(
        context: Context,
        apptId: String,
        via: String = "manual_code",
        deskCode: String = "SHC-WALKIN"
    ): Pair<Boolean, String> {
        val idx = appointments.indexOfFirst { it.id == apptId }
        if (idx < 0) return false to "Appointment not found."
        val appt = appointments[idx]
        val now = istNowIso()
        val nextStatus = if (appt.status == "Booked" || appt.status == "Rescheduled") "Waiting" else appt.status
        appointments[idx] = appt.copy(
            status = nextStatus,
            checkedInAt = now,
            checkedInVia = via,
            checkInDeskCode = deskCode.trim().ifBlank { "SHC-WALKIN" }
        )
        pushPatchAsync(context, JSONObject().put("appointments", JSONArray(appointments.map { it.toJson() })))
        return true to "Checked in for ${appt.token}! Status updated to Waiting."
    }

    fun joinWaitlist(context: Context, user: UserSession, date: String): Pair<Boolean, String> {
        if (waitlist.any { it.date == date && it.patientUserId == user.id }) {
            return false to "Already on the waitlist for $date."
        }
        val account = ensureSelfAccountInList(user)
        val member = account.minorProfiles.firstOrNull { it.id == selectedProfileId }
        val entry = ClinicWaitlistEntry(
            id = "wl-${System.currentTimeMillis()}",
            date = date,
            patientUserId = user.id,
            profileId = member?.id ?: user.id,
            patientName = member?.fullName ?: account.fullName.ifBlank { user.name },
            joinedAt = istNowIso()
        )
        waitlist.add(0, entry)
        pushPatchAsync(context, JSONObject().put("waitlist", JSONArray(waitlist.map { it.toJson() })))
        return true to "Joined standby waitlist for $date."
    }

    fun leaveWaitlist(context: Context, waitlistId: String) {
        waitlist.removeAll { it.id == waitlistId }
        pushPatchAsync(context, JSONObject().put("waitlist", JSONArray(waitlist.map { it.toJson() })))
    }

    fun acknowledgePrescription(context: Context, apptId: String, rxId: String) {
        val idx = appointments.indexOfFirst { it.id == apptId }
        if (idx < 0) return
        val appt = appointments[idx]
        val now = istNowIso()
        val nextRx = appt.prescriptions.map { rx ->
            if (rx.id == rxId && rx.acknowledgedAt.isBlank()) rx.copy(acknowledgedAt = now) else rx
        }
        appointments[idx] = appt.copy(prescriptions = nextRx)
        pushPatchAsync(context, JSONObject().put("appointments", JSONArray(appointments.map { it.toJson() })))
    }

    fun createPaidDeliveryOrder(
        context: Context,
        appt: ClinicAppointment,
        rx: ClinicPrescriptionVersion,
        address: ClinicSavedAddress,
        paymentMethod: String
    ): Pair<Boolean, String> {
        if (deliveries.any { it.appointmentId == appt.id && it.prescriptionId == rx.id }) {
            return false to "Delivery order already placed for this prescription."
        }
        val remediesCost = (rx.remedies.size.coerceAtLeast(1) * 180).coerceAtLeast(250)
        val packagingFee = 30
        val courierCharge = 70
        val total = remediesCost + packagingFee + courierCharge
        val now = istNowIso()
        val payRef = "PAY-${(100000..999999).random()}"

        val order = ClinicDeliveryOrder(
            id = "del-${System.currentTimeMillis()}",
            appointmentId = appt.id,
            prescriptionId = rx.id,
            patientUserId = appt.patientUserId,
            patientName = appt.patientName,
            token = appt.token,
            address = address,
            remediesCost = remediesCost,
            packagingFee = packagingFee,
            courierCharge = courierCharge,
            totalAmount = total,
            paymentMethod = paymentMethod,
            paymentRef = payRef,
            paidAt = now,
            stage = "Delivery Fee Paid",
            packingChecklist = rx.remedies.map {
                ClinicPackingItem("${it.remedyName} ${it.potency}".trim(), false)
            },
            createdAt = now
        )
        deliveries.add(0, order)
        pushPatchAsync(context, JSONObject().put("deliveries", JSONArray(deliveries.map { it.toJson() })))
        return true to "Order placed ($payRef · ₹$total). Pharmacy notified!"
    }

    fun requestMedicationRefill(
        context: Context,
        user: UserSession,
        appt: ClinicAppointment,
        note: String
    ): Pair<Boolean, String> {
        val now = istNowIso()
        val rx = appt.currentRx
        val remediesSummary = rx?.remedies?.joinToString(", ") { "${it.remedyName} ${it.potency}".trim() }
            ?: appt.reason
        val code = "SHC-RFL-${(1000..9999).random()}"
        val ticket = ClinicSupportTicket(
            id = "tkt-rfl-${System.currentTimeMillis()}",
            ticketCode = code,
            patientUserId = user.id,
            patientName = appt.patientName,
            topic = "Prescription",
            subject = "Refill Request · ${appt.token}",
            description = "Remedies: $remediesSummary. Patient Note: ${note.trim().ifBlank { "Please prepare a 14-day repeat kit." }}",
            status = "Submitted",
            replies = emptyList(),
            createdAt = now,
            updatedAt = now
        )
        tickets.add(0, ticket)
        pushPatchAsync(context, JSONObject().put("tickets", JSONArray(tickets.map { it.toJson() })))
        return true to "Refill request $code sent to Dr. Sriindhuja C."
    }

    fun uploadMedicalDocument(
        context: Context,
        user: UserSession,
        fileName: String,
        category: String,
        previewNote: String,
        appointmentId: String = ""
    ): Pair<Boolean, String> {
        if (fileName.isBlank()) return false to "Enter a report file name."
        val account = ensureSelfAccountInList(user)
        val doc = ClinicDocument(
            id = "doc-${System.currentTimeMillis()}",
            patientUserId = user.id,
            profileId = selectedProfileId ?: account.id,
            appointmentId = appointmentId,
            fileName = fileName.trim(),
            mimeType = if (fileName.endsWith(".png", true) || fileName.endsWith(".jpg", true)) "image/jpeg" else "application/pdf",
            sizeBytes = 245_000,
            category = category,
            source = "patient_upload",
            uploadedAt = istNowIso(),
            previewNote = previewNote.trim()
        )
        documents.add(0, doc)
        pushPatchAsync(context, JSONObject().put("documents", JSONArray(documents.map { it.toJson() })))
        return true to "Uploaded ${doc.fileName} to Document Vault."
    }

    fun submitPatientFeedback(
        context: Context,
        apptId: String,
        consultationRating: Int,
        platformRating: Int,
        comment: String
    ): Pair<Boolean, String> {
        val idx = appointments.indexOfFirst { it.id == apptId }
        if (idx < 0) return false to "Select a consultation to review."
        val appt = appointments[idx]
        val now = istNowIso()
        val prev = appt.feedback
        val fb = ClinicFeedback(
            consultationRating = consultationRating.coerceIn(1, 5),
            platformRating = platformRating.coerceIn(1, 5),
            comment = comment.trim(),
            highlights = prev?.highlights ?: emptyList(),
            doctorOnlyVisibility = true,
            doctorReviewedAt = prev?.doctorReviewedAt ?: "",
            doctorPrivateReflection = prev?.doctorPrivateReflection ?: "",
            submittedAt = prev?.submittedAt?.ifBlank { now } ?: now,
            updatedAt = if (prev != null) now else "",
            hiddenByAdmin = prev?.hiddenByAdmin ?: false
        )
        appointments[idx] = appt.copy(feedback = fb)
        pushPatchAsync(context, JSONObject().put("appointments", JSONArray(appointments.map { it.toJson() })))
        return true to "Feedback submitted securely (Doctor-only confidential vault)."
    }

    fun createSupportTicket(
        context: Context,
        user: UserSession,
        topic: String,
        subject: String,
        description: String
    ): Pair<Boolean, String> {
        if (subject.isBlank() || description.isBlank()) return false to "Enter both subject & details."
        val now = istNowIso()
        val code = "SHC-SUP-${(100..999).random()}"
        val ticket = ClinicSupportTicket(
            id = "tkt-${System.currentTimeMillis()}",
            ticketCode = code,
            patientUserId = user.id,
            patientName = user.name,
            topic = topic,
            subject = subject.trim(),
            description = description.trim(),
            status = "Submitted",
            createdAt = now,
            updatedAt = now
        )
        tickets.add(0, ticket)
        pushPatchAsync(context, JSONObject().put("tickets", JSONArray(tickets.map { it.toJson() })))
        return true to "Support ticket $code created."
    }

    fun replySupportTicket(
        context: Context,
        ticketId: String,
        senderName: String,
        message: String,
        nextStatus: String? = null
    ): Pair<Boolean, String> {
        if (message.isBlank() && nextStatus == null) return false to "Enter a reply message."
        val idx = tickets.indexOfFirst { it.id == ticketId }
        if (idx < 0) return false to "Ticket not found."
        val t = tickets[idx]
        val now = istNowIso()
        val newReplies = if (message.isNotBlank()) {
            t.replies + ClinicTicketReply("rep-${System.currentTimeMillis()}", senderName, message.trim(), now)
        } else {
            t.replies
        }
        tickets[idx] = t.copy(
            status = nextStatus ?: t.status,
            replies = newReplies,
            updatedAt = now
        )
        pushPatchAsync(context, JSONObject().put("tickets", JSONArray(tickets.map { it.toJson() })))
        return true to "Ticket ${t.ticketCode} updated."
    }

    fun submitDobCorrectionRequest(
        context: Context,
        user: UserSession,
        requestedDob: String,
        reason: String
    ): Pair<Boolean, String> {
        if (!Regex("""^\d{4}-\d{2}-\d{2}$""").matches(requestedDob.trim())) {
            return false to "Use YYYY-MM-DD date format (e.g. 1994-05-18)."
        }
        val account = ensureSelfAccountInList(user)
        val req = ClinicDobRequest(
            id = "dob-${System.currentTimeMillis()}",
            patientUserId = user.id,
            patientName = account.fullName.ifBlank { user.name },
            currentDob = account.dob,
            requestedDob = requestedDob.trim(),
            reason = reason.trim().ifBlank { "Date of birth correction" },
            status = "Pending",
            createdAt = istNowIso()
        )
        dobRequests.add(0, req)
        pushPatchAsync(context, JSONObject().put("dobRequests", JSONArray(dobRequests.map { it.toJson() })))
        return true to "DOB correction request submitted for Admin review."
    }

    fun markAllNotificationsRead(context: Context, userId: String) {
        for (i in notifications.indices) {
            if (notifications[i].userId == userId && !notifications[i].read) {
                notifications[i] = notifications[i].copy(read = true)
            }
        }
        pushPatchAsync(context, JSONObject().put("notifications", JSONArray(notifications.map { it.toJson() })))
    }

    fun addWellnessCheckIn(
        context: Context,
        userId: String,
        sleepHours: Double,
        mood: String,
        stressLevel: Int,
        notes: String
    ) {
        val log = ClinicWellnessLog(
            id = "wl-${System.currentTimeMillis()}",
            date = istTodayDate(),
            sleepHours = sleepHours.coerceIn(1.0, 14.0),
            mood = mood.ifBlank { "Calm & Steady" },
            stressLevel = stressLevel.coerceIn(1, 10),
            notes = notes.trim(),
            loggedAt = istNowIso()
        )
        wellnessLogs.add(log)
        pushPatchAsync(
            context,
            JSONObject().put(
                "wellnessLogsByUser",
                JSONObject().put(userId, JSONArray(wellnessLogs.map { it.toJson() }))
            )
        )
    }

    fun addVitalsLog(
        context: Context,
        userId: String,
        bpSystolic: Int,
        bpDiastolic: Int,
        pulse: Int,
        tempF: Double,
        weightKg: Double
    ) {
        val log = ClinicVitalsLog(
            id = "vit-${System.currentTimeMillis()}",
            date = istTodayDate(),
            bpSystolic = bpSystolic.coerceIn(60, 240),
            bpDiastolic = bpDiastolic.coerceIn(40, 150),
            pulse = pulse.coerceIn(35, 200),
            tempF = tempF.coerceIn(94.0, 107.0),
            weightKg = weightKg.coerceIn(5.0, 220.0),
            loggedAt = istNowIso()
        )
        vitalsLogs.add(0, log)
        pushPatchAsync(
            context,
            JSONObject().put(
                "vitalsLogsByUser",
                JSONObject().put(userId, JSONArray(vitalsLogs.map { it.toJson() }))
            )
        )
    }

    fun toggleMedicationAdherence(context: Context, userId: String, doseKey: String) {
        val current = medicationAdherence[doseKey] == true
        medicationAdherence[doseKey] = !current
        pushPatchAsync(
            context,
            JSONObject().put(
                "medicationAdherenceByUser",
                JSONObject().put(userId, JSONObject().apply {
                    medicationAdherence.forEach { (k, v) -> put(k, v) }
                })
            )
        )
    }

    // DOCTOR MUTATIONS
    fun recordDoctorCallOutcome(
        context: Context,
        apptId: String,
        outcome: String
    ): String {
        val idx = appointments.indexOfFirst { it.id == apptId }
        if (idx < 0) return "Appointment not found."
        val appt = appointments[idx]
        val now = istNowIso()

        val attemptNum = (appt.callAttempts.size + 1).coerceAtMost(2)
        val attemptOutcome = if (outcome == "Call Answered" || outcome == "Completed") {
            "Call Answered"
        } else {
            "Call Not Answered"
        }
        val nextAttempts = if (outcome == "Completed" && appt.callAttempts.isNotEmpty()) {
            appt.callAttempts
        } else {
            appt.callAttempts + ClinicCallAttempt(
                attemptNumber = attemptNum,
                timestamp = now,
                outcome = attemptOutcome,
                channel = appt.callChannel,
                doctorId = activeUserId ?: "usr-doctor"
            )
        }

        val nextStatus = when (outcome) {
            "Call Answered" -> "In Consultation"
            "Completed" -> if (appt.prescriptions.isNotEmpty()) "Prescription Ready" else "Completed"
            "No-Show" -> "No-Show"
            else -> "Call Not Answered"
        }

        appointments[idx] = appt.copy(status = nextStatus, callAttempts = nextAttempts)
        pushPatchAsync(context, JSONObject().put("appointments", JSONArray(appointments.map { it.toJson() })))
        return "${appt.token} updated -> $nextStatus"
    }

    fun saveDoctorClinicalNotes(
        context: Context,
        apptId: String,
        privateClinicalNotes: String,
        patientVisibleSummary: String
    ) {
        val idx = appointments.indexOfFirst { it.id == apptId }
        if (idx < 0) return
        appointments[idx] = appointments[idx].copy(
            privateClinicalNotes = privateClinicalNotes,
            patientVisibleSummary = patientVisibleSummary
        )
        pushPatchAsync(context, JSONObject().put("appointments", JSONArray(appointments.map { it.toJson() })))
    }

    fun issueVersionedPrescription(
        context: Context,
        apptId: String,
        privateClinicalNotes: String,
        patientVisibleSummary: String,
        remedies: List<ClinicRemedy>,
        dietaryGuidelines: List<String>
    ): Pair<Boolean, String> {
        if (remedies.isEmpty()) return false to "Add at least one remedy to issue prescription."
        val idx = appointments.indexOfFirst { it.id == apptId }
        if (idx < 0) return false to "Consultation record not found."
        val appt = appointments[idx]
        val now = istNowIso()
        val prevRx = appt.prescriptions.map { it.copy(isCurrent = false) }
        val nextVer = (appt.prescriptions.maxOfOrNull { it.version } ?: 0) + 1
        val newRx = ClinicPrescriptionVersion(
            id = "rx-${System.currentTimeMillis()}",
            version = nextVer,
            isCurrent = true,
            issuedAt = now,
            issuedBy = "Dr. Sriindhuja C",
            remedies = remedies,
            dietaryGuidelines = dietaryGuidelines,
            patientSummaryNote = patientVisibleSummary.ifBlank { "Constitutional review & remedy plan" }
        )
        appointments[idx] = appt.copy(
            status = "Prescription Ready",
            privateClinicalNotes = privateClinicalNotes,
            patientVisibleSummary = patientVisibleSummary.ifBlank { appt.patientVisibleSummary },
            prescriptions = prevRx + newRx
        )
        val notif = ClinicNotificationItem(
            id = "not-${System.currentTimeMillis()}-rx",
            userId = appt.patientUserId,
            category = "Prescriptions",
            title = "Digital Prescription v$nextVer Ready",
            message = "Dr. Sriindhuja C issued Rx v$nextVer for ${appt.token}. Open Rx tab to view & order delivery.",
            read = false,
            channelUsed = "In-App",
            createdAt = now
        )
        notifications.add(0, notif)

        pushPatchAsync(context, JSONObject().apply {
            put("appointments", JSONArray(appointments.map { it.toJson() }))
            put("notifications", JSONArray(notifications.map { it.toJson() }))
        })
        return true to "Issued Rx v$nextVer for ${appt.patientName} & synced!"
    }

    fun toggleUnavailableDate(context: Context, date: String, reason: String) {
        val exists = unavailableDates.indexOfFirst { it.date == date }
        if (exists >= 0) {
            unavailableDates.removeAt(exists)
        } else {
            unavailableDates.add(0, ClinicUnavailableDate(date, reason.trim().ifBlank { "Clinic Unavailable" }, "doctor"))
        }
        pushPatchAsync(context, JSONObject().put("unavailableDates", JSONArray(unavailableDates.map { it.toJson() })))
    }

    fun toggleSlotPause(context: Context, date: String, slotTime: String) {
        val current = pausedSlotTimesByDate[date] ?: emptyList()
        val updated = if (current.contains(slotTime)) {
            current.filter { it != slotTime }
        } else {
            (current + slotTime).distinct().sorted()
        }
        if (updated.isEmpty()) pausedSlotTimesByDate.remove(date)
        else pausedSlotTimesByDate[date] = updated

        val pausedJson = JSONObject().apply {
            pausedSlotTimesByDate.forEach { (d, slots) -> put(d, JSONArray(slots)) }
        }
        pushPatchAsync(context, JSONObject().put("pausedSlotTimesByDate", pausedJson))
    }

    fun markFeedbackReviewed(context: Context, apptId: String, reflection: String) {
        val idx = appointments.indexOfFirst { it.id == apptId }
        if (idx < 0) return
        val fb = appointments[idx].feedback ?: return
        appointments[idx] = appointments[idx].copy(
            feedback = fb.copy(
                doctorReviewedAt = istNowIso(),
                doctorPrivateReflection = reflection.trim()
            )
        )
        pushPatchAsync(context, JSONObject().put("appointments", JSONArray(appointments.map { it.toJson() })))
    }

    // ADMIN MUTATIONS
    fun insertEmergencySlot(
        context: Context,
        patientUserId: String,
        date: String,
        slotTime: String,
        reason: String
    ): Pair<Boolean, String> {
        val user = users.firstOrNull { it.id == patientUserId }
            ?: users.firstOrNull { it.role == "patient" }
            ?: return false to "Select a registered patient first."
        val now = istNowIso()
        val emgAppt = ClinicAppointment(
            id = "apt-emg-${System.currentTimeMillis()}",
            token = "SHC-EMG",
            date = date,
            slotTime = slotTime,
            patientUserId = user.id,
            profileId = user.id,
            patientName = user.fullName,
            patientAge = user.age,
            patientGender = user.gender,
            patientMobile = user.mobile,
            patientEmail = user.email,
            callChannel = "whatsapp_video",
            reason = reason.trim().ifBlank { "Urgent Follow-up / Emergency Override" },
            symptoms = "Admin priority override slot",
            duration = "Acute",
            currentMedications = "As recorded",
            allergies = "Check chart",
            status = "Waiting",
            consultationFeeAmount = 500,
            consultationFeeStatus = "Pending",
            createdAt = now
        )
        appointments.add(0, emgAppt)
        occupiedSlotsByDate[date] = ((occupiedSlotsByDate[date] ?: emptyList()) + slotTime).distinct().sorted()
        pushPatchAsync(context, JSONObject().put("appointments", JSONArray(appointments.map { it.toJson() })))
        return true to "Emergency Token SHC-EMG added for ${user.fullName}."
    }

    fun recordConsultationPayment(
        context: Context,
        apptId: String,
        status: String,
        method: String
    ) {
        val idx = appointments.indexOfFirst { it.id == apptId }
        if (idx < 0) return
        appointments[idx] = appointments[idx].copy(
            consultationFeeStatus = status,
            consultationFeeMethod = method,
            consultationFeeRecordedAt = if (status == "Pending") "" else istNowIso()
        )
        pushPatchAsync(context, JSONObject().put("appointments", JSONArray(appointments.map { it.toJson() })))
    }

    fun updateDeliveryOrder(
        context: Context,
        deliveryId: String,
        newStage: String,
        partner: String,
        trackingNumber: String,
        checklist: List<ClinicPackingItem>
    ) {
        val idx = deliveries.indexOfFirst { it.id == deliveryId }
        if (idx < 0) return
        val cur = deliveries[idx]
        val now = istNowIso()
        deliveries[idx] = cur.copy(
            stage = newStage,
            courierPartner = partner.trim(),
            trackingNumber = trackingNumber.trim(),
            packingChecklist = checklist,
            dispatchedAt = if (newStage == "Dispatched" && cur.dispatchedAt.isBlank()) now else cur.dispatchedAt,
            deliveredAt = if (newStage == "Delivered" && cur.deliveredAt.isBlank()) now else cur.deliveredAt
        )
        pushPatchAsync(context, JSONObject().put("deliveries", JSONArray(deliveries.map { it.toJson() })))
    }

    fun togglePatientAccountStatus(context: Context, userId: String) {
        val idx = users.indexOfFirst { it.id == userId }
        if (idx < 0) return
        val u = users[idx]
        users[idx] = u.copy(deactivated = !u.deactivated)
        pushPatchAsync(context, JSONObject().put("users", JSONArray(users.map { it.toJson() })))
    }

    fun reviewDobRequest(context: Context, requestId: String, approved: Boolean) {
        val idx = dobRequests.indexOfFirst { it.id == requestId }
        if (idx < 0) return
        val req = dobRequests[idx]
        val now = istNowIso()
        dobRequests[idx] = req.copy(
            status = if (approved) "Approved" else "Rejected",
            reviewedAt = now
        )
        if (approved) {
            val uIdx = users.indexOfFirst { it.id == req.patientUserId }
            if (uIdx >= 0) {
                users[uIdx] = users[uIdx].copy(dob = req.requestedDob)
            }
        }
        pushPatchAsync(context, JSONObject().apply {
            put("dobRequests", JSONArray(dobRequests.map { it.toJson() }))
            put("users", JSONArray(users.map { it.toJson() }))
        })
    }

    fun reviewRecoveryRequest(context: Context, requestId: String, approved: Boolean) {
        val idx = recoveryRequests.indexOfFirst { it.id == requestId }
        if (idx < 0) return
        val req = recoveryRequests[idx]
        val now = istNowIso()
        recoveryRequests[idx] = req.copy(
            status = if (approved) "Verified & Approved" else "Rejected",
            reviewedAt = now
        )
        if (approved) {
            val uIdx = users.indexOfFirst {
                it.mobile.contains(req.previousContact, true) ||
                    it.email.equals(req.previousContact, true) ||
                    it.fullName.equals(req.fullName, true)
            }
            if (uIdx >= 0) {
                val u = users[uIdx]
                users[uIdx] = u.copy(
                    mobile = req.newMobile.ifBlank { u.mobile },
                    email = req.newEmail.ifBlank { u.email },
                    deactivated = false
                )
            }
        }
        pushPatchAsync(context, JSONObject().apply {
            put("recoveryRequests", JSONArray(recoveryRequests.map { it.toJson() }))
            put("users", JSONArray(users.map { it.toJson() }))
        })
    }

    fun toggleFeedbackHidden(context: Context, apptId: String) {
        val idx = appointments.indexOfFirst { it.id == apptId }
        if (idx < 0) return
        val fb = appointments[idx].feedback ?: return
        appointments[idx] = appointments[idx].copy(
            feedback = fb.copy(hiddenByAdmin = !fb.hiddenByAdmin)
        )
        pushPatchAsync(context, JSONObject().put("appointments", JSONArray(appointments.map { it.toJson() })))
    }

    fun updateSmsAutomation(context: Context, next: ClinicSmsAutomation) {
        smsAutomation = next
        pushPatchAsync(context, JSONObject().put("smsAutomation", next.toJson()))
    }

    fun exportAppointmentsCsv(): String {
        val header = "Token,Date,Slot,Patient,Mobile,Channel,Status,FeeStatus,FeeMethod,AmountINR"
        val rows = appointments.map {
            "${it.token},${it.date},${it.slotDisplay},\"${it.patientName}\",\"${it.patientMobile}\",\"${it.channelDisplay}\",\"${it.status}\",${it.consultationFeeStatus},\"${it.consultationFeeMethod}\",${it.consultationFeeAmount}"
        }
        return (listOf(header) + rows).joinToString("\n")
    }

    fun exportPatientsCsv(): String {
        val header = "UserID,FullName,DOB,Gender,Mobile,Email,Minors,Status"
        val rows = patientAccounts.map {
            "${it.id},\"${it.fullName}\",${it.dob},${it.gender},\"${it.mobile}\",\"${it.email}\",${it.minorProfiles.size},${if (it.deactivated) "Deactivated" else "Active"}"
        }
        return (listOf(header) + rows).joinToString("\n")
    }

    fun exportCouriersCsv(): String {
        val header = "TrackingID,Token,Patient,City,Partner,Stage,AmountINR"
        val rows = deliveries.map {
            "\"${it.trackingNumber.ifBlank { "Pending" }}\",${it.token},\"${it.patientName}\",\"${it.address.city}\",\"${it.courierPartner}\",\"${it.stage}\",${it.totalAmount}"
        }
        return (listOf(header) + rows).joinToString("\n")
    }
}

fun buildPrescriptionHtml(appt: ClinicAppointment, rx: ClinicPrescriptionVersion): String {
    val remediesRows = rx.remedies.joinToString("") { r ->
        """
        <tr>
          <td style="padding:9px;border-bottom:1px solid #DCD5C8;"><strong>${r.remedyName}</strong> <span style="color:#8C6A22;font-weight:700;">${r.potency}</span><br/><span style="font-size:11px;color:#6B655D;">${r.form} · ${r.instructions}</span></td>
          <td style="padding:9px;border-bottom:1px solid #DCD5C8;">${r.frequency}</td>
          <td style="padding:9px;border-bottom:1px solid #DCD5C8;">${r.duration}</td>
        </tr>
        """.trimIndent()
    }
    val dietHtml = if (rx.dietaryGuidelines.isEmpty()) "" else
        "<p style='font-size:12px;'><strong>Dietary Guidelines:</strong> ${rx.dietaryGuidelines.joinToString(" · ")}</p>"

    return """
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <style>
        body { font-family: sans-serif; color: #1E1B18; margin: 24px; line-height: 1.48; background: #FFFFFF; }
        .header { background: #FAF7F0; border-top: 6px solid #1E1B18; border-bottom: 2px solid #B58A4A; padding: 14px 16px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-start; }
        .title { font-size: 20px; font-weight: 800; color: #1E1B18; margin: 0; }
        .tagline { font-size: 11px; font-weight: 600; font-style: italic; color: #8C6A22; margin: 2px 0 4px; }
        .sub { font-size: 11px; color: #6B655D; margin: 0; }
        .clinician { text-align: right; border-left: 1px solid #DCD5C8; padding-left: 14px; }
        .meta { background: #F7F5F0; border: 1px solid #DCD5C8; border-radius: 8px; padding: 12px 14px; margin-bottom: 12px; font-size: 12.5px; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12.5px; }
        th { text-align: left; background: #F6F2EA; color: #1E1B18; padding: 9px; border-bottom: 2px solid #B58A4A; font-size: 11px; text-transform: uppercase; }
        .footer { margin-top: 28px; border-top: 1px solid #DCD5C8; padding-top: 10px; font-size: 11px; color: #6B655D; display: flex; justify-content: space-between; }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <p class="title">SRI HOMOEO CARE</p>
          <p class="tagline">Cure at the Core · Classical Constitutional Homoeopathy</p>
          <p class="sub">100% Online Consultation Clinic · Daily 6:00 PM – 8:00 PM IST</p>
        </div>
        <div class="clinician">
          <p style="margin:0;font-size:13px;font-weight:700;">${rx.issuedBy}</p>
          <p class="sub">BHMS, MSc (Psychology) · Reg. No: 9496</p>
        </div>
      </div>
      <div class="meta">
        <strong>Patient:</strong> ${appt.patientName} (${appt.patientAge} yrs, ${appt.patientGender}) &nbsp;|&nbsp;
        <strong>Token:</strong> ${appt.token} &nbsp;|&nbsp; <strong>Rx Version:</strong> v${rx.version}<br/>
        <strong>Date:</strong> ${appt.date} (${appt.slotDisplay}) &nbsp;|&nbsp; <strong>Mobile:</strong> ${appt.patientMobile}<br/>
        <strong>Assessment:</strong> ${rx.patientSummaryNote}
      </div>
      <table>
        <thead><tr><th>Remedy &amp; Potency</th><th>Frequency</th><th>Duration</th></tr></thead>
        <tbody>$remediesRows</tbody>
      </table>
      $dietHtml
      <div class="footer">
        <span>Not for acute emergencies · Confidential Digital Rx</span>
        <span><strong>${rx.issuedBy}</strong> · Reg. No: 9496</span>
      </div>
    </body>
    </html>
    """.trimIndent()
}

fun printPrescriptionHtml(context: Context, appt: ClinicAppointment, rx: ClinicPrescriptionVersion) {
    val webView = WebView(context)
    webView.webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean = false
        override fun onPageFinished(view: WebView, url: String) {
            val printManager = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager ?: return
            val jobName = "SriHomoeoCare_${appt.token}_RxV${rx.version}"
            val adapter = view.createPrintDocumentAdapter(jobName)
            printManager.print(jobName, adapter, PrintAttributes.Builder().build())
        }
    }
    webView.loadDataWithBaseURL(null, buildPrescriptionHtml(appt, rx), "text/HTML", "UTF-8", null)
}

fun shareTextContent(context: Context, subject: String, body: String) {
    val intent = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(Intent.EXTRA_SUBJECT, subject)
        putExtra(Intent.EXTRA_TEXT, body)
    }
    context.startActivity(Intent.createChooser(intent, subject))
}
