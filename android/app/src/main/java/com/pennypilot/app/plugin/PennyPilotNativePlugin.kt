package com.pennypilot.app.plugin

import android.content.Intent
import android.provider.Settings
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.pennypilot.app.notifications.DetectionQueue
import com.pennypilot.app.notifications.PaymentApps
import com.pennypilot.app.notifications.toJsonArray
import com.pennypilot.app.security.PinHasher
import com.pennypilot.app.security.SecureStore
import org.json.JSONArray
import org.json.JSONObject

/**
 * Bridge between the web app and the native code. Each method is a narrow, explicit operation.
 * Nothing here exposes raw notification content, PIN hashes or any other secret to JavaScript.
 */
@CapacitorPlugin(name = "PennyPilotNative")
class PennyPilotNativePlugin : Plugin() {

    private val store by lazy { SecureStore(context) }
    private val queue by lazy { DetectionQueue(context) }

    @PluginMethod
    fun getNotificationAccess(call: PluginCall) {
        val granted = NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)
        call.resolve(JSObject().put("granted", granted))
    }

    /** Opens Android's own notification access screen. The user switches MoneyMate on or off there. */
    @PluginMethod
    fun openNotificationAccessSettings(call: PluginCall) {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun setMonitoredApps(call: PluginCall) {
        val arr: JSONArray = call.getArray("packages") ?: JSONArray()
        val packages = (0 until arr.length())
            .map { arr.getString(it) }
            .filter { PaymentApps.isValidPackageName(it) }
            .toSet()
        store.monitoredPackages = packages
        call.resolve()
    }

    @PluginMethod
    fun readPendingDetections(call: PluginCall) {
        call.resolve(JSObject().put("records", queue.readAll().toJsonArray()))
    }

    @PluginMethod
    fun ackPendingDetections(call: PluginCall) {
        val arr: JSONArray = call.getArray("ids") ?: JSONArray()
        queue.acknowledge((0 until arr.length()).map { arr.getString(it) }.toSet())
        call.resolve()
    }

    @PluginMethod
    fun biometricAvailable(call: PluginCall) {
        val result = BiometricManager.from(context).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)
        val reason = when (result) {
            BiometricManager.BIOMETRIC_SUCCESS -> null
            BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED -> "No fingerprint or face is set up on this device"
            BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE -> "This device has no supported biometric sensor"
            else -> "Biometrics are not available right now"
        }
        call.resolve(JSObject().put("available", result == BiometricManager.BIOMETRIC_SUCCESS).put("reason", reason ?: JSONObject.NULL))
    }

    @PluginMethod
    fun biometricPrompt(call: PluginCall) {
        // Plugin.getActivity() returns AppCompatActivity, which is a FragmentActivity, so no cast is needed.
        val act: FragmentActivity? = activity
        if (act == null) {
            call.resolve(JSObject().put("success", false))
            return
        }
        val title = call.getString("title") ?: "Unlock MoneyMate"
        val subtitle = call.getString("subtitle") ?: ""
        act.runOnUiThread {
            val prompt = BiometricPrompt(
                act,
                ContextCompat.getMainExecutor(context),
                object : BiometricPrompt.AuthenticationCallback() {
                    override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                        call.resolve(JSObject().put("success", true))
                    }

                    override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                        call.resolve(JSObject().put("success", false).put("cancelled", true))
                    }
                },
            )
            val info = BiometricPrompt.PromptInfo.Builder()
                .setTitle(title)
                .setSubtitle(subtitle)
                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                .setNegativeButtonText("Use PIN")
                .build()
            prompt.authenticate(info)
        }
    }

    @PluginMethod
    fun pinStatus(call: PluginCall) {
        call.resolve(JSObject().put("set", store.pinHash != null).put("lockedUntil", store.lockedUntil))
    }

    /** Sets a new PIN. If a PIN already exists, the current PIN must be supplied and correct. */
    @PluginMethod
    fun pinSet(call: PluginCall) {
        val pin = call.getString("pin") ?: ""
        if (!pin.matches(Regex("^\\d{4,6}$"))) {
            call.resolve(JSObject().put("ok", false).put("reason", "Use 4 to 6 digits"))
            return
        }
        val existing = store.pinHash
        if (existing != null) {
            val current = call.getString("currentPin") ?: ""
            if (!PinHasher.verify(current, existing)) {
                call.resolve(JSObject().put("ok", false).put("reason", "The current PIN is not correct"))
                return
            }
        }
        store.pinHash = PinHasher.hash(pin)
        store.failedAttempts = 0
        store.lockedUntil = 0L
        call.resolve(JSObject().put("ok", true))
    }

    /** Checks a PIN. After five wrong attempts, entry is blocked for 30 seconds. */
    @PluginMethod
    fun pinVerify(call: PluginCall) {
        val pin = call.getString("pin") ?: ""
        val now = System.currentTimeMillis()
        if (store.lockedUntil > now) {
            call.resolve(JSObject().put("ok", false).put("lockedUntil", store.lockedUntil).put("attemptsLeft", 0))
            return
        }
        val hash = store.pinHash
        val ok = hash != null && PinHasher.verify(pin, hash)
        if (ok) {
            store.failedAttempts = 0
            store.lockedUntil = 0L
            call.resolve(JSObject().put("ok", true).put("lockedUntil", 0L).put("attemptsLeft", SecureStore.MAX_ATTEMPTS))
            return
        }
        val failures = store.failedAttempts + 1
        if (failures >= SecureStore.MAX_ATTEMPTS) {
            store.failedAttempts = 0
            store.lockedUntil = now + SecureStore.LOCKOUT_MILLIS
            call.resolve(JSObject().put("ok", false).put("lockedUntil", store.lockedUntil).put("attemptsLeft", 0))
        } else {
            store.failedAttempts = failures
            call.resolve(JSObject().put("ok", false).put("lockedUntil", 0L).put("attemptsLeft", SecureStore.MAX_ATTEMPTS - failures))
        }
    }

    /** Removes the PIN, but only after the current PIN is verified. */
    @PluginMethod
    fun pinClear(call: PluginCall) {
        val pin = call.getString("pin") ?: ""
        val hash = store.pinHash
        if (hash == null || !PinHasher.verify(pin, hash)) {
            call.resolve(JSObject().put("ok", false).put("reason", "That PIN is not correct"))
            return
        }
        store.clearPin()
        call.resolve(JSObject().put("ok", true))
    }
}
