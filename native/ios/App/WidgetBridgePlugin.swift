// Smart Cart → widgets. The web app calls WidgetBridge.update({ json }) whenever your data changes (js/native.js).
// This saves the snapshot in the App Group the widgets share, then asks iOS to redraw them.
// Add this file to the App target in Xcode (see native/README.md).
import Foundation
import Capacitor
import WidgetKit

@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)]
    static let group = "group.com.smartcart.app"

    @objc func update(_ call: CAPPluginCall) {
        guard let json = call.getString("json"), let defaults = UserDefaults(suiteName: WidgetBridgePlugin.group) else {
            call.reject("No snapshot or App Group"); return
        }
        defaults.set(json, forKey: "snapshot")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}
