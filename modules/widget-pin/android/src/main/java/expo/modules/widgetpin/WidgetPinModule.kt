package expo.modules.widgetpin

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Widget'ı uygulamanın içinden ana ekrana eklemek için (Android 8+, destekleyen başlatıcılarda)
class WidgetPinModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext)

  private fun provider(name: String) = ComponentName(context.packageName, "${context.packageName}.${name}Provider")

  override fun definition() = ModuleDefinition {
    Name("WidgetPin")

    Function("isSupported") {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
        AppWidgetManager.getInstance(context).isRequestPinAppWidgetSupported
    }

    Function("installedCount") { name: String ->
      AppWidgetManager.getInstance(context).getAppWidgetIds(provider(name)).size
    }

    Function("requestPin") { name: String ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@Function false
      val manager = AppWidgetManager.getInstance(context)
      if (!manager.isRequestPinAppWidgetSupported) return@Function false
      manager.requestPinAppWidget(provider(name), null, null)
    }
  }
}
