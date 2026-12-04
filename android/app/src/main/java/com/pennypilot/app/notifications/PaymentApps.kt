package com.pennypilot.app.notifications

/**
 * Payment apps the listener can be pointed at. Mirrors src/native/paymentApps.ts.
 * verified = false for every app until its notification wording has been checked on a real device.
 * A user may also add any app by package name; such an app is always unverified.
 */
data class PaymentApp(val packageName: String, val label: String, val verified: Boolean)

object PaymentApps {
    val ALL: List<PaymentApp> = listOf(
        PaymentApp("com.phonepe.app", "PhonePe", verified = false),
        PaymentApp("com.google.android.apps.nbu.paisa.user", "Google Pay", verified = false),
        PaymentApp("net.one97.paytm", "Paytm", verified = false),
        PaymentApp("in.org.npci.upiapp", "BHIM", verified = false),
        PaymentApp("in.amazon.mShop.android.shopping", "Amazon (Amazon Pay)", verified = false),
    )

    /** Android package names: dot-separated segments, each starting with a letter. Length capped at 150. */
    private val PACKAGE_NAME = Regex("""^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$""")

    fun isValidPackageName(name: String): Boolean = name.length <= 150 && PACKAGE_NAME.matches(name)

    fun find(packageName: String): PaymentApp? = ALL.firstOrNull { it.packageName == packageName }

    /** A built-in app, or a user-added package. Returns null for anything that is not a valid package name. */
    fun resolve(packageName: String): PaymentApp? {
        find(packageName)?.let { return it }
        return if (isValidPackageName(packageName)) PaymentApp(packageName, packageName, verified = false) else null
    }
}
