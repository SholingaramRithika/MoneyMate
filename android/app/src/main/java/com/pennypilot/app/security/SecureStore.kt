package com.pennypilot.app.security

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKeys

/**
 * Encrypted preferences for sensitive app settings: the PIN hash, the failed-attempt counter, the lockout time,
 * and the list of payment apps being monitored. Values are encrypted with AES-256-GCM. Keys are protected by
 * a master key in the Android Keystore. Nothing sensitive is written to plain SharedPreferences or to the web layer.
 */
class SecureStore(context: Context) {

    // security-crypto 1.0.0: the master key is referenced by a Keystore alias, created from AES256_GCM_SPEC if absent.
    private val prefs: SharedPreferences = EncryptedSharedPreferences.create(
        FILE_NAME,
        MasterKeys.getOrCreate(MasterKeys.AES256_GCM_SPEC),
        context,
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
    )

    var pinHash: String?
        get() = prefs.getString(KEY_PIN_HASH, null)
        set(value) = prefs.edit().putString(KEY_PIN_HASH, value).apply()

    var failedAttempts: Int
        get() = prefs.getInt(KEY_FAILURES, 0)
        set(value) = prefs.edit().putInt(KEY_FAILURES, value).apply()

    /** Epoch milliseconds until which PIN entry is blocked. 0 means not locked out. */
    var lockedUntil: Long
        get() = prefs.getLong(KEY_LOCKED_UNTIL, 0L)
        set(value) = prefs.edit().putLong(KEY_LOCKED_UNTIL, value).apply()

    var monitoredPackages: Set<String>
        get() = prefs.getStringSet(KEY_MONITORED, emptySet()) ?: emptySet()
        set(value) = prefs.edit().putStringSet(KEY_MONITORED, value.toSet()).apply()

    /** Removes the PIN and its lockout state. Used by "Remove PIN" after the current PIN has been verified. */
    fun clearPin() {
        prefs.edit().remove(KEY_PIN_HASH).remove(KEY_FAILURES).remove(KEY_LOCKED_UNTIL).apply()
    }

    companion object {
        private const val FILE_NAME = "pennypilot_secure_prefs"
        private const val KEY_PIN_HASH = "pin_hash"
        private const val KEY_FAILURES = "pin_failures"
        private const val KEY_LOCKED_UNTIL = "pin_locked_until"
        private const val KEY_MONITORED = "monitored_packages"
        const val MAX_ATTEMPTS = 5
        const val LOCKOUT_MILLIS = 30_000L
    }
}
