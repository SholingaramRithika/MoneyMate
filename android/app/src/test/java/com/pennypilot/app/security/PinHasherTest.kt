package com.pennypilot.app.security

import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PinHasherTest {
    @Test
    fun correctPinVerifies() {
        val stored = PinHasher.hash("2580")
        assertTrue(PinHasher.verify("2580", stored))
    }

    @Test
    fun wrongPinIsRejected() {
        val stored = PinHasher.hash("2580")
        assertFalse(PinHasher.verify("2581", stored))
    }

    @Test
    fun storedValueIsNotThePlainPin() {
        val stored = PinHasher.hash("2580")
        assertFalse(stored.contains("2580"))
    }

    @Test
    fun sameProofDifferentSaltsGiveDifferentHashes() {
        assertNotEquals(PinHasher.hash("123456"), PinHasher.hash("123456"))
    }

    @Test
    fun malformedStoredValueNeverVerifies() {
        assertFalse(PinHasher.verify("1234", "garbage"))
        assertFalse(PinHasher.verify("1234", "v1:notanumber:AAAA:BBBB"))
    }

    @Test(expected = IllegalArgumentException::class)
    fun nonDigitPinIsRefused() {
        PinHasher.hash("12ab")
    }
}
