package expo.modules.floatingprompter

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ScrollView
import android.widget.TextView
import kotlin.math.max
import kotlin.math.min

@SuppressLint("ClickableViewAccessibility")
class PrompterOverlayView(
  context: Context,
  private var layoutParams: WindowManager.LayoutParams,
  private val windowManager: WindowManager,
  private val onStateChange: (OverlayState) -> Unit,
  private val onClose: () -> Unit
) : FrameLayout(context) {

  private val handler = Handler(Looper.getMainLooper())
  private val scrollView = ScrollView(context)
  private val textView = TextView(context)
  private var config = OverlayConfig()
  private var isPlaying = false
  private var scrollPosition = 0f
  private var scrollRunnable: Runnable? = null
  private var userAdjustingScroll = false
  private var playPauseButton: TextView? = null
  private var dragHandle: View? = null
  private var isPinching = false
  private var isTwoFingerDragging = false
  private var twoFingerLastMidX = 0f
  private var twoFingerLastMidY = 0f
  private var dragStartX = 0
  private var dragStartY = 0
  private var paramStartX = 0
  private var paramStartY = 0
  private val scaleGestureDetector = ScaleGestureDetector(
    context,
    object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
      override fun onScaleBegin(detector: ScaleGestureDetector): Boolean {
        config = config.copy(autoFitScreen = false)
        isPinching = true
        return true
      }

      override fun onScale(detector: ScaleGestureDetector): Boolean {
        val bounds = OverlayManager.getOrientedScreenBounds(context, config.orientation)
        val scaleFactor = detector.scaleFactor
        val newWidth = (layoutParams.width * scaleFactor).toInt()
          .coerceIn(dp(160), bounds.maxWidth)
        val newHeight = (layoutParams.height * scaleFactor).toInt()
          .coerceIn(dp(120), bounds.maxHeight)
        updateOverlaySize(newWidth, newHeight)
        return true
      }

      override fun onScaleEnd(detector: ScaleGestureDetector) {
        isPinching = false
      }
    }
  ).apply {
    isQuickScaleEnabled = false
  }

  init {
    setBackgroundColor(Color.parseColor("#CC000000"))
    clipToPadding = false

    scrollView.isVerticalScrollBarEnabled = false
    scrollView.overScrollMode = OVER_SCROLL_NEVER
    scrollView.setOnTouchListener { _, event ->
      when (event.actionMasked) {
        MotionEvent.ACTION_DOWN -> userAdjustingScroll = true
        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> userAdjustingScroll = false
      }
      false
    }

    textView.setTextColor(Color.WHITE)
    textView.textSize = 28f
    textView.typeface = Typeface.DEFAULT_BOLD
    textView.setLineSpacing(8f, 1.2f)
    textView.setPadding(24, 24, 24, 24)

    scrollView.addView(
      textView,
      LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT)
    )

    addView(
      scrollView,
      LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT).apply {
        topMargin = dp(28)
      }
    )

    dragHandle = View(context).apply {
      setBackgroundColor(Color.parseColor("#55FFFFFF"))
    }
    addView(
      dragHandle,
      LayoutParams(LayoutParams.MATCH_PARENT, dp(28)).apply {
        gravity = Gravity.TOP
        marginEnd = dp(72)
      }
    )
    dragHandle?.setOnTouchListener { _, event ->
      when (event.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          dragStartX = event.rawX.toInt()
          dragStartY = event.rawY.toInt()
          paramStartX = layoutParams.x
          paramStartY = layoutParams.y
          true
        }
        MotionEvent.ACTION_MOVE -> {
          layoutParams.x = paramStartX + (event.rawX.toInt() - dragStartX)
          layoutParams.y = paramStartY + (event.rawY.toInt() - dragStartY)
          windowManager.updateViewLayout(this@PrompterOverlayView, layoutParams)
          emitState()
          true
        }
        else -> false
      }
    }

    playPauseButton = TextView(context).apply {
      text = "▶"
      setTextColor(Color.WHITE)
      textSize = 14f
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#AA00E5FF"))
      setOnClickListener { togglePlayPause() }
    }
    addView(
      playPauseButton,
      LayoutParams(dp(36), dp(28)).apply {
        gravity = Gravity.TOP or Gravity.END
        marginEnd = dp(32)
      }
    )

    val closeButton = TextView(context).apply {
      text = "✕"
      setTextColor(Color.WHITE)
      textSize = 16f
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#AAFF4444"))
      setOnClickListener { onClose() }
    }
    addView(
      closeButton,
      LayoutParams(dp(28), dp(28)).apply {
        gravity = Gravity.TOP or Gravity.END
      }
    )
  }

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (event.pointerCount >= 2 || isPinching || isTwoFingerDragging) {
      handleTwoFingerGesture(event)
      scaleGestureDetector.onTouchEvent(event)
      return true
    }
    return super.dispatchTouchEvent(event)
  }

  private fun handleTwoFingerGesture(event: MotionEvent) {
    when (event.actionMasked) {
      MotionEvent.ACTION_POINTER_DOWN -> {
        if (event.pointerCount == 2) {
          getTwoFingerMidpointRaw(event)?.let { (midX, midY) ->
            twoFingerLastMidX = midX
            twoFingerLastMidY = midY
            isTwoFingerDragging = true
            config = config.copy(autoFitScreen = false)
          }
        }
      }
      MotionEvent.ACTION_MOVE -> {
        if (event.pointerCount >= 2 && isTwoFingerDragging) {
          getTwoFingerMidpointRaw(event)?.let { (midX, midY) ->
            moveOverlayBy(
              (midX - twoFingerLastMidX).toInt(),
              (midY - twoFingerLastMidY).toInt()
            )
            twoFingerLastMidX = midX
            twoFingerLastMidY = midY
          }
        }
      }
      MotionEvent.ACTION_POINTER_UP -> {
        if (event.pointerCount < 2) {
          isTwoFingerDragging = false
        } else {
          getTwoFingerMidpointRaw(event)?.let { (midX, midY) ->
            twoFingerLastMidX = midX
            twoFingerLastMidY = midY
          }
        }
      }
      MotionEvent.ACTION_UP -> {
        isTwoFingerDragging = false
        isPinching = false
      }
    }
  }

  private fun getTwoFingerMidpointRaw(event: MotionEvent): Pair<Float, Float>? {
    if (event.pointerCount < 2) {
      return null
    }
    val midX = (event.getRawX(0) + event.getRawX(1)) / 2f
    val midY = (event.getRawY(0) + event.getRawY(1)) / 2f
    return midX to midY
  }

  private fun moveOverlayBy(dx: Int, dy: Int) {
    if (dx == 0 && dy == 0) {
      return
    }
    layoutParams.x += dx
    layoutParams.y += dy
    config = config.copy(
      x = layoutParams.x,
      y = layoutParams.y,
      autoFitScreen = false
    )
    if (isAttachedToWindow) {
      windowManager.updateViewLayout(this@PrompterOverlayView, layoutParams)
    }
    emitState()
  }

  fun setScript(text: String) {
    textView.text = text
    scrollPosition = 0f
    scrollView.scrollTo(0, 0)
    textView.post { if (isPlaying) startScrollLoop() }
    emitState()
  }

  fun applyConfig(newConfig: OverlayConfig) {
    config = newConfig.copy(
      fontSize = newConfig.fontSize,
      scrollSpeed = newConfig.scrollSpeed,
      zoom = newConfig.zoom,
      orientation = newConfig.orientation,
      mirrorText = newConfig.mirrorText,
      autoFitScreen = newConfig.autoFitScreen
    )
    textView.textSize = config.fontSize * config.zoom
    textView.setTextColor(config.textColor)
    textView.scaleX = if (config.mirrorText) -1f else 1f
    setBackgroundColor(config.backgroundColor)

    if (config.autoFitScreen) {
      val dimensions = OverlayManager.computeAutoFitDimensions(context, config.orientation)
      updateOverlaySize(dimensions.width, dimensions.height)
      layoutParams.x = dimensions.x
      layoutParams.y = dimensions.y
      config = config.copy(
        width = dimensions.width,
        height = dimensions.height,
        x = dimensions.x,
        y = dimensions.y
      )
      if (isAttachedToWindow) {
        windowManager.updateViewLayout(this, layoutParams)
      }
    }

    emitState()
  }

  private fun updateOverlaySize(width: Int, height: Int) {
    layoutParams.width = width
    layoutParams.height = height
    config = config.copy(width = width, height = height)
    if (isAttachedToWindow) {
      windowManager.updateViewLayout(this@PrompterOverlayView, layoutParams)
    }
    emitState()
  }

  fun togglePlayPause() {
    if (isPlaying) {
      pause()
    } else {
      play()
    }
  }

  fun setAutoFitScreen(enabled: Boolean) {
    config = config.copy(autoFitScreen = enabled)
    if (enabled) {
      val dimensions = OverlayManager.computeAutoFitDimensions(context, config.orientation)
      layoutParams.x = dimensions.x
      layoutParams.y = dimensions.y
      updateOverlaySize(dimensions.width, dimensions.height)
      config = config.copy(
        autoFitScreen = true,
        x = dimensions.x,
        y = dimensions.y
      )
      if (isAttachedToWindow) {
        windowManager.updateViewLayout(this, layoutParams)
      }
    }
    emitState()
  }

  fun play() {
    if (isPlaying) return
    syncScrollPositionFromView()
    isPlaying = true
    updatePlayPauseButton()
    textView.post { startScrollLoop() }
    emitState()
  }

  fun pause() {
    isPlaying = false
    stopScrollLoop()
    syncScrollPositionFromView()
    updatePlayPauseButton()
    emitState()
  }

  fun restart() {
    scrollPosition = 0f
    scrollView.scrollTo(0, 0)
    isPlaying = true
    updatePlayPauseButton()
    textView.post { startScrollLoop() }
    emitState()
  }

  fun setFontSize(size: Float) {
    config = config.copy(fontSize = size)
    textView.textSize = size * config.zoom
    emitState()
  }

  fun setScrollSpeed(speed: Float) {
    config = config.copy(scrollSpeed = speed)
    emitState()
  }

  fun setZoom(zoom: Float) {
    config = config.copy(zoom = zoom)
    textView.textSize = config.fontSize * zoom
    emitState()
  }

  fun setOrientation(orientation: String) {
    config = config.copy(orientation = orientation)
    if (config.autoFitScreen) {
      val dimensions = OverlayManager.computeAutoFitDimensions(context, orientation)
      updateOverlaySize(dimensions.width, dimensions.height)
      layoutParams.x = dimensions.x
      layoutParams.y = dimensions.y
      config = config.copy(
        x = dimensions.x,
        y = dimensions.y,
        autoFitScreen = true
      )
      if (isAttachedToWindow) {
        windowManager.updateViewLayout(this, layoutParams)
      }
    }
    emitState()
  }

  fun isPlayingNow(): Boolean = isPlaying

  fun getState(): OverlayState {
    return OverlayState(
      isPlaying = isPlaying,
      scrollOffset = scrollView.scrollY,
      fontSize = config.fontSize,
      scrollSpeed = config.scrollSpeed,
      zoom = config.zoom,
      orientation = config.orientation,
      width = layoutParams.width,
      height = layoutParams.height
    )
  }

  fun destroy() {
    stopScrollLoop()
  }

  private fun getMaxScroll(): Int {
    val contentHeight = textView.height
    val viewportHeight = scrollView.height
    return max(0, contentHeight - viewportHeight)
  }

  private fun updatePlayPauseButton() {
    playPauseButton?.text = if (isPlaying) "⏸" else "▶"
  }

  private fun syncScrollPositionFromView() {
    scrollPosition = scrollView.scrollY.toFloat().coerceAtLeast(0f)
  }

  private fun startScrollLoop() {
    stopScrollLoop()
    scrollRunnable = object : Runnable {
      override fun run() {
        if (!isPlaying) return

        val maxScroll = getMaxScroll()
        if (maxScroll <= 0) {
          handler.postDelayed(this, 32)
          return
        }

        val currentScroll = scrollView.scrollY.toFloat().coerceAtLeast(0f)
        scrollPosition = if (userAdjustingScroll) {
          currentScroll
        } else {
          min(maxScroll.toFloat(), currentScroll + config.scrollSpeed / 60f)
        }
        scrollView.scrollTo(0, scrollPosition.toInt())

        if (!userAdjustingScroll && scrollPosition >= maxScroll) {
          isPlaying = false
          updatePlayPauseButton()
          emitState()
          return
        }

        handler.postDelayed(this, 16)
      }
    }
    handler.post(scrollRunnable!!)
  }

  private fun stopScrollLoop() {
    scrollRunnable?.let { handler.removeCallbacks(it) }
    scrollRunnable = null
  }

  private fun emitState() {
    onStateChange(getState())
  }

  private fun dp(value: Int): Int {
    return (value * resources.displayMetrics.density).toInt()
  }
}

