// Smart Cart Home Screen widgets for Android: "Today" (calories and protein left) and "Shopping list".
// They draw from the snapshot WidgetBridgePlugin saves; tapping opens the app on that screen (smartcart:// links).
package com.smartcart.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews
import org.json.JSONObject
import kotlin.math.abs

object SmartCartWidget {
    const val PREFS = "smartcart_widgets"
    fun snap(ctx: Context): JSONObject? = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("snapshot", null)?.let { runCatching { JSONObject(it) }.getOrNull() }
    private fun link(ctx: Context, path: String): PendingIntent = PendingIntent.getActivity(ctx, path.hashCode(),
        Intent(Intent.ACTION_VIEW, Uri.parse("smartcart://$path")).setPackage(ctx.packageName), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    fun redraw(ctx: Context, mgr: AppWidgetManager, ids: IntArray, cls: Class<*>) {
        val s = snap(ctx)
        for (id in ids) {
            val v = if (cls == TodayWidget::class.java) {
                RemoteViews(ctx.packageName, R.layout.widget_today).apply {
                    val t = s?.optJSONObject("today")
                    val left = t?.optInt("kcalLeft") ?: 0; val goal = t?.optInt("kcalGoal") ?: 1; val eaten = t?.optInt("eaten") ?: 0
                    setTextViewText(R.id.big, if (t == null) "–" else "%,d".format(abs(left)))
                    setTextViewText(R.id.sub, if (left < 0) "cal over" else "cal left")
                    setProgressBar(R.id.ring, 100, (100 * eaten / maxOf(1, goal)).coerceIn(0, 100), false)
                    setTextViewText(R.id.foot, if (t == null) "Open Smart Cart" else "${t.optInt("protein")}/${t.optInt("proteinGoal")} g protein")
                    setOnClickPendingIntent(R.id.root, link(ctx, "today"))
                }
            } else {
                RemoteViews(ctx.packageName, R.layout.widget_list).apply {
                    val l = s?.optJSONObject("list"); val items = l?.optJSONArray("items")
                    setTextViewText(R.id.pill, "${l?.optInt("left") ?: 0} left")
                    val names = (0 until minOf(4, items?.length() ?: 0)).map { "○  " + items!!.getString(it) }
                    setTextViewText(R.id.items, if (names.isEmpty()) "Your list is empty" else names.joinToString("\n"))
                    val store = l?.optString("store").orEmpty()
                    setTextViewText(R.id.foot, if (store.isEmpty()) "" else "Cheapest at $store: $%.2f".format(l!!.optDouble("total")))
                    setOnClickPendingIntent(R.id.root, link(ctx, "shop?list"))
                }
            }
            mgr.updateAppWidget(id, v)
        }
    }
}
class TodayWidget : AppWidgetProvider() { override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = SmartCartWidget.redraw(c, m, ids, TodayWidget::class.java) }
class ListWidget : AppWidgetProvider() { override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = SmartCartWidget.redraw(c, m, ids, ListWidget::class.java) }
