package com.pennypilot.app.notifications

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.Locale
import java.util.UUID

/**
 * Local queue of parsed detections, stored as JSON lines in the app's private files directory.
 *
 * Only parsed fields are written. The notification title and text are never saved here.
 * The web layer reads the queue, stores the records in its own database, and then acknowledges them by id.
 * Records are removed only after acknowledgement, so a crash between reading and storing cannot lose a detection.
 */
class DetectionQueue(context: Context) {

    private val file = File(context.filesDir, FILE_NAME)

    @Synchronized
    fun append(record: DetectionRecord): Boolean {
        val existing = readAll()
        // Drop an exact repeat posted within the window (notifications are often re-posted when updated).
        val repeat = existing.any {
            it.fingerprint == record.fingerprint && record.detectedAtMillis - it.detectedAtMillis < REPEAT_WINDOW_MILLIS
        }
        if (repeat) return false
        val kept = (existing + record).takeLast(MAX_RECORDS)
        writeAll(kept)
        return true
    }

    @Synchronized
    fun readAll(): List<DetectionRecord> {
        if (!file.exists()) return emptyList()
        return file.readLines().mapNotNull { line ->
            try {
                DetectionRecord.fromJson(JSONObject(line))
            } catch (e: Exception) {
                null // A damaged line is skipped rather than blocking the rest of the queue.
            }
        }
    }

    @Synchronized
    fun acknowledge(ids: Set<String>) {
        if (ids.isEmpty()) return
        writeAll(readAll().filterNot { it.id in ids })
    }

    private fun writeAll(records: List<DetectionRecord>) {
        val tmp = File(file.parentFile, "$FILE_NAME.tmp")
        tmp.writeText(records.joinToString("\n") { it.toJson().toString() } + if (records.isEmpty()) "" else "\n")
        if (!tmp.renameTo(file)) {
            file.writeText(tmp.readText())
            tmp.delete()
        }
    }

    companion object {
        private const val FILE_NAME = "pending_detections.jsonl"
        private const val MAX_RECORDS = 500
        private const val REPEAT_WINDOW_MILLIS = 10 * 60 * 1000L
    }
}

data class DetectionRecord(
    val id: String,
    val packageName: String,
    val sourceLabel: String,
    val verified: Boolean,
    val type: String,           // expense | income | refund
    val amount: Double,
    val merchant: String,
    val date: String,
    val time: String,
    val reference: String?,
    val accountHint: String?,
    val confidence: Double,
    val detectedAt: String,     // ISO-8601 instant
    val detectedAtMillis: Long,
) {
    /** Same fields the web layer uses to recognise a payment. Used only for the queue's repeat check. */
    val fingerprint: String
        get() = DetectionFingerprint.of(type, amount, date, merchant, reference)

    fun toJson(): JSONObject = JSONObject()
        .put("id", id)
        .put("packageName", packageName)
        .put("sourceLabel", sourceLabel)
        .put("verified", verified)
        .put("type", type)
        .put("amount", amount)
        .put("merchant", merchant)
        .put("date", date)
        .put("time", time)
        .put("reference", reference ?: JSONObject.NULL)
        .put("accountHint", accountHint ?: JSONObject.NULL)
        .put("confidence", confidence)
        .put("detectedAt", detectedAt)
        .put("detectedAtMillis", detectedAtMillis)

    companion object {
        fun fromJson(o: JSONObject): DetectionRecord = DetectionRecord(
            id = o.getString("id"),
            packageName = o.getString("packageName"),
            sourceLabel = o.getString("sourceLabel"),
            verified = o.getBoolean("verified"),
            type = o.getString("type"),
            amount = o.getDouble("amount"),
            merchant = o.getString("merchant"),
            date = o.getString("date"),
            time = o.getString("time"),
            reference = if (o.isNull("reference")) null else o.getString("reference"),
            accountHint = if (o.isNull("accountHint")) null else o.getString("accountHint"),
            confidence = o.getDouble("confidence"),
            detectedAt = o.getString("detectedAt"),
            detectedAtMillis = o.getLong("detectedAtMillis"),
        )

        fun newId(): String = UUID.randomUUID().toString()
    }
}

/**
 * Identity of a payment, used to recognise a re-posted notification. Must produce exactly the same string as
 * candidateFingerprint() in src/native/candidates.ts. Locale-independent: amounts use Locale.ROOT and the merchant
 * keeps only ASCII letters and digits, matching the TypeScript normaliseMerchant().
 */
object DetectionFingerprint {
    /** Same placeholder the TypeScript buildCandidate() uses when a payment has no payee. */
    const val UNKNOWN_PAYEE = "Unknown payee"

    fun of(type: String, amount: Double, date: String, merchant: String, reference: String?): String =
        listOf(
            type,
            String.format(Locale.ROOT, "%.2f", amount),
            date,
            normaliseMerchant(merchant.ifEmpty { UNKNOWN_PAYEE }),
            reference.orEmpty(),
        ).joinToString("|")

    fun normaliseMerchant(s: String): String =
        s.lowercase(Locale.ROOT).filter { it in 'a'..'z' || it in '0'..'9' }
}

/** Kept for the JSON array helpers used by the plugin when it returns records to JavaScript. */
internal fun List<DetectionRecord>.toJsonArray(): JSONArray {
    val arr = JSONArray()
    forEach { arr.put(it.toJson()) }
    return arr
}
