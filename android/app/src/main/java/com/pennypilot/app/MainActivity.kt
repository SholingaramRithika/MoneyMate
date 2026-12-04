package com.pennypilot.app

import android.os.Bundle
import com.getcapacitor.BridgeActivity
import com.pennypilot.app.plugin.PennyPilotNativePlugin

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        // Register the native plugin before the bridge starts, so the web layer can call it immediately.
        registerPlugin(PennyPilotNativePlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