object OverlayManager {
  private var overlayView: PrompterOverlayView? = null
  private var layoutParams: WindowManager.LayoutParams? = null
  private var windowManager: WindowManager? = null
  private var stateListener: ((OverlayState) -> Unit)? = null

  fun setStateListener(listener: ((OverlayState) -> Unit)?) {
    stateListener = listener
  }

  fun canDrawOverlays(context: Context): Boolean {
    return Settings.canDrawOverlays(context)
  }

  fun requestOverlayPermission(context: Context) {
    val intent = Intent(
      Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
      android.net.Uri.parse("package:${context.packageName}")
    ).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    context.startActivity(intent)
  }

  private fun dp(context: Context, value: Int): Int {
    return (value * context.resources.displayMetrics.density).toInt()
  }

  fun getOrientedScreenBounds(context: Context, orientation: String): OrientedScreenBounds {
    val metrics = context.resources.displayMetrics
    val margin = dp(context, 12)
    val longSide = max(metrics.widthPixels, metrics.heightPixels)
    val shortSide = min(metrics.widthPixels, metrics.heightPixels)
    val usableLong = longSide - margin * 2
    val usableShort = shortSide - margin * 2

    return if (orientation == "landscape") {
      OrientedScreenBounds(
        maxWidth = usableLong,
        maxHeight = usableShort,
        defaultWidth = usableLong,
        defaultHeight = max(dp(context, 200), (usableShort * 0.5f).toInt()),
        x = margin,
        y = margin
      )
    } else {
      OrientedScreenBounds(
        maxWidth = usableShort,
        maxHeight = usableLong,
        defaultWidth = usableShort,
        defaultHeight = max(dp(context, 200), (usableLong * 0.55f).toInt()),
        x = margin,
        y = margin
      )
    }
  }

