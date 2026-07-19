package expo.modules.floatingprompter

import android.content.Context
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.util.concurrent.CountDownLatch
import java.util.concurrent.atomic.AtomicReference

class OverlayOptions : Record {
  @Field var width: Int = 720
  @Field var height: Int = 420
  @Field var x: Int = 40
  @Field var y: Int = 120
  @Field var fontSize: Double = 28.0
  @Field var scrollSpeed: Double = 40.0
  @Field var zoom: Double = 1.0
  @Field var orientation: String = "portrait"
  @Field var mirrorText: Boolean = false
  @Field var autoFitScreen: Boolean = true
}

class FloatingPrompterModule : Module() {
  private val mainHandler = Handler(Looper.getMainLooper())

  private fun requireContext(): Context {
    return appContext.currentActivity ?: appContext.reactContext
      ?: throw CodedException("ERR_NO_CONTEXT", "App context unavailable", null)
  }

  private fun <T> runOnMainThread(block: () -> T): T {
    if (Looper.myLooper() == Looper.getMainLooper()) {
      return block()
    }

    val result = AtomicReference<T>()
    val error = AtomicReference<Exception>()
    val latch = CountDownLatch(1)

    mainHandler.post {
      try {
        result.set(block())
      } catch (exception: Exception) {
        error.set(exception)
      } finally {
        latch.countDown()
      }
    }

    latch.await()
    error.get()?.let { throw it }
    return result.get()
  }

  override fun definition() = ModuleDefinition {
    Name("FloatingPrompter")

    Events("onStateChange", "onOverlayClosed")

    AsyncFunction("canDrawOverlays") {
      OverlayManager.canDrawOverlays(requireContext())
    }

    AsyncFunction("requestOverlayPermission") {
      runOnMainThread {
        OverlayManager.requestOverlayPermission(requireContext())
      }
    }

    AsyncFunction("show") { text: String, options: OverlayOptions ->
      runOnMainThread {
        try {
          OverlayManager.setStateListener { state ->
            sendEvent(
              "onStateChange",
              mapOf(
                "isPlaying" to state.isPlaying,
                "scrollOffset" to state.scrollOffset,
                "fontSize" to state.fontSize,
                "scrollSpeed" to state.scrollSpeed,
                "zoom" to state.zoom,
                "orientation" to state.orientation,
                "width" to state.width,
                "height" to state.height
              )
            )
          }
          OverlayManager.show(
            requireContext(),
            text,
            OverlayConfig(
              width = options.width,
              height = options.height,
              x = options.x,
              y = options.y,
              fontSize = options.fontSize.toFloat(),
              scrollSpeed = options.scrollSpeed.toFloat(),
              zoom = options.zoom.toFloat(),
              orientation = options.orientation,
              mirrorText = options.mirrorText,
              autoFitScreen = options.autoFitScreen
            )
          )
        } catch (error: Exception) {
          throw CodedException(
            "ERR_OVERLAY_SHOW",
            error.message ?: "Failed to show floating teleprompter",
            error
          )
        }
      }
      true
    }

    AsyncFunction("hide") {
      runOnMainThread {
        OverlayManager.hide(requireContext())
        sendEvent("onOverlayClosed", emptyMap<String, Any>())
      }
      true
    }

    AsyncFunction("isShowing") {
      OverlayManager.isShowing()
    }

    Function("play") {
      runOnMainThread {
        OverlayManager.play()
      }
    }

    Function("pause") {
      runOnMainThread {
        OverlayManager.pause()
      }
    }

    Function("restart") {
      runOnMainThread {
        OverlayManager.restart()
      }
    }

    Function("setScript") { text: String ->
      runOnMainThread {
        OverlayManager.setScript(text)
      }
    }

    Function("setFontSize") { size: Double ->
      runOnMainThread {
        OverlayManager.setFontSize(size.toFloat())
      }
    }

    Function("setScrollSpeed") { speed: Double ->
      runOnMainThread {
        OverlayManager.setScrollSpeed(speed.toFloat())
      }
    }

    Function("setZoom") { zoom: Double ->
      runOnMainThread {
        OverlayManager.setZoom(zoom.toFloat())
      }
    }

    Function("setOrientation") { orientation: String ->
      runOnMainThread {
        OverlayManager.setOrientation(orientation)
      }
    }

    Function("setAutoFitScreen") { enabled: Boolean ->
      runOnMainThread {
        OverlayManager.setAutoFitScreen(enabled)
      }
    }

    Function("togglePlayPause") {
      runOnMainThread {
        OverlayManager.togglePlayPause()
      }
    }

    AsyncFunction("getState") {
      val state = OverlayManager.getState()
      if (state == null) {
        null
      } else {
        mapOf(
          "isPlaying" to state.isPlaying,
          "scrollOffset" to state.scrollOffset,
          "fontSize" to state.fontSize,
          "scrollSpeed" to state.scrollSpeed,
          "zoom" to state.zoom,
          "orientation" to state.orientation,
          "width" to state.width,
          "height" to state.height
        )
      }
    }
  }
}
