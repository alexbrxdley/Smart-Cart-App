// Smart Cart Home Screen and Lock Screen widgets (WidgetKit, iOS 17+).
// They read the snapshot the app saves in the shared App Group (see WidgetBridgePlugin.swift) and refresh
// whenever the app changes something, plus every 30 minutes. Tapping opens the matching screen via smartcart:// links.
import WidgetKit
import SwiftUI

// MARK: - Data (mirrors snapshot() in js/widgets.js)
struct Snap: Decodable {
    struct Today: Decodable { let kcalLeft: Int; let kcalGoal: Int; let eaten: Int; let protein: Int; let proteinGoal: Int; let carbs: Int; let carbsGoal: Int?; let fat: Int; let fatGoal: Int?; let streak: Int; let next: Next? }
    struct Next: Decodable { let meal: String; let name: String; let min: Int }
    struct ListInfo: Decodable { let count: Int; let left: Int; let items: [String]; let store: String; let total: Double; let split: [String]? }
    struct Deal: Decodable { let name: String; let price: Double; let was: Double?; let store: String? }
    struct Low: Decodable { let id: String; let name: String; let when: String }
    struct Reminder: Decodable { let title: String; let at: Double; let kind: String }
    struct Budget: Decodable { let left: Int; let budget: Double }
    let at: Double; let today: Today; let list: ListInfo; let deals: [Deal]; let restock: [Low]; let next: Reminder?; let budget: Budget

    static func load() -> Snap? {
        guard let s = UserDefaults(suiteName: "group.com.smartcart.app")?.string(forKey: "snapshot"), let d = s.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(Snap.self, from: d)
    }
    static let sample = Snap(at: 0, today: .init(kcalLeft: 1240, kcalGoal: 1990, eaten: 750, protein: 62, proteinGoal: 147, carbs: 80, carbsGoal: 211, fat: 25, fatGoal: 62, streak: 4, next: .init(meal: "dinner", name: "Sheet-pan salmon", min: 25)),
        list: .init(count: 6, left: 5, items: ["Milk", "Eggs", "Bananas", "Oats", "Salmon"], store: "ALDI", total: 31.4, split: nil),
        deals: [.init(name: "Large eggs", price: 2.19, was: 3.89, store: "ALDI")], restock: [.init(id: "milk", name: "Milk", when: "tomorrow")],
        next: .init(title: "Grocery run at 10:00 AM", at: Date().timeIntervalSince1970 * 1000 + 3_600_000, kind: "shop"), budget: .init(left: 74, budget: 120))
}

struct Entry: TimelineEntry { let date: Date; let snap: Snap }
struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date: .now, snap: .sample) }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) { completion(Entry(date: .now, snap: Snap.load() ?? .sample)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        completion(Timeline(entries: [Entry(date: .now, snap: Snap.load() ?? .sample)], policy: .after(.now.addingTimeInterval(1800))))
    }
}

// MARK: - Look
let lime = Color(red: 0.61, green: 0.88, blue: 0.29), limeText = Color(red: 0.79, green: 0.95, blue: 0.48)
let bg = LinearGradient(colors: [Color(white: 0.17), .black], startPoint: .top, endPoint: .bottom)
func money(_ v: Double) -> String { String(format: "$%.2f", v) }

struct Header: View { let title: String; var pill: String? = nil
    var body: some View { HStack(spacing: 5) { Image("LimeS").resizable().scaledToFit().frame(height: 14); Text(title).font(.caption.bold()).foregroundStyle(.white.opacity(0.75)); Spacer()
        if let p = pill { Text(p).font(.system(size: 10, weight: .heavy)).padding(.horizontal, 7).padding(.vertical, 2).background(lime.opacity(0.16), in: Capsule()).foregroundStyle(limeText) } } }
}
struct Ring: View { let f: Double; let big: String; let small: String; var size: CGFloat = 84
    var body: some View { ZStack { Circle().stroke(.white.opacity(0.12), lineWidth: 7); Circle().trim(from: 0, to: min(1, max(0, f))).stroke(lime, style: .init(lineWidth: 7, lineCap: .round)).rotationEffect(.degrees(-90))
        VStack(spacing: 0) { Text(big).font(.system(size: size * 0.26, weight: .heavy)).minimumScaleFactor(0.6); Text(small).font(.system(size: 10)).foregroundStyle(.white.opacity(0.6)) } }.frame(width: size, height: size) }
}