  fun computeAutoFitDimensions(context: Context, orientation: String): OverlayDimensions {
    val bounds = getOrientedScreenBounds(context, orientation)
    return OverlayDimensions(
      width = bounds.defaultWidth,
      height = bounds.defaultHeight,
      x = bounds.x,
      y = bounds.y
    )
  }

  fun resolveDimensions(context: Context, config: OverlayConfig): OverlayDimensions {
    if (config.autoFitScreen) {
      return computeAutoFitDimensions(context, config.orientation)
    }

    return OverlayDimensions(
      width = config.width,
      height = config.height,
      x = config.x,
      y = config.y
    )
  }

  fun show(context: Context, text: String, config: OverlayConfig) {
    if (!canDrawOverlays(context)) {
      throw IllegalStateException(
        "Overlay permission not granted. Enable 'Display over other apps' for Telepromptor in Android settings."
      )
    }

    hide(context)

    try {
      FloatingPrompterService.start(context)
    } catch (error: Exception) {
      // Overlay can still work while the app is in the foreground even if FGS fails.
      android.util.Log.w("FloatingPrompter", "Foreground service unavailable: ${error.message}")
    }

    val overlayContext = context.applicationContext
    val wm = overlayContext.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    windowManager = wm

    val resolved = resolveDimensions(overlayContext, config)

    val params = WindowManager.LayoutParams(
      resolved.width,
      resolved.height,
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
        WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
        WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
        WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      x = resolved.x
      y = resolved.y
    }
    layoutParams = params

    val sizedConfig = config.copy(
      width = resolved.width,
      height = resolved.height,
      x = resolved.x,
      y = resolved.y
    )

    val view = PrompterOverlayView(
      overlayContext,
      params,
      wm,
      onStateChange = { state -> stateListener?.invoke(state) },
      onClose = { hide(context) }
    )
    view.setScript(text)
    overlayView = view

    try {
      wm.addView(view, params)
      view.applyConfig(sizedConfig)
      view.play()
      stateListener?.invoke(view.getState())
    } catch (error: Exception) {
      overlayView = null
      layoutParams = null
      windowManager = null
      FloatingPrompterService.stop(context)
      throw IllegalStateException(
        "Failed to attach overlay window: ${error.message ?: error.javaClass.simpleName}",
        error
      )
    }
  }

  fun hide(context: Context) {
    overlayView?.destroy()
    overlayView?.let { view ->
      try {
        windowManager?.removeView(view)
      } catch (_: Exception) {
      }
    }
    overlayView = null
    layoutParams = null
    windowManager = null
    FloatingPrompterService.stop(context)
  }

  fun isShowing(): Boolean = overlayView != null

  fun play() {
    overlayView?.play()
  }

  fun pause() {
    overlayView?.pause()
  }

  fun restart() {
    overlayView?.restart()
  }

  fun setScript(text: String) {
    overlayView?.setScript(text)
  }

  fun setFontSize(size: Float) {
    overlayView?.setFontSize(size)
  }

  fun setScrollSpeed(speed: Float) {
    overlayView?.setScrollSpeed(speed)
  }

  fun setZoom(zoom: Float) {
    overlayView?.setZoom(zoom)
  }

  fun setOrientation(orientation: String) {
    overlayView?.setOrientation(orientation)
  }

  fun togglePlayPause() {
    overlayView?.togglePlayPause()
  }

  fun setAutoFitScreen(enabled: Boolean) {
    overlayView?.setAutoFitScreen(enabled)
  }

  fun getState(): OverlayState? = overlayView?.getState()
}
