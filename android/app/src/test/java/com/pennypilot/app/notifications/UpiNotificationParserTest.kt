package com.pennypilot.app.notifications

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.time.Instant
import java.time.ZoneId

/**
 * Runs the same shared fixtures as the TypeScript reference (src/__tests__/upiParser.test.ts).
 * The fixture file is copied from fixtures/notification-cases.json into src/test/resources.
 * Both suites must pass before a parser change is accepted.
 */
class UpiNotificationParserTest {

    private val zone = ZoneId.of("Asia/Kolkata")

    private fun loadCases(): List<JSONObject> {
        val text = javaClass.classLoader!!.getResourceAsStream("notification-cases.json")!!.bufferedReader().readText()
        val arr = JSONObject(text).getJSONArray("cases")
        return (0 until arr.length()).map { arr.getJSONObject(it) }
    }

    @Test
    fun sharedFixturesMatch() {
        for (case in loadCases()) {
            val name = case.getString("name")
            val postedAt = java.time.LocalDateTime.parse(case.getString("postedAt")).atZone(zone).toInstant().toEpochMilli()
            val result = UpiNotificationParser.parse(case.getString("title"), case.getString("text"), postedAt, zone)
            val expect = case.getJSONObject("expect")
            if (expect.getString("verdict") == "rejected") {
                assertTrue("$name: expected rejection", result is ParseResult.Rejected)
                assertEquals("$name reason", expect.getString("reason"), (result as ParseResult.Rejected).reason.code)
                continue
            }
            assertTrue("$name: expected candidate", result is ParseResult.Candidate)
            val p = (result as ParseResult.Candidate).parsed
            if (expect.has("type")) {
                val actualType = when (p.type) {
                    CandidateType.EXPENSE -> "expense"
                    CandidateType.INCOME -> "income"
                    CandidateType.REFUND -> "refund"
                }
                assertEquals("$name type", expect.getString("type"), actualType)
            }
            if (expect.has("amount")) assertEquals("$name amount", expect.getDouble("amount"), p.amount, 0.001)
            if (expect.has("merchant")) assertEquals("$name merchant", expect.getString("merchant"), p.merchant)
            if (expect.has("reference")) assertEquals("$name reference", expect.getString("reference"), p.reference)
            if (expect.has("accountHint")) assertEquals("$name accountHint", expect.getString("accountHint"), p.accountHint)
            if (expect.has("date")) assertEquals("$name date", expect.getString("date"), p.date)
            if (expect.has("time")) assertEquals("$name time", expect.getString("time"), p.time)
        }
    }

    @Test
    fun unverifiedSourcesAreCappedAtSixTenths() {
        assertEquals(0.6, UpiNotificationParser.capConfidence(0.9, verified = false, hasMerchant = true), 0.001)
    }

    @Test
    fun missingMerchantIsCappedEvenWhenVerified() {
        assertEquals(0.6, UpiNotificationParser.capConfidence(0.9, verified = true, hasMerchant = false), 0.001)
    }

    @Test
    fun impossibleDateFallsBackToPostedDate() {
        val posted = Instant.parse("2026-12-02T10:00:00Z").toEpochMilli()
        val r = UpiNotificationParser.parse("Paid", "You paid ₹10 to Chai on 31/02/2026", posted, zone) as ParseResult.Candidate
        assertEquals("2026-12-02", r.parsed.date)
        assertEquals(false, r.parsed.hasExplicitDate)
    }

    @Test
    fun nothingIsReadWhenNotificationIsNotAPayment() {
        val r = UpiNotificationParser.parse("Hi", "How are you?", 0L, zone)
        assertTrue(r is ParseResult.Rejected)
        assertNull((r as? ParseResult.Candidate)?.parsed)
    }
}
