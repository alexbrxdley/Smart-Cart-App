// Smart Cart for Apple Watch: what's left today, your daily list, your shopping list and workouts with heart rate.
// The numbers and lists come from the iPhone (Phone/WatchBridgePlugin.swift); ticks and finished workouts go back to it.
// Workouts use Apple's own workout session, so they keep counting with the wrist down and are saved in Apple Health.
import SwiftUI
import WatchConnectivity
import HealthKit

let lime = Color(red: 0.49, green: 0.84, blue: 0.50)

// ---------------------------------------------------------------- what the phone sends
struct Row: Codable, Identifiable, Hashable { var id: String; var name: String; var done: Bool }
struct Snapshot: Codable {
    var day: String
    var left: Int
    var goal: Int
    var eaten: Int
    var protein: Int
    var proteinGoal: Int
    var habits: [Row]
    var list: [Row]
    static let empty = Snapshot(day: "", left: 0, goal: 0, eaten: 0, protein: 0, proteinGoal: 0, habits: [], list: [])
}

func dayText(_ date: Date = Date()) -> String {
    let f = DateFormatter(); f.calendar = Calendar(identifier: .gregorian); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"
    return f.string(from: date)
}

// ---------------------------------------------------------------- the link to the phone
final class PhoneLink: NSObject, ObservableObject, WCSessionDelegate {
    static let shared = PhoneLink()
    @Published var snap: Snapshot = .empty

    override init() {
        super.init()
        if let d = UserDefaults.standard.data(forKey: "snapshot"), let s = try? JSONDecoder().decode(Snapshot.self, from: d) { snap = s }
        freshDay()
        if WCSession.isSupported() { WCSession.default.delegate = self; WCSession.default.activate() }
    }

    // a new day starts with nothing eaten and nothing ticked, even before the phone has been opened
    func freshDay() {
        guard !snap.day.isEmpty, snap.day != dayText() else { return }
        snap.day = dayText(); snap.eaten = 0; snap.left = snap.goal; snap.protein = 0
        for i in snap.habits.indices { snap.habits[i].done = false }
    }

    private func take(_ context: [String: Any]) {
        guard let text = context["json"] as? String, let d = text.data(using: .utf8), let s = try? JSONDecoder().decode(Snapshot.self, from: d) else { return }
        DispatchQueue.main.async { self.snap = s; UserDefaults.standard.set(d, forKey: "snapshot"); self.freshDay() }
    }

    // queued by the system, so nothing is lost when the phone is out of reach
    func send(_ message: [String: Any]) {
        guard WCSession.isSupported() else { return }
        WCSession.default.transferUserInfo(message)
    }

    func toggleHabit(_ row: Row) {
        guard let i = snap.habits.firstIndex(where: { $0.id == row.id }) else { return }
        snap.habits[i].done.toggle(); keep()
        send(["type": "habit", "id": row.id, "done": snap.habits[i].done, "day": dayText()])
    }
    func toggleItem(_ row: Row) {
        guard let i = snap.list.firstIndex(where: { $0.id == row.id }) else { return }
        snap.list[i].done.toggle(); keep()
        send(["type": "item", "id": row.id, "done": snap.list[i].done])
    }
    private func keep() { if let d = try? JSONEncoder().encode(snap) { UserDefaults.standard.set(d, forKey: "snapshot") } }

    func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) { take(session.receivedApplicationContext) }
    func session(_ session: WCSession, didReceiveApplicationContext context: [String: Any]) { take(context) }
}

// ---------------------------------------------------------------- workouts
struct Kind: Identifiable, Hashable { let id: String; let name: String; let symbol: String; let type: HKWorkoutActivityType; let outdoor: Bool; let distance: Bool }
let kinds: [Kind] = [
    Kind(id: "walk", name: "Walk", symbol: "figure.walk", type: .walking, outdoor: true, distance: true),
    Kind(id: "run", name: "Run", symbol: "figure.run", type: .running, outdoor: true, distance: true),
    Kind(id: "strength", name: "Strength", symbol: "dumbbell.fill", type: .traditionalStrengthTraining, outdoor: false, distance: false),
    Kind(id: "hiit", name: "HIIT", symbol: "flame.fill", type: .highIntensityIntervalTraining, outdoor: false, distance: false),
    Kind(id: "core", name: "Core & push-ups", symbol: "figure.core.training", type: .coreTraining, outdoor: false, distance: false),
    Kind(id: "yoga", name: "Yoga", symbol: "figure.yoga", type: .yoga, outdoor: false, distance: false),
    Kind(id: "other", name: "Other", symbol: "heart.fill", type: .other, outdoor: false, distance: false)
]

