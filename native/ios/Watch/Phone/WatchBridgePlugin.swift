// The phone's side of Smart Cart for Apple Watch. The app's JavaScript (js/watch.js) calls update({ json }) with what the watch
// shows, and take() for what came from the watch: ticks and finished workouts. Nothing is lost while the app is closed: it's
// kept here until JavaScript has taken it.
import UIKit
import Capacitor
import WatchConnectivity

final class WatchLink: NSObject, WCSessionDelegate {
    static let shared = WatchLink()
    private let key = "watch.inbox", lock = NSLock()
    private var waiting: String?
    var onNew: (() -> Void)?

    func start() { guard WCSession.isSupported() else { return }; WCSession.default.delegate = self; WCSession.default.activate() }
    func update(_ json: String) {
        guard WCSession.isSupported() else { return }
        guard WCSession.default.activationState == .activated else { waiting = json; return }
        guard WCSession.default.isWatchAppInstalled else { return }
        try? WCSession.default.updateApplicationContext(["json": json])
    }
    func take() -> [String] { lock.lock(); defer { lock.unlock() }; let all = UserDefaults.standard.stringArray(forKey: key) ?? []; UserDefaults.standard.removeObject(forKey: key); return all }

    func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) { DispatchQueue.main.async { if let j = self.waiting { self.waiting = nil; self.update(j) } } }
    func sessionDidBecomeInactive(_ session: WCSession) {}
    func sessionDidDeactivate(_ session: WCSession) { session.activate() }
    func session(_ session: WCSession, didReceiveUserInfo info: [String: Any]) {
        guard let d = try? JSONSerialization.data(withJSONObject: info), let s = String(data: d, encoding: .utf8) else { return }
        lock.lock(); UserDefaults.standard.set(Array(((UserDefaults.standard.stringArray(forKey: key) ?? []) + [s]).suffix(400)), forKey: key); lock.unlock()
        DispatchQueue.main.async { self.onNew?() }
    }
}

@objc(WatchBridgePlugin)
public class WatchBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WatchBridgePlugin"
    public let jsName = "WatchBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise), CAPPluginMethod(name: "take", returnType: CAPPluginReturnPromise), CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise)
    ]
    override public func load() { WatchLink.shared.onNew = { [weak self] in self?.notifyListeners("new", data: [:]) }; WatchLink.shared.start() }
    @objc func update(_ call: CAPPluginCall) { WatchLink.shared.update(call.getString("json") ?? "{}"); call.resolve() }
    @objc func take(_ call: CAPPluginCall) { call.resolve(["items": WatchLink.shared.take()]) }
    @objc func status(_ call: CAPPluginCall) {
        let s = WCSession.isSupported() ? WCSession.default : nil
        call.resolve(["paired": s?.isPaired ?? false, "installed": s?.isWatchAppInstalled ?? false])
    }
}

// (a plugin that lives in the app itself is registered here)
class SmartCartViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() { bridge?.registerPluginInstance(WatchBridgePlugin()) }
}
