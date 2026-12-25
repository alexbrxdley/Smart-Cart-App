// Smart Cart → Android widgets. The web app calls WidgetBridge.update({ json }) when your data changes (js/native.js).
// Saves the snapshot where the widgets read it and redraws every Smart Cart widget on the Home Screen.
package com.smartcart.app

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "WidgetBridge")
class WidgetBridgePlugin : Plugin() {
    @PluginMethod
    fun update(call: PluginCall) {
        val json = call.getString("json") ?: return call.reject("No snapshot")
        val ctx = context
        ctx.getSharedPreferences(SmartCartWidget.PREFS, Context.MODE_PRIVATE).edit().putString("snapshot", json).apply()
        val mgr = AppWidgetManager.getInstance(ctx)
        for (cls in listOf(TodayWidget::class.java, ListWidget::class.java)) {
            val ids = mgr.getAppWidgetIds(ComponentName(ctx, cls))
            if (ids.isNotEmpty()) SmartCartWidget.redraw(ctx, mgr, ids, cls)
        }
        call.resolve()
    }
}
