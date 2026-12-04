package com.pennypilot.app.security

import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

/**
 * PIN hashing with PBKDF2-HMAC-SHA256, a random 16-byte salt and 210,000 iterations.
 * The PIN itself is never stored. Stored format: "v1:<iterations>:<salt-base64>:<hash-base64>".
 * Verification is constant-time.
 */
object PinHasher {
    private const val ALGORITHM = "PBKDF2WithHmacSHA256"
    private const val ITERATIONS = 210_000
    private const val KEY_BITS = 256
    private const val SALT_BYTES = 16
    private val random = SecureRandom()

    fun hash(pin: String): String {
        require(pin.matches(Regex("^\\d{4,6}$"))) { "PIN must be 4 to 6 digits" }
        val salt = ByteArray(SALT_BYTES).also { random.nextBytes(it) }
        val hash = derive(pin, salt, ITERATIONS)
        val enc = Base64.getEncoder()
        return "v1:$ITERATIONS:${enc.encodeToString(salt)}:${enc.encodeToString(hash)}"
    }

    fun verify(pin: String, stored: String): Boolean {
        val parts = stored.split(":")
        if (parts.size != 4 || parts[0] != "v1") return false
        val iterations = parts[1].toIntOrNull() ?: return false
        val dec = Base64.getDecoder()
        val salt = try { dec.decode(parts[2]) } catch (e: IllegalArgumentException) { return false }
        val expected = try { dec.decode(parts[3]) } catch (e: IllegalArgumentException) { return false }
        val actual = derive(pin, salt, iterations)
        return MessageDigest.isEqual(actual, expected)
    }

    private fun derive(pin: String, salt: ByteArray, iterations: Int): ByteArray {
        val spec = PBEKeySpec(pin.toCharArray(), salt, iterations, KEY_BITS)
        try {
            return SecretKeyFactory.getInstance(ALGORITHM).generateSecret(spec).encoded
        } finally {
            spec.clearPassword()
        }
    }
}