// MARK: - Widgets
struct TodayView: View { let s: Snap; @Environment(\.widgetFamily) var family
    var body: some View {
        let t = s.today, over = t.kcalLeft < 0, f = Double(t.eaten) / Double(max(1, t.kcalGoal))
        switch family {
        case .accessoryCircular: Gauge(value: min(1, f)) { Text("cal") } currentValueLabel: { Text("\(abs(t.kcalLeft))") }.gaugeStyle(.accessoryCircularCapacity)
        case .accessoryRectangular: VStack(alignment: .leading) { Text("\(abs(t.kcalLeft)) cal \(over ? "over" : "left")").font(.headline); Text("\(t.protein)/\(t.proteinGoal) g protein").font(.caption) }
        case .systemMedium:
            VStack(alignment: .leading) { Header(title: "Today's plan", pill: t.streak > 1 ? "🔥 \(t.streak) days" : nil)
                HStack(spacing: 14) { Ring(f: f, big: "\(abs(t.kcalLeft))", small: over ? "cal over" : "cal left", size: 92)
                    VStack(alignment: .leading, spacing: 5) { macro("Protein", t.protein, t.proteinGoal, lime); macro("Carbs", t.carbs, t.carbsGoal ?? 0, .orange); macro("Fat", t.fat, t.fatGoal ?? 0, .brown)
                        if let n = t.next { Text("\(n.meal.capitalized): \(n.name)").font(.caption2).foregroundStyle(limeText).lineLimit(1) } } } }
        default:
            VStack(alignment: .leading) { Header(title: "Today"); Spacer(); HStack { Spacer(); Ring(f: f, big: "\(abs(t.kcalLeft))", small: over ? "over" : "cal left"); Spacer() }; Spacer()
                Text("\(t.protein)/\(t.proteinGoal) g protein").font(.caption2.bold()).foregroundStyle(.white.opacity(0.65)) }
        }
    }
    func macro(_ l: String, _ v: Int, _ g: Int, _ c: Color) -> some View {
        VStack(spacing: 2) { HStack { Text(l).foregroundStyle(.white.opacity(0.7)); Spacer(); Text(g > 0 ? "\(v)/\(g) g" : "\(v) g").bold() }.font(.caption2)
            GeometryReader { r in ZStack(alignment: .leading) { Capsule().fill(.white.opacity(0.12)); Capsule().fill(c).frame(width: g > 0 ? r.size.width * min(1, CGFloat(v) / CGFloat(g)) : 0) } }.frame(height: 5) }
    }
}
struct ListView: View { let s: Snap; @Environment(\.widgetFamily) var family
    var body: some View {
        let l = s.list
        if family == .systemSmall {
            VStack(alignment: .leading) { Header(title: "List"); Spacer(); Text("\(l.left)").font(.system(size: 40, weight: .heavy)); Text(l.left == 1 ? "item to get" : "items to get").font(.caption).foregroundStyle(.white.opacity(0.6))
                Spacer(); Text(l.store.isEmpty ? "Tap to add" : "\(l.store) · \(money(l.total))").font(.caption2.bold()).foregroundStyle(.white.opacity(0.65)) }
        } else {
            VStack(alignment: .leading, spacing: 6) { Header(title: "Shopping list", pill: "\(l.left) left")
                if l.items.isEmpty { Text("Your list is empty").font(.caption).foregroundStyle(.white.opacity(0.55)) }
                LazyVGrid(columns: [GridItem(.flexible(), alignment: .leading), GridItem(.flexible(), alignment: .leading)], spacing: 5) {
                    ForEach(Array(l.items.prefix(family == .systemLarge ? 12 : 4).enumerated()), id: \.offset) { _, n in HStack(spacing: 6) { Circle().stroke(lime, lineWidth: 1.5).frame(width: 12, height: 12); Text(n).font(.footnote.weight(.semibold)).lineLimit(1) } } }
                Spacer(minLength: 0)
                Text(l.split != nil ? "Cheapest: split \(l.split!.joined(separator: " + "))" : l.store.isEmpty ? "" : "Cheapest at \(l.store): \(money(l.total))").font(.caption2.bold()).foregroundStyle(.white.opacity(0.65)) }
        }
    }
}
struct DealsView: View { let s: Snap
    var body: some View {
        VStack(alignment: .leading, spacing: 6) { Header(title: "Deals & running low")
            HStack(alignment: .top, spacing: 12) {
                VStack(alignment: .leading, spacing: 6) { if s.deals.isEmpty { Text("No deals on your list this week").font(.caption).foregroundStyle(.white.opacity(0.55)) }
                    ForEach(Array(s.deals.prefix(3).enumerated()), id: \.offset) { _, d in VStack(alignment: .leading, spacing: 0) { HStack(spacing: 4) { Text(money(d.price)).font(.subheadline.bold()).foregroundStyle(limeText); if let w = d.was { Text(money(w)).font(.caption2).strikethrough().foregroundStyle(.white.opacity(0.45)) } }
                        Text(d.name).font(.caption.weight(.semibold)).lineLimit(1) } } }.frame(maxWidth: .infinity, alignment: .leading)
                VStack(alignment: .leading, spacing: 6) { if s.restock.isEmpty { Text("Nothing running low").font(.caption).foregroundStyle(.white.opacity(0.55)) }
                    ForEach(Array(s.restock.prefix(3).enumerated()), id: \.offset) { _, x in VStack(alignment: .leading, spacing: 0) { Text(x.name).font(.caption.weight(.semibold)).lineLimit(1); Text("runs out \(x.when)").font(.caption2).foregroundStyle(.white.opacity(0.55)) } } }.frame(maxWidth: .infinity, alignment: .leading) }
            Spacer(minLength: 0) }
    }
}
struct NextView: View { let s: Snap
    var body: some View {
        VStack(alignment: .leading) { Header(title: "Next up"); Spacer()
            if let n = s.next { Text(n.title).font(.subheadline.bold()).lineLimit(3); Text(Date(timeIntervalSince1970: n.at / 1000), style: .relative).font(.caption).foregroundStyle(.white.opacity(0.6)) }
            else { Text("Nothing scheduled").font(.subheadline.bold()); Text("Turn on reminders").font(.caption).foregroundStyle(.white.opacity(0.6)) } }
    }
}
struct BudgetView: View { let s: Snap
    var body: some View {
        VStack(alignment: .leading) { Header(title: "Budget"); Spacer(); Text("$\(abs(s.budget.left))").font(.system(size: 36, weight: .heavy)).foregroundStyle(s.budget.left < 0 ? .orange : .white)
            Text(s.budget.left < 0 ? "over this week" : "left this week").font(.caption).foregroundStyle(.white.opacity(0.6)); Spacer(); Text("of $\(Int(s.budget.budget))").font(.caption2.bold()).foregroundStyle(.white.opacity(0.65)) }
    }
}

