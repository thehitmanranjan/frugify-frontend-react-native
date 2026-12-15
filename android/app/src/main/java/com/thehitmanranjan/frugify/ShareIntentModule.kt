package com.thehitmanranjan.frugify

import android.app.Activity
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File
import java.util.UUID

class ShareIntentModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "ShareIntent"

    companion object {
        private var instance: ShareIntentModule? = null
        private var pendingIntent: Intent? = null
        private var consumedInitial = false

        fun handleNewIntent(activity: Activity, intent: Intent) {
            val module = instance
            if (module != null) {
                module.emitShared(intent)
                consumedInitial = true
            } else {
                pendingIntent = intent
                consumedInitial = false
            }
            activity.setIntent(intent)
        }
    }

    init {
        instance = this
    }

    override fun initialize() {
        super.initialize()
        instance = this
    }

    override fun invalidate() {
        if (instance === this) instance = null
        super.invalidate()
    }

    private fun buildPayload(intent: Intent?): WritableMap? {
        if (intent == null) return null
        val action = intent.action ?: return null
        if (action != Intent.ACTION_SEND && action != Intent.ACTION_SEND_MULTIPLE) return null

        val type = intent.type ?: ""
        val payload = Arguments.createMap()

        if (type.startsWith("text/")) {
            val text = intent.getStringExtra(Intent.EXTRA_TEXT)
            if (text.isNullOrBlank()) return null
            payload.putString("type", "text")
            payload.putString("text", text)
            return payload
        }

        if (type.startsWith("image/")) {
            @Suppress("DEPRECATION")
            val uri: Uri? = if (action == Intent.ACTION_SEND) {
                intent.getParcelableExtra(Intent.EXTRA_STREAM)
            } else {
                intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM)?.firstOrNull()
            }
            if (uri == null) return null

            val cached = copyToCache(uri)
            payload.putString("type", "image")
            payload.putString("imageUri", cached?.absolutePath ?: uri.toString())
            return payload
        }

        return null
    }

    @ReactMethod
    fun getSharedContent(promise: Promise) {
        if (consumedInitial) {
            promise.resolve(null)
            return
        }
        val intent = currentActivity?.intent ?: pendingIntent
        pendingIntent = null
        val payload = buildPayload(intent)
        if (payload == null) {
            promise.resolve(null)
        } else {
            consumedInitial = true
            promise.resolve(payload)
        }
    }

    @ReactMethod
    fun getClipboardText(promise: Promise) {
        try {
            val clipboard =
                reactContext.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            val clip = clipboard.primaryClip
            if (clip != null && clip.itemCount > 0) {
                promise.resolve(clip.getItemAt(0).coerceToText(reactContext)?.toString())
            } else {
                promise.resolve(null)
            }
        } catch (error: Exception) {
            promise.reject("clipboard_error", error)
        }
    }

    @ReactMethod
    fun getClipboardContent(promise: Promise) {
        try {
            val clipboard =
                reactContext.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            val clip = clipboard.primaryClip
            if (clip == null || clip.itemCount == 0) {
                promise.resolve(null)
                return
            }

            val item = clip.getItemAt(0)
            val uri = item.uri
            val mimeType = clip.description?.getMimeType(0) ?: ""

            if (uri != null && mimeType.startsWith("image/")) {
                val cached = copyToCache(uri)
                val payload = Arguments.createMap()
                payload.putString("type", "image")
                payload.putString("imageUri", cached?.absolutePath ?: uri.toString())
                promise.resolve(payload)
                return
            }

            val text = item.coerceToText(reactContext)?.toString()
            if (text.isNullOrBlank()) {
                promise.resolve(null)
                return
            }

            val payload = Arguments.createMap()
            payload.putString("type", "text")
            payload.putString("text", text)
            promise.resolve(payload)
        } catch (error: Exception) {
            promise.reject("clipboard_error", error)
        }
    }

    /**
     * ML Kit's Latin OCR can read the Indian rupee glyph (₹) as the digit "7".
     * Correct the unambiguous case where that "7" is a separate token immediately
     * before an amount on a financial/payment line. Do not rewrite arbitrary
     * numbers such as 7,500 or IDs elsewhere in the screenshot.
     */
    private fun normalizeRupeeSymbolOcr(text: String): String {
        val financialContext = Regex(
            "(?i)\\b(amount|debited|credited|paid|payment|purchase|spent|received|transferred|txn|transaction|total|balance|upi|sent)\\b"
        )
        val rupeeAsSeven = Regex(
            "(?<![\\d\\w])7(?=\\s+(?:\\d{1,3}(?:,\\d{2,3})+|\\d{2,})(?:\\.\\d{1,2})?(?!\\d))"
        )

        return text.lines().joinToString("\\n") { line ->
            if (financialContext.containsMatchIn(line)) {
                rupeeAsSeven.replace(line, "₹")
            } else {
                line
            }
        }
    }

    @ReactMethod
    fun recognizeText(path: String, promise: Promise) {
        try {
            val imageUri = when {
                path.startsWith("content://") -> Uri.parse(path)
                path.startsWith("file://") -> {
                    val filePath = Uri.parse(path).path ?: path
                    Uri.fromFile(File(filePath))
                }
                else -> Uri.fromFile(File(path))
            }
            val image = InputImage.fromFilePath(reactContext, imageUri)
            TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
                .process(image)
                .addOnSuccessListener { result ->
                    promise.resolve(normalizeRupeeSymbolOcr(result.text))
                }
                .addOnFailureListener { error -> promise.reject("ocr_error", error) }
        } catch (error: Exception) {
            promise.reject("ocr_error", error)
        }
    }

    private fun emitShared(intent: Intent) {
        val payload = buildPayload(intent) ?: return
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("ShareIntent", payload)
    }

    private fun copyToCache(uri: Uri): File? {
        return try {
            val input = reactContext.contentResolver.openInputStream(uri) ?: return null
            val file = File(reactContext.cacheDir, "shared_${UUID.randomUUID()}.img")
            file.outputStream().use { output -> input.copyTo(output) }
            input.close()
            file
        } catch (error: Exception) {
            null
        }
    }

    // Required so React Native does not warn about event emitter listeners.
    @ReactMethod
    fun addListener(eventName: String) {}

    @ReactMethod
    fun removeListeners(count: Int) {}
}
