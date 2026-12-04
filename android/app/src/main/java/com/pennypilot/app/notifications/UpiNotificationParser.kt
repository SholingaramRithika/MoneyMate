package com.pennypilot.app.notifications

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime
import java.util.Locale

/*
 * Pure parser: no Android imports, so it runs in JVM unit tests.
 * Mirrors src/native/upiParser.ts rule for rule. Both are tested against fixtures/notification-cases.json.
 * If a rule changes here, change it in the TypeScript reference too, and keep the shared fixtures passing.
 *
 * Principle: only a notification that clearly describes a completed payment becomes a candidate.
 * Anything ambiguous is rejected. Nothing is guessed. Every candidate goes to the review queue.
 */

enum class CandidateType { EXPENSE, INCOME, REFUND }

data class ParsedNotification(
    val type: CandidateType,
    val amount: Double,
    val merchant: String,
    val date: String,      // YYYY-MM-DD
    val time: String,      // HH:mm
    val reference: String?,
    val accountHint: String?,
    val confidence: Double,
    val hasExplicitDate: Boolean,
)

enum class RejectReason(val code: String) {
    NO_AMOUNT("no_amount"),
    NOT_COMPLETED("not_completed"),
    FAILED_OR_DECLINED("failed_or_declined"),
    PENDING("pending"),
    SENSITIVE_OR_OTP("sensitive_or_otp"),
    PROMOTIONAL("promotional"),
    PAYMENT_REQUEST("payment_request"),
    NO_DIRECTION("no_direction"),
}

sealed class ParseResult {
    data class Candidate(val parsed: ParsedNotification) : ParseResult()
    data class Rejected(val reason: RejectReason) : ParseResult()
}

object UpiNotificationParser {

    private const val MAX_AMOUNT = 10_000_000.0

    private data class Rejection(val regex: Regex, val reason: RejectReason)

    private val REJECTIONS = listOf(
        Rejection(Regex("""\b(otp|one[- ]time password|passcode|cvv|do not share|password)\b""", RegexOption.IGNORE_CASE), RejectReason.SENSITIVE_OR_OTP),
        Rejection(Regex("""\b(failed|declined|unsuccessful|not completed|could not be (completed|processed))\b""", RegexOption.IGNORE_CASE), RejectReason.FAILED_OR_DECLINED),
        Rejection(Regex("""\b(pending|processing|initiated|in progress)\b""", RegexOption.IGNORE_CASE), RejectReason.PENDING),
        Rejection(Regex("""\b(offer|cashback offer|reward|discount|limited time|sale)\b""", RegexOption.IGNORE_CASE), RejectReason.PROMOTIONAL),
        Rejection(Regex("""\b(requests? (you )?to pay|(wants?|asks?|asked) (you )?to pay|asked? you to pay|payment request|collect request|reminder|bill due|expires?)\b""", RegexOption.IGNORE_CASE), RejectReason.PAYMENT_REQUEST),
    )

    private val REFUND = Regex("""\b(refund(ed)?|reversed|reversal)\b""", RegexOption.IGNORE_CASE)

    // Outgoing money. "paid you" and "sent you" are incoming, so they are excluded here and matched as credits.
    private val DEBIT = Regex(
        """\b(paid(?!\s+you\b)|sent(?!\s+you\b)|debited|spent|withdrawn|deducted|transferred to|payment (?:of )?(?:\u20B9|rs\.?|inr)?\s*[0-9][0-9,.]*\s+to)\b""",
        RegexOption.IGNORE_CASE,
    )
    private val CREDIT = Regex("""\b(received|credited|deposited|paid you|sent you)\b""", RegexOption.IGNORE_CASE)

    // \u20B9 is the rupee sign, written as an escape so the source stays plain ASCII.
    private val AMOUNT = Regex("""(?:\u20B9|\brs\.?|\binr\b)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)""", RegexOption.IGNORE_CASE)

    private val MERCHANT = Regex(
        """\b(?:to|at|from)\s+([A-Za-z0-9][A-Za-z0-9&.' _-]{1,39}?)(?=\s+(?:on|via|using|ref|reference|upi|txn|transaction|utr|from|a/c|ac|account|with|successful|successfully|done|completed|to|for)\b|[.,;]|$)""",
        RegexOption.IGNORE_CASE,
    )
    private val REFERENCE = Regex("""\b(?:ref(?:erence)?|txn|transaction|utr)(?:\s*(?:id|no\.?|number))?\s*[:#]?\s*([A-Za-z0-9]{6,})\b""", RegexOption.IGNORE_CASE)
    private val ACCOUNT = Regex("""\b(?:a/c|acct?|account)\s*(?:no\.?|number)?\s*(?:ending(?: in| with)?|x+|\*+)?\s*(\d{4})\b""", RegexOption.IGNORE_CASE)
    private val TIME = Regex("""\b(\d{1,2}):(\d{2})\s*(am|pm)?\b""", RegexOption.IGNORE_CASE)
    private val DATE_NUMERIC = Regex("""\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b""")
    private val DATE_TEXT = Regex("""\b(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})\b""", RegexOption.IGNORE_CASE)

    // A payee is never a bare bank word, and never a phrase that starts with "your" or "you" ("your bank account").
    private val NON_MERCHANTS = Regex("""^((your|you)\b.*|account|bank|bank account|the|a/c|acct|upi|wallet|card)$""", RegexOption.IGNORE_CASE)

