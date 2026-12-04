package com.pennypilot.app.notifications

import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.time.ZoneId
import java.util.Locale

/**
 * Duplicate-detection identity and package-name rules.
 * The fingerprint must match candidateFingerprint() in src/native/candidates.ts exactly.
 * The shared fixtures carry the expected fingerprint for each payment shape, so both languages are checked against
 * the same literal strings.
 */
class DetectionFingerprintTest {

    private val zone = ZoneId.of("Asia/Kolkata")
    private var savedLocale: Locale? = null

    @Before
    fun saveLocale() {
        savedLocale = Locale.getDefault()
    }

    @After
    fun restoreLocale() {
        savedLocale?.let { Locale.setDefault(it) }
    }

    private fun loadCases(): List<JSONObject> {
        val text = javaClass.classLoader!!.getResourceAsStream("notification-cases.json")!!.bufferedReader().readText()
        val arr = JSONObject(text).getJSONArray("cases")
        return (0 until arr.length()).map { arr.getJSONObject(it) }
    }

    @Test
    fun fixtureFingerprintsMatchTheTypeScriptReference() {
        var checked = 0
        for (case in loadCases()) {
            val expect = case.getJSONObject("expect")
            if (!expect.has("fingerprint")) continue
            val name = case.getString("name")
            val postedAt = java.time.LocalDateTime.parse(case.getString("postedAt")).atZone(zone).toInstant().toEpochMilli()
            val result = UpiNotificationParser.parse(case.getString("title"), case.getString("text"), postedAt, zone)
            assertTrue("$name: expected candidate", result is ParseResult.Candidate)
            val p = (result as ParseResult.Candidate).parsed
            val type = when (p.type) {
                CandidateType.EXPENSE -> "expense"
                CandidateType.INCOME -> "income"
                CandidateType.REFUND -> "refund"
            }
            val fp = DetectionFingerprint.of(type, p.amount, p.date, p.merchant, p.reference)
            assertEquals("$name fingerprint", expect.getString("fingerprint"), fp)
            checked++
        }
        assertTrue("expected at least six fingerprint fixtures, found $checked", checked >= 6)
    }

    @Test
    fun fingerprintIsIdenticalUnderACommaDecimalLocale() {
        val english = DetectionFingerprint.of("expense", 450.0, "2026-12-05", "Swiggy", "412345678901")
        Locale.setDefault(Locale.GERMANY)
        val german = DetectionFingerprint.of("expense", 450.0, "2026-12-05", "Swiggy", "412345678901")
        assertEquals("expense|450.00|2026-12-05|swiggy|412345678901", english)
        assertEquals(english, german)
    }

    @Test
    fun parserOutputIsIdenticalUnderACommaDecimalLocale() {
        val postedAt = java.time.LocalDateTime.parse("2026-12-05T13:10:00").atZone(zone).toInstant().toEpochMilli()
        Locale.setDefault(Locale.GERMANY)
        val result = UpiNotificationParser.parse("Payment successful", "You paid ₹450.00 to Swiggy on 05 Dec 2026 via UPI. Ref 412345678901", postedAt, zone)
        val p = (result as ParseResult.Candidate).parsed
        assertEquals(450.0, p.amount, 0.001)
        assertEquals("2026-12-05", p.date)
    }

    @Test
    fun merchantNormalisationKeepsAsciiLettersAndDigitsOnly() {
        assertEquals("cafravico", DetectionFingerprint.normaliseMerchant("Café Ravi & Co."))
        assertEquals("swiggyindia", DetectionFingerprint.normaliseMerchant("SWIGGY-India"))
    }

    @Test
    fun aMissingPayeeUsesTheSamePlaceholderAsTypeScript() {
        val fp = DetectionFingerprint.of("income", 750.0, "2026-12-04", "", "778899001122")
        assertEquals("income|750.00|2026-12-04|unknownpayee|778899001122", fp)
    }

    @Test
    fun differentReferenceIsADifferentPayment() {
        val a = DetectionFingerprint.of("expense", 450.0, "2026-12-05", "Swiggy", "412345678901")
        val b = DetectionFingerprint.of("expense", 450.0, "2026-12-05", "Swiggy", "999900001111")
        assertFalse(a == b)
    }

    @Test
    fun knownAppsResolveToTheirBuiltInEntry() {
        val app = PaymentApps.resolve("com.phonepe.app")
        assertEquals("PhonePe", app?.label)
        assertFalse(app!!.verified)
    }

    @Test
    fun aUserAddedPackageResolvesAsUnverified() {
        val app = PaymentApps.resolve("in.co.examplebank.mobile")
        assertEquals("in.co.examplebank.mobile", app?.packageName)
        assertFalse(app!!.verified)
    }

    @Test
    fun invalidPackageNamesAreRefused() {
        assertNull(PaymentApps.resolve("not a package"))
        assertNull(PaymentApps.resolve("phonepe"))
        assertNull(PaymentApps.resolve("com..bad"))
        assertNull(PaymentApps.resolve("com.1bad.app"))
        assertFalse(PaymentApps.isValidPackageName(""))
        assertTrue(PaymentApps.isValidPackageName("com.phonepe.app"))
    }
}
