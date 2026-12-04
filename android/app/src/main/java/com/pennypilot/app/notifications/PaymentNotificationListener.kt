package com.pennypilot.app.notifications

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import com.pennypilot.app.security.SecureStore
import java.time.Instant

/**
 * Listens for notifications only after the user grants notification access in Android settings.
 *
 * Privacy steps, in order:
 *  1. Drop the notification if its app is not on the user's monitored list. Its content is not read.
 *  2. Read title and text only for monitored apps, and only long enough to parse them.
 *  3. Store the parsed fields in the local queue. The title and text are not stored or logged.
 *
 * This service never reads other apps' databases, never reads OTPs or passwords by design, and never sends data
 * anywhere. A parse failure is caught and ignored, so a malformed notification cannot crash the listener.
 */
class PaymentNotificationListener : NotificationListenerService() {

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        try {
            val packageName = sbn.packageName ?: return
            val monitored = SecureStore(applicationContext).monitoredPackages
            if (packageName !in monitored) return
            val app = PaymentApps.resolve(packageName) ?: return

            val extras = sbn.notification?.extras ?: return
            val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
            val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty()

            when (val result = UpiNotificationParser.parse(title, text, sbn.postTime)) {
                is ParseResult.Candidate -> {
                    val p = result.parsed
                    val detectedAtMillis = sbn.postTime
                    val record = DetectionRecord(
                        id = DetectionRecord.newId(),
                        packageName = app.packageName,
                        sourceLabel = app.label,
                        verified = app.verified,
                        type = when (p.type) {
                            CandidateType.EXPENSE -> "expense"
                            CandidateType.INCOME -> "income"
                            CandidateType.REFUND -> "refund"
                        },
                        amount = p.amount,
                        merchant = p.merchant,
                        date = p.date,
                        time = p.time,
                        reference = p.reference,
                        accountHint = p.accountHint,
                        confidence = UpiNotificationParser.capConfidence(p.confidence, app.verified, p.merchant.isNotEmpty()),
                        detectedAt = Instant.ofEpochMilli(detectedAtMillis).toString(),
                        detectedAtMillis = detectedAtMillis,
                    )
                    DetectionQueue(applicationContext).append(record)
                }
                is ParseResult.Rejected -> Unit // Not a completed payment: nothing is stored.
            }
        } catch (e: Exception) {
            // Intentionally silent: a malformed notification must never crash the listener, and its content is never logged.
        }
    }
}
