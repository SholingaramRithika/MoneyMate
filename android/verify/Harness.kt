package com.pennypilot.app.notifications

import java.io.File
import java.time.LocalDateTime
import java.time.ZoneId
import java.util.Locale

fun main() {
    val zone = ZoneId.of("Asia/Kolkata")
    var failures = 0
    var checks = 0
    fun check(ok: Boolean, msg: String) {
        checks++
        if (!ok) { failures++; println("FAIL: $msg") }
    }

    val rows = File("/home/claude/kt-harness/cases.tsv").readLines().filter { it.isNotBlank() }.map { it.split("\t") }
    var fingerprintChecked = 0
    for (r in rows) {
        val name = r[0]; val title = r[1]; val text = r[2]; val postedAt = r[3]
        val exp = r.subList(4, 14)
        val verdict = exp[0]; val reason = exp[1]; val type = exp[2]; val amount = exp[3]
        val merchant = exp[4]; val date = exp[5]; val time = exp[6]; val reference = exp[7]; val accountHint = exp[8]; val fingerprint = exp[9]
        val millis = LocalDateTime.parse(postedAt).atZone(zone).toInstant().toEpochMilli()
        val result = UpiNotificationParser.parse(title, text, millis, zone)

        if (verdict == "rejected") {
            check(result is ParseResult.Rejected, "$name: expected rejection")
            if (result is ParseResult.Rejected) check(result.reason.code == reason, "$name: reason ${result.reason.code} != $reason")
            continue
        }
        check(result is ParseResult.Candidate, "$name: expected candidate")
        if (result !is ParseResult.Candidate) continue
        val p = result.parsed
        val typeStr = when (p.type) { CandidateType.EXPENSE -> "expense"; CandidateType.INCOME -> "income"; CandidateType.REFUND -> "refund" }
        if (type != "*") check(typeStr == type, "$name: type $typeStr != $type")
        if (amount != "*") check(Math.abs(p.amount - amount.toDouble()) < 0.001, "$name: amount ${p.amount} != $amount")
        if (merchant != "*") check(p.merchant == merchant, "$name: merchant '${p.merchant}' != '$merchant'")
        if (date != "*") check(p.date == date, "$name: date ${p.date} != $date")
        if (time != "*") check(p.time == time, "$name: time ${p.time} != $time")
        if (reference != "*") check((p.reference ?: "NULL") == reference, "$name: reference ${p.reference} != $reference")
        if (accountHint != "*") check((p.accountHint ?: "NULL") == accountHint, "$name: accountHint ${p.accountHint} != $accountHint")
        if (fingerprint != "*") {
            val fp = DetectionFingerprint.of(typeStr, p.amount, p.date, p.merchant, p.reference)
            check(fp == fingerprint, "$name: fingerprint '$fp' != '$fingerprint'")
            fingerprintChecked++
        }
    }

    // Locale independence: the same payment under a comma-decimal locale gives the same parse and fingerprint.
    val english = Locale.getDefault()
    val postedAt = LocalDateTime.parse("2026-12-05T13:10:00").atZone(zone).toInstant().toEpochMilli()
    val a = UpiNotificationParser.parse("Payment successful", "You paid ₹450.00 to Swiggy on 05 Dec 2026 via UPI. Ref 412345678901", postedAt, zone) as ParseResult.Candidate
    Locale.setDefault(Locale.GERMANY)
    val b = UpiNotificationParser.parse("Payment successful", "You paid ₹450.00 to Swiggy on 05 Dec 2026 via UPI. Ref 412345678901", postedAt, zone) as ParseResult.Candidate
    val fa = DetectionFingerprint.of("expense", a.parsed.amount, a.parsed.date, a.parsed.merchant, a.parsed.reference)
    val fb = DetectionFingerprint.of("expense", b.parsed.amount, b.parsed.date, b.parsed.merchant, b.parsed.reference)
    Locale.setDefault(english)
    check(fa == fb, "locale: fingerprint differs under German locale: '$fa' vs '$fb'")
    check(a.parsed.amount == b.parsed.amount && a.parsed.time == b.parsed.time, "locale: parse differs under German locale")

    // Package-name rules and resolution (mirrors PaymentApps and the TypeScript resolver).
    check(PaymentApps.isValidPackageName("com.phonepe.app"), "valid package rejected")
    check(PaymentApps.isValidPackageName("in.co.examplebank.mobile"), "valid bank package rejected")
    for (bad in listOf("phonepe", "com..bad", "com.1bad.app", "com.bad app", "com.bad/app", "")) {
        check(!PaymentApps.isValidPackageName(bad), "invalid package accepted: '$bad'")
    }
    check(PaymentApps.resolve("not a package") == null, "invalid package resolved")
    check(PaymentApps.resolve("in.co.examplebank.mobile")?.verified == false, "user app must be unverified")
    check(PaymentApps.ALL.all { !it.verified }, "built-in app marked verified before device check")

    // Merchant normalisation keeps ASCII letters and digits only.
    check(DetectionFingerprint.normaliseMerchant("Café Ravi & Co.") == "cafravico", "normalisation of accented name")
    check(DetectionFingerprint.normaliseMerchant("SWIGGY-India") == "swiggyindia", "normalisation of hyphenated name")
    check(DetectionFingerprint.of("income", 750.0, "2026-12-04", "", "778899001122") == "income|750.00|2026-12-04|unknownpayee|778899001122", "payee placeholder")

    println("checks=$checks failures=$failures fingerprintsChecked=$fingerprintChecked cases=${rows.size}")
    if (failures > 0) kotlin.system.exitProcess(1)
}