func styled<V: View>(_ v: V, link: String) -> some View { v.foregroundStyle(.white).containerBackground(for: .widget) { bg }.widgetURL(URL(string: "smartcart://" + link)) }

struct TodayWidget: Widget { var body: some WidgetConfiguration { StaticConfiguration(kind: "SmartCartToday", provider: Provider()) { e in styled(TodayView(s: e.snap), link: "today") }
    .configurationDisplayName("Today").description("Calories and protein left, and what's next to eat.").supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular]) } }
struct ListWidget: Widget { var body: some WidgetConfiguration { StaticConfiguration(kind: "SmartCartList", provider: Provider()) { e in styled(ListView(s: e.snap), link: "shop?list") }
    .configurationDisplayName("Shopping list").description("What's left to get and the cheapest store for it.").supportedFamilies([.systemSmall, .systemMedium, .systemLarge]) } }
struct DealsWidget: Widget { var body: some WidgetConfiguration { StaticConfiguration(kind: "SmartCartDeals", provider: Provider()) { e in styled(DealsView(s: e.snap), link: "shop?coupons") }
    .configurationDisplayName("Deals & running low").description("Sales on your list and what you're about to run out of.").supportedFamilies([.systemMedium]) } }
struct NextWidget: Widget { var body: some WidgetConfiguration { StaticConfiguration(kind: "SmartCartNext", provider: Provider()) { e in styled(NextView(s: e.snap), link: "today") }
    .configurationDisplayName("Next up").description("Your next grocery run or cooking time.").supportedFamilies([.systemSmall]) } }
struct BudgetWidget: Widget { var body: some WidgetConfiguration { StaticConfiguration(kind: "SmartCartBudget", provider: Provider()) { e in styled(BudgetView(s: e.snap), link: "shop?spending") }
    .configurationDisplayName("Grocery budget").description("What's left of this week's grocery budget.").supportedFamilies([.systemSmall]) } }

@main
struct SmartCartWidgets: WidgetBundle { var body: some Widget { TodayWidget(); ListWidget(); DealsWidget(); NextWidget(); BudgetWidget() } }