    private val MONTHS = mapOf(
        "jan" to 1, "feb" to 2, "mar" to 3, "apr" to 4, "may" to 5, "jun" to 6,
        "jul" to 7, "aug" to 8, "sep" to 9, "oct" to 10, "nov" to 11, "dec" to 12,
    )

    fun parse(title: String, text: String, postedAtMillis: Long, zone: ZoneId = ZoneId.systemDefault()): ParseResult {
        val body = "$title $text".replace(Regex("\\s+"), " ").trim()

        for (rule in REJECTIONS) {
            if (rule.regex.containsMatchIn(body)) return ParseResult.Rejected(rule.reason)
        }

        val amountMatch = AMOUNT.find(body) ?: return ParseResult.Rejected(RejectReason.NO_AMOUNT)
        val amount = amountMatch.groupValues[1].replace(",", "").toDoubleOrNull()
            ?: return ParseResult.Rejected(RejectReason.NO_AMOUNT)
        if (amount <= 0.0 || amount > MAX_AMOUNT) return ParseResult.Rejected(RejectReason.NO_AMOUNT)

        val isRefund = REFUND.containsMatchIn(body)
        val isDebit = DEBIT.containsMatchIn(body)
        val isCredit = CREDIT.containsMatchIn(body)
        if (!isRefund && !isDebit && !isCredit) return ParseResult.Rejected(RejectReason.NOT_COMPLETED)
        if (!isRefund && isDebit && isCredit) return ParseResult.Rejected(RejectReason.NO_DIRECTION)

        val type = when {
            isRefund -> CandidateType.REFUND
            isDebit -> CandidateType.EXPENSE
            else -> CandidateType.INCOME
        }

        val merchant = MERCHANT.find(body)?.groupValues?.get(1)?.trim()
            ?.takeIf { it.isNotEmpty() && !NON_MERCHANTS.matches(it) }
            .orEmpty()

        val reference = REFERENCE.find(body)?.groupValues?.get(1)?.takeIf { it.any(Char::isDigit) }
        val accountHint = ACCOUNT.find(body)?.groupValues?.get(1)

        val posted = postedAt(postedAtMillis, zone)
        var date = posted.first
        var hasExplicitDate = false
        val numeric = DATE_NUMERIC.find(body)
        val textual = DATE_TEXT.find(body)
        if (numeric != null) {
            isoDate(numeric.groupValues[3].toInt(), numeric.groupValues[2].toInt(), numeric.groupValues[1].toInt())?.let {
                date = it; hasExplicitDate = true
            }
        } else if (textual != null && MONTHS[textual.groupValues[2].lowercase(Locale.ROOT)] != null) {
            isoDate(textual.groupValues[3].toInt(), MONTHS.getValue(textual.groupValues[2].lowercase(Locale.ROOT)), textual.groupValues[1].toInt())?.let {
                date = it; hasExplicitDate = true
            }
        }

        var time = posted.second
        TIME.find(body)?.let { t ->
            var h = t.groupValues[1].toInt()
            val mins = t.groupValues[2].toInt()
            val meridiem = t.groupValues[3].lowercase(Locale.ROOT)
            if (meridiem == "pm" && h < 12) h += 12
            if (meridiem == "am" && h == 12) h = 0
            if (h <= 23 && mins <= 59) time = String.format(Locale.ROOT, "%02d:%02d", h, mins)
        }

        var confidence = 0.45
        if (merchant.isNotEmpty()) confidence += 0.15
        if (reference != null) confidence += 0.15
        if (hasExplicitDate) confidence += 0.05
        if (accountHint != null) confidence += 0.05

        return ParseResult.Candidate(
            ParsedNotification(
                type = type,
                amount = Math.round(amount * 100) / 100.0,
                merchant = merchant,
                date = date,
                time = time,
                reference = reference,
                accountHint = accountHint,
                confidence = Math.round(confidence * 100) / 100.0,
                hasExplicitDate = hasExplicitDate,
            ),
        )
    }

    /** Caps confidence. Unverified apps cannot score above 0.6 and a missing merchant also caps at 0.6. */
    fun capConfidence(confidence: Double, verified: Boolean, hasMerchant: Boolean): Double {
        var cap = if (verified) 0.95 else 0.6
        if (!hasMerchant) cap = minOf(cap, 0.6)
        return Math.round(minOf(confidence, cap) * 100) / 100.0
    }

    private fun postedAt(millis: Long, zone: ZoneId): Pair<String, String> {
        val zdt: ZonedDateTime = Instant.ofEpochMilli(millis).atZone(zone)
        return Pair(
            String.format(Locale.ROOT, "%04d-%02d-%02d", zdt.year, zdt.monthValue, zdt.dayOfMonth),
            String.format(Locale.ROOT, "%02d:%02d", zdt.hour, zdt.minute),
        )
    }

    /** Returns YYYY-MM-DD, or null for impossible dates such as 31 February. */
    private fun isoDate(year: Int, month: Int, day: Int): String? {
        return try {
            val d = LocalDate.of(year, month, day)
            String.format(Locale.ROOT, "%04d-%02d-%02d", d.year, d.monthValue, d.dayOfMonth)
        } catch (e: java.time.DateTimeException) {
            null
        }
    }
}