final class Workout: NSObject, ObservableObject, HKWorkoutSessionDelegate, HKLiveWorkoutBuilderDelegate {
    enum Stage { case idle, running, paused, saving, done }
    @Published var stage: Stage = .idle
    @Published var heart: Double = 0
    @Published var kcal: Double = 0
    @Published var metres: Double = 0
    @Published var problem: String?
    @Published private(set) var kind: Kind = kinds[0]
    private let store = HKHealthStore()
    private var session: HKWorkoutSession?
    private(set) var builder: HKLiveWorkoutBuilder?
    private var began = Date()
    private var seconds: TimeInterval = 0
    private var meanHeart: Double = 0

    var elapsed: TimeInterval { stage == .done ? seconds : (builder?.elapsedTime ?? 0) }

    func start(_ k: Kind) {
        guard HKHealthStore.isHealthDataAvailable() else { problem = "Health isn't available on this watch."; return }
        kind = k; problem = nil
        let energy = HKQuantityType(.activeEnergyBurned), walked = HKQuantityType(.distanceWalkingRunning), pulse = HKQuantityType(.heartRate)
        store.requestAuthorization(toShare: [HKObjectType.workoutType(), energy, walked], read: [pulse, energy, walked]) { _, _ in
            DispatchQueue.main.async { self.begin(k) }
        }
    }

    private func begin(_ k: Kind) {
        if store.authorizationStatus(for: HKObjectType.workoutType()) == .sharingDenied {
            problem = "Turn on Smart Cart in the watch's Settings > Health > Apps to track workouts."; return
        }
        let c = HKWorkoutConfiguration(); c.activityType = k.type; c.locationType = k.outdoor ? .outdoor : .indoor
        do {
            let s = try HKWorkoutSession(healthStore: store, configuration: c), b = s.associatedWorkoutBuilder()
            b.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: c)
            s.delegate = self; b.delegate = self
            heart = 0; kcal = 0; metres = 0; meanHeart = 0; seconds = 0; began = Date()
            session = s; builder = b
            s.startActivity(with: began)
            b.beginCollection(withStart: began) { ok, error in
                DispatchQueue.main.async { if ok { self.stage = .running } else { self.problem = error?.localizedDescription ?? "The workout didn't start."; s.end(); self.stage = .idle } }
            }
        } catch { problem = error.localizedDescription }
    }

    func pauseOrResume() { if stage == .running { session?.pause() } else if stage == .paused { session?.resume() } }

    func finish() {
        guard let s = session, let b = builder, stage == .running || stage == .paused else { return }
        seconds = b.elapsedTime; stage = .saving; s.end()
        b.endCollection(withEnd: Date()) { _, _ in
            b.finishWorkout { _, _ in
                DispatchQueue.main.async {
                    self.stage = .done
                    // (a tap by mistake isn't a workout)
                    guard self.seconds >= 30 else { return }
                    PhoneLink.shared.send(["type": "workout", "id": UUID().uuidString, "kind": self.kind.id, "name": self.kind.name, "at": self.began.timeIntervalSince1970 * 1000, "day": dayText(self.began),
                                      "sec": Int(self.seconds), "kcal": Int(self.kcal), "hr": Int(self.meanHeart), "m": Int(self.metres)])
                }
            }
        }
    }
    func close() { stage = .idle; session = nil; builder = nil }

    func workoutSession(_ s: HKWorkoutSession, didChangeTo to: HKWorkoutSessionState, from: HKWorkoutSessionState, date: Date) {
        DispatchQueue.main.async { if to == .paused { self.stage = .paused } else if to == .running, self.stage == .paused { self.stage = .running } }
    }
    func workoutSession(_ s: HKWorkoutSession, didFailWithError error: Error) { DispatchQueue.main.async { self.problem = error.localizedDescription; self.close() } }
    func workoutBuilderDidCollectEvent(_ b: HKLiveWorkoutBuilder) {}
    func workoutBuilder(_ b: HKLiveWorkoutBuilder, didCollectDataOf types: Set<HKSampleType>) {
        let bpm = HKUnit.count().unitDivided(by: .minute())
        let pulse = b.statistics(for: HKQuantityType(.heartRate)), now = pulse?.mostRecentQuantity()?.doubleValue(for: bpm), mean = pulse?.averageQuantity()?.doubleValue(for: bpm)
        let burnt = b.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?.doubleValue(for: .kilocalorie())
        let went = b.statistics(for: HKQuantityType(.distanceWalkingRunning))?.sumQuantity()?.doubleValue(for: .meter())
        DispatchQueue.main.async {
            if let v = now { self.heart = v }
            if let v = mean { self.meanHeart = v }
            if let v = burnt { self.kcal = v }
            if let v = went { self.metres = v }
        }
    }
}

// ---------------------------------------------------------------- the screens
@main
struct SmartCartWatchApp: App {
    @StateObject private var link = PhoneLink.shared
    @StateObject private var workout = Workout()
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup {
            Group {
                if workout.stage == .idle {
                    TabView { TodayView(); DailyView(); ExerciseView(); ListView() }.tabViewStyle(.verticalPage)
                } else { WorkoutView() }
            }
            .environmentObject(link).environmentObject(workout).tint(lime)
            .onChange(of: phase) { _, now in if now == .active { link.freshDay() } }
        }
    }
}

