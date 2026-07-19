package expo.modules.floatingprompter

data class OverlayConfig(
  val width: Int = 720,
  val height: Int = 420,
  val x: Int = 40,
  val y: Int = 120,
  val fontSize: Float = 28f,
  val scrollSpeed: Float = 40f,
  val zoom: Float = 1f,
  val orientation: String = "portrait",
  val mirrorText: Boolean = false,
  val autoFitScreen: Boolean = true,
  val textColor: Int = 0xFFFFFFFF.toInt(),
  val backgroundColor: Int = 0xCC000000.toInt()
)

data class OverlayState(
  val isPlaying: Boolean = false,
  val scrollOffset: Int = 0,
  val fontSize: Float = 28f,
  val scrollSpeed: Float = 40f,
  val zoom: Float = 1f,
  val orientation: String = "portrait",
  val width: Int = 720,
  val height: Int = 420
)

data class OverlayDimensions(
  val width: Int,
  val height: Int,
  val x: Int,
  val y: Int
)

data class OrientedScreenBounds(
  val maxWidth: Int,
  val maxHeight: Int,
  val defaultWidth: Int,
  val defaultHeight: Int,
  val x: Int,
  val y: Int
)
