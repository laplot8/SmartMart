package com.smartmart

import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.ViewGroup
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "SmartMart"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  override fun onCreate(savedInstanceState: Bundle?) {
    // installSplashScreen() must be called before super.onCreate() — it
    // applies the Theme.SmartMart.Starting launch theme's splash view over
    // the window. super.onCreate(null): react-native-screens needs a null
    // savedInstanceState here, since it doesn't support activity recreation
    // from a restored Fragment state.
    val splashScreen = installSplashScreen()
    super.onCreate(null)

    // RN's enableEdgeToEdge() (invoked inside the super.onCreate() call
    // above, since this app's targetSdk 36 makes React Native force
    // edge-to-edge — see WindowUtil.kt's updateEdgeToEdgeFeatureFlag)
    // explicitly sets isStatusBarContrastEnforced = false, turning off the
    // OS's automatic legibility scrim behind the status bar. Re-enabling it
    // restores that guarantee regardless of app content, without
    // reintroducing an opaque bar or fighting edge-to-edge. (Status-bar
    // icon *color* itself is set declaratively via android:windowLightStatusBar
    // in styles.xml/themes.xml — a runtime WindowInsetsController call made
    // here doesn't reliably stick, since the window isn't attached yet at
    // this point in the activity lifecycle.)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      window.isStatusBarContrastEnforced = true
    }

    val contentRoot = findViewById<ViewGroup>(android.R.id.content)

    // Safety valve only — never expected to fire on a real launch. Device
    // trace on a release build: React's first frame landed in 470-780ms
    // across repeated cold starts, ~10x margin under this ceiling. Without
    // this, a JS-side failure that prevents anything from ever rendering
    // (a crash before first paint, a bundle that never loads) would hold
    // the native splash on screen forever, since the condition below would
    // otherwise have no other way to release.
    var timedOut = false
    Handler(Looper.getMainLooper()).postDelayed({
      if (!timedOut) {
        timedOut = true
        Log.w("MainActivity", "Splash safety timeout reached — releasing without React content.")
      }
    }, SPLASH_MAX_HOLD_MS)

    // Keep the native splash on screen (instead of it exiting into the
    // bare AppTheme window) until React has attached its first rendered
    // view — i.e. until our JS SplashScreen route has actually painted —
    // or until the safety timeout above trips, whichever comes first.
    // That makes the system launch animation hand off directly into the
    // already-drawn SmartMart splash with no black gap between them.
    splashScreen.setKeepOnScreenCondition {
      val reactRootView = contentRoot.getChildAt(0) as? ViewGroup
      val stillHolding = reactRootView == null || reactRootView.childCount == 0
      stillHolding && !timedOut
    }

    // Without this, the platform falls back to its own default exit
    // transition once the condition above releases — an extra,
    // OEM/version-dependent lingering that's the main reason the system
    // launch phase feels longer than it needs to. By the time we get here
    // the JS splash is already painted underneath (or, in the timeout
    // fallback case, whatever React has managed to show so far), so
    // there's nothing left to bridge: drop the overlay the instant it's
    // released instead of waiting on that default animation.
    splashScreen.setOnExitAnimationListener { splashScreenViewProvider ->
      splashScreenViewProvider.remove()
    }
  }

  private companion object {
    // Generous ceiling — a device-verified release-build trace showed
    // React's first frame landing under 800ms; this exists purely to
    // bound the worst case (a JS-side failure that never renders
    // anything), not to affect normal launches.
    const val SPLASH_MAX_HOLD_MS = 8000L
  }
}