struct TodayView: View {
    @EnvironmentObject var link: PhoneLink
    var body: some View {
        let s = link.snap
        if s.goal == 0 {
            VStack(spacing: 8) { Image(systemName: "iphone").font(.title2).foregroundStyle(lime); Text("Open Smart Cart on your iPhone once to fill this in.").font(.footnote).multilineTextAlignment(.center) }.padding()
        } else {
            VStack(spacing: 6) {
                ZStack {
                    Circle().stroke(.white.opacity(0.14), lineWidth: 11)
                    Circle().trim(from: 0, to: min(1, CGFloat(s.eaten) / CGFloat(max(1, s.goal)))).stroke(s.left < 0 ? Color.red : lime, style: StrokeStyle(lineWidth: 11, lineCap: .round)).rotationEffect(.degrees(-90))
                    VStack(spacing: 0) {
                        Text(abs(s.left).formatted()).font(.system(size: 30, weight: .bold, design: .rounded)).minimumScaleFactor(0.6).lineLimit(1)
                        Text(s.left < 0 ? "cal over" : "cal left").font(.caption2).foregroundStyle(.secondary)
                    }.padding(16)
                }
                Text("\(s.protein) / \(s.proteinGoal) g protein").font(.footnote.weight(.semibold))
            }.padding(.horizontal, 8)
        }
    }
}

struct TickRow: View {
    let row: Row
    let act: () -> Void
    var body: some View {
        Button(action: act) {
            HStack { Text(row.name).lineLimit(2).strikethrough(row.done).foregroundStyle(row.done ? .secondary : .primary); Spacer(); Image(systemName: row.done ? "checkmark.circle.fill" : "circle").foregroundStyle(row.done ? lime : .gray) }
        }.accessibilityAddTraits(row.done ? .isSelected : [])
    }
}

struct DailyView: View {
    @EnvironmentObject var link: PhoneLink
    var body: some View {
        List {
            Section("Daily list") {
                if link.snap.habits.isEmpty { Text("Add habits on your iPhone: Today > Daily list.").font(.footnote).foregroundStyle(.secondary) }
                ForEach(link.snap.habits) { row in TickRow(row: row) { link.toggleHabit(row) } }
            }
        }
    }
}

struct ListView: View {
    @EnvironmentObject var link: PhoneLink
    var body: some View {
        List {
            Section("Shopping list") {
                if link.snap.list.isEmpty { Text("Your list is empty.").font(.footnote).foregroundStyle(.secondary) }
                ForEach(link.snap.list) { row in TickRow(row: row) { link.toggleItem(row) } }
            }
        }
    }
}

struct ExerciseView: View {
    @EnvironmentObject var workout: Workout
    var body: some View {
        List {
            Section("Exercise") {
                if let p = workout.problem { Text(p).font(.footnote).foregroundStyle(.orange) }
                ForEach(kinds) { k in Button { workout.start(k) } label: { Label(k.name, systemImage: k.symbol) } }
            }
        }
    }
}

struct WorkoutView: View {
    @EnvironmentObject var workout: Workout
    private func far(_ m: Double) -> String { Locale.current.measurementSystem == .metric ? String(format: "%.2f km", m / 1000) : String(format: "%.2f mi", m / 1609.344) }
    private func clock(_ t: TimeInterval) -> String { let s = Int(t); return s >= 3600 ? String(format: "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60) : String(format: "%d:%02d", s / 60, s % 60) }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 4) {
                Text(workout.stage == .done ? "\(workout.kind.name) saved" : workout.stage == .paused ? "Paused" : workout.kind.name).font(.footnote.weight(.semibold)).foregroundStyle(lime)
                TimelineView(.periodic(from: .now, by: 1)) { _ in Text(clock(workout.elapsed)).font(.system(size: 36, weight: .bold, design: .rounded)).monospacedDigit() }
                HStack(spacing: 4) { Image(systemName: "heart.fill").foregroundStyle(.red); Text(workout.heart > 0 ? "\(Int(workout.heart)) bpm" : "-- bpm") }.font(.title3.weight(.semibold))
                Text("\(Int(workout.kcal)) cal").font(.title3.weight(.semibold))
                if workout.kind.distance { Text(far(workout.metres)).font(.title3.weight(.semibold)) }
                if workout.stage == .done { Button("Done") { workout.close() }.padding(.top, 6) }
                else {
                    HStack {
                        Button { workout.pauseOrResume() } label: { Image(systemName: workout.stage == .paused ? "play.fill" : "pause.fill") }.accessibilityLabel(workout.stage == .paused ? "Resume" : "Pause")
                        Button { workout.finish() } label: { Image(systemName: "xmark") }.tint(.red).accessibilityLabel("End workout")
                    }.disabled(workout.stage == .saving).padding(.top, 6)
                }
            }.frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 6)
        }
    }
}
