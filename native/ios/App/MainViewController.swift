// Registers Smart Cart's own WidgetBridge plugin with Capacitor (custom plugins in the app need this on iOS).
import UIKit
import Capacitor

class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetBridgePlugin())
    }
}
