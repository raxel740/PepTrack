import WidgetKit
import SwiftUI

// MARK: - Data Models

struct PepTrackWidgetData: Codable {
    let next_dose: NextDose?
    let upcoming_doses: [UpcomingDose]?
    let current_streak: Int?
    let doses_completed_today: Int?
    let doses_remaining_today: Int?
    let adherence_pct: Double?
    let weekly_adherence: [DayAdherence]?
    let last_updated: String?
}

struct NextDose: Codable {
    let peptide_name: String?
    let dose_mcg: Double?
    let dose_unit: String?
    let scheduled_datetime: String?
    let is_logged: Bool?
}

struct UpcomingDose: Codable {
    let peptide_name: String?
    let dose_mcg: Double?
    let reminder_time: String?
    let is_logged: Bool?
}

struct DayAdherence: Codable {
    let day: String
    let pct: Int
}

// MARK: - Timeline Provider

struct PepTrackTimelineProvider: TimelineProvider {
    let appGroupID = "group.com.peptrack.app.widget"

    func placeholder(in context: Context) -> PepTrackEntry {
        PepTrackEntry.placeholder
    }

    func getSnapshot(in context: Context, completion: @escaping (PepTrackEntry) -> Void) {
        completion(loadEntry())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PepTrackEntry>) -> Void) {
        let entry = loadEntry()
        let nextUpdate = Calendar.current.date(byAdding: .minute, value: 15, to: Date())!
        let timeline = Timeline(entries: [entry], policy: .after(nextUpdate))
        completion(timeline)
    }

    private func loadEntry() -> PepTrackEntry {
        guard let userDefaults = UserDefaults(suiteName: appGroupID),
              let jsonString = userDefaults.string(forKey: "widgetData"),
              let data = jsonString.data(using: .utf8) else {
            return .placeholder
        }
        do {
            let widgetData = try JSONDecoder().decode(PepTrackWidgetData.self, from: data)
            return PepTrackEntry(date: Date(), data: widgetData)
        } catch {
            return .placeholder
        }
    }
}

// MARK: - Timeline Entry

struct PepTrackEntry: TimelineEntry {
    let date: Date
    let data: PepTrackWidgetData

    static var placeholder: PepTrackEntry {
        PepTrackEntry(date: Date(), data: PepTrackWidgetData(
            next_dose: NextDose(peptide_name: "BPC-157", dose_mcg: 250, dose_unit: "mcg", scheduled_datetime: nil, is_logged: false),
            upcoming_doses: [],
            current_streak: 12,
            doses_completed_today: 2,
            doses_remaining_today: 1,
            adherence_pct: 85.0,
            weekly_adherence: [
                DayAdherence(day: "Mon", pct: 100),
                DayAdherence(day: "Tue", pct: 100),
                DayAdherence(day: "Wed", pct: 75),
                DayAdherence(day: "Thu", pct: 100),
                DayAdherence(day: "Fri", pct: 50),
                DayAdherence(day: "Sat", pct: 0),
                DayAdherence(day: "Sun", pct: 0)
            ],
            last_updated: nil
        ))
    }
}

// MARK: - Color Constants

extension Color {
    static let ptBackground = Color(red: 0.06, green: 0.07, blue: 0.09)
    static let ptCard = Color(red: 0.10, green: 0.11, blue: 0.14)
    static let ptAccent = Color(red: 0.0, green: 0.9, blue: 0.46)
    static let ptTextPrimary = Color.white
    static let ptTextSecondary = Color(white: 0.6)
    static let ptTextMuted = Color(white: 0.35)
    static let ptWarning = Color(red: 1.0, green: 0.72, blue: 0.0)
    static let ptError = Color(red: 1.0, green: 0.27, blue: 0.4)
}

// MARK: - Helper Functions

func countdownText(from dateString: String?) -> String {
    guard let dateString = dateString else { return "—" }
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    // Try parsing with standard format, then simpler formats
    if let target = formatter.date(from: dateString) {
        return formatCountdown(target)
    }
    // Try simpler format: "2026-02-28T09:00:00"
    let simple = DateFormatter()
    simple.dateFormat = "yyyy-MM-dd'T'HH:mm:ss"
    if let target = simple.date(from: dateString) {
        return formatCountdown(target)
    }
    return "—"
}

func formatCountdown(_ target: Date) -> String {
    let diff = target.timeIntervalSinceNow
    if diff <= 0 { return "Now" }
    let hours = Int(diff) / 3600
    let minutes = (Int(diff) % 3600) / 60
    if hours > 0 { return "\(hours)h \(minutes)m" }
    return "\(minutes)m"
}

// MARK: - Small Home Widget: Next Dose Countdown

struct SmallNextDoseView: View {
    let entry: PepTrackEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Image(systemName: "syringe.fill")
                    .font(.system(size: 12))
                    .foregroundColor(.ptAccent)
                Text("PepTrack")
                    .font(.system(size: 10, weight: .semibold))
                    .foregroundColor(.ptTextSecondary)
            }

            Spacer()

            if let dose = entry.data.next_dose, dose.is_logged != true {
                Text(dose.peptide_name ?? "Next Dose")
                    .font(.system(size: 16, weight: .bold))
                    .foregroundColor(.ptTextPrimary)
                    .lineLimit(1)

                Text("\(Int(dose.dose_mcg ?? 0)) \(dose.dose_unit ?? "mcg")")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundColor(.ptAccent)

                Text(countdownText(from: dose.scheduled_datetime))
                    .font(.system(size: 22, weight: .bold, design: .rounded))
                    .foregroundColor(.ptTextPrimary)
            } else {
                Text("All done!")
                    .font(.system(size: 16, weight: .bold))
                    .foregroundColor(.ptAccent)
                Image(systemName: "checkmark.circle.fill")
                    .font(.system(size: 24))
                    .foregroundColor(.ptAccent)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(12)
        .background(.ptBackground)
    }
}

// MARK: - Medium Home Widget: Today's Schedule

struct MediumScheduleView: View {
    let entry: PepTrackEntry

    var body: some View {
        HStack(spacing: 12) {
            // Left: Next dose
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Image(systemName: "syringe.fill")
                        .font(.system(size: 10))
                        .foregroundColor(.ptAccent)
                    Text("Next Dose")
                        .font(.system(size: 9, weight: .semibold))
                        .foregroundColor(.ptTextSecondary)
                }

                if let dose = entry.data.next_dose, dose.is_logged != true {
                    Text(dose.peptide_name ?? "—")
                        .font(.system(size: 15, weight: .bold))
                        .foregroundColor(.ptTextPrimary)
                        .lineLimit(1)

                    Text(countdownText(from: dose.scheduled_datetime))
                        .font(.system(size: 20, weight: .bold, design: .rounded))
                        .foregroundColor(.ptAccent)
                } else {
                    Text("All Done")
                        .font(.system(size: 15, weight: .bold))
                        .foregroundColor(.ptAccent)
                    Image(systemName: "checkmark.circle.fill")
                        .font(.system(size: 20))
                        .foregroundColor(.ptAccent)
                }

                Spacer()

                HStack(spacing: 4) {
                    Image(systemName: "flame.fill")
                        .font(.system(size: 10))
                        .foregroundColor(.ptWarning)
                    Text("\(entry.data.current_streak ?? 0)-day streak")
                        .font(.system(size: 10, weight: .medium))
                        .foregroundColor(.ptTextSecondary)
                }
            }

            Divider().background(.ptTextMuted)

            // Right: Today's schedule list
            VStack(alignment: .leading, spacing: 3) {
                Text("Today")
                    .font(.system(size: 9, weight: .semibold))
                    .foregroundColor(.ptTextSecondary)

                if let doses = entry.data.upcoming_doses, !doses.isEmpty {
                    ForEach(doses.prefix(4).indices, id: \.self) { i in
                        let d = doses[i]
                        HStack(spacing: 4) {
                            Image(systemName: d.is_logged == true ? "checkmark.circle.fill" : "circle")
                                .font(.system(size: 10))
                                .foregroundColor(d.is_logged == true ? .ptAccent : .ptTextMuted)
                            Text(d.peptide_name ?? "—")
                                .font(.system(size: 10, weight: .medium))
                                .foregroundColor(d.is_logged == true ? .ptTextSecondary : .ptTextPrimary)
                                .lineLimit(1)
                            Spacer()
                            Text(d.reminder_time ?? "")
                                .font(.system(size: 9))
                                .foregroundColor(.ptTextMuted)
                        }
                    }
                } else {
                    Text("No doses scheduled")
                        .font(.system(size: 10))
                        .foregroundColor(.ptTextMuted)
                }

                Spacer()

                let completed = entry.data.doses_completed_today ?? 0
                let remaining = entry.data.doses_remaining_today ?? 0
                Text("\(completed)/\(completed + remaining) completed")
                    .font(.system(size: 9, weight: .medium))
                    .foregroundColor(.ptAccent)
            }
        }
        .padding(12)
        .background(.ptBackground)
    }
}

// MARK: - Large Home Widget: Weekly Adherence + Schedule + Stats

struct LargeOverviewView: View {
    let entry: PepTrackEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            // Header
            HStack {
                Image(systemName: "syringe.fill")
                    .foregroundColor(.ptAccent)
                Text("PepTrack")
                    .font(.system(size: 13, weight: .bold))
                    .foregroundColor(.ptTextPrimary)
                Spacer()
                Text("\(Int(entry.data.adherence_pct ?? 0))%")
                    .font(.system(size: 14, weight: .bold, design: .rounded))
                    .foregroundColor(.ptAccent)
                Text("adherence")
                    .font(.system(size: 10))
                    .foregroundColor(.ptTextSecondary)
            }

            // Weekly adherence chart
            if let weekly = entry.data.weekly_adherence {
                HStack(alignment: .bottom, spacing: 6) {
                    ForEach(weekly, id: \.day) { day in
                        VStack(spacing: 2) {
                            RoundedRectangle(cornerRadius: 2)
                                .fill(day.pct >= 75 ? Color.ptAccent : (day.pct > 0 ? Color.ptWarning : Color.ptTextMuted.opacity(0.3)))
                                .frame(width: 20, height: max(4, CGFloat(day.pct) / 100.0 * 40))
                            Text(day.day)
                                .font(.system(size: 8, weight: .medium))
                                .foregroundColor(.ptTextMuted)
                        }
                    }
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 4)
            }

            Divider().background(.ptTextMuted)

            // Next dose
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Next Dose")
                        .font(.system(size: 9, weight: .semibold))
                        .foregroundColor(.ptTextSecondary)
                    if let dose = entry.data.next_dose, dose.is_logged != true {
                        Text(dose.peptide_name ?? "—")
                            .font(.system(size: 14, weight: .bold))
                            .foregroundColor(.ptTextPrimary)
                        Text("\(Int(dose.dose_mcg ?? 0)) \(dose.dose_unit ?? "mcg")")
                            .font(.system(size: 11))
                            .foregroundColor(.ptAccent)
                    } else {
                        Text("All done for today!")
                            .font(.system(size: 14, weight: .bold))
                            .foregroundColor(.ptAccent)
                    }
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 2) {
                    if let dose = entry.data.next_dose, dose.is_logged != true {
                        Text(countdownText(from: dose.scheduled_datetime))
                            .font(.system(size: 20, weight: .bold, design: .rounded))
                            .foregroundColor(.ptTextPrimary)
                    }
                    HStack(spacing: 3) {
                        Image(systemName: "flame.fill")
                            .font(.system(size: 10))
                            .foregroundColor(.ptWarning)
                        Text("\(entry.data.current_streak ?? 0) days")
                            .font(.system(size: 11, weight: .medium))
                            .foregroundColor(.ptTextSecondary)
                    }
                }
            }

            Divider().background(.ptTextMuted)

            // Today's schedule
            Text("Today's Schedule")
                .font(.system(size: 9, weight: .semibold))
                .foregroundColor(.ptTextSecondary)

            if let doses = entry.data.upcoming_doses, !doses.isEmpty {
                ForEach(doses.prefix(5).indices, id: \.self) { i in
                    let d = doses[i]
                    HStack(spacing: 6) {
                        Image(systemName: d.is_logged == true ? "checkmark.circle.fill" : "circle")
                            .font(.system(size: 11))
                            .foregroundColor(d.is_logged == true ? .ptAccent : .ptTextMuted)
                        Text(d.peptide_name ?? "—")
                            .font(.system(size: 11, weight: .medium))
                            .foregroundColor(.ptTextPrimary)
                            .lineLimit(1)
                        Spacer()
                        Text("\(Int(d.dose_mcg ?? 0)) mcg")
                            .font(.system(size: 9))
                            .foregroundColor(.ptTextSecondary)
                        Text(d.reminder_time ?? "")
                            .font(.system(size: 9, weight: .medium))
                            .foregroundColor(.ptTextMuted)
                    }
                }
            } else {
                Text("No doses scheduled")
                    .font(.system(size: 10))
                    .foregroundColor(.ptTextMuted)
            }

            Spacer(minLength: 0)
        }
        .padding(14)
        .background(.ptBackground)
    }
}

// MARK: - Lock Screen: Circular Adherence Ring

struct CircularAdherenceView: View {
    let entry: PepTrackEntry

    var body: some View {
        let pct = entry.data.adherence_pct ?? 0
        ZStack {
            Circle()
                .stroke(Color.ptTextMuted.opacity(0.3), lineWidth: 3)
            Circle()
                .trim(from: 0, to: CGFloat(pct / 100.0))
                .stroke(Color.ptAccent, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                .rotationEffect(.degrees(-90))
            Text("\(Int(pct))%")
                .font(.system(size: 12, weight: .bold, design: .rounded))
                .foregroundColor(.ptTextPrimary)
        }
    }
}

// MARK: - Lock Screen: Rectangular Next Dose

struct RectangularNextDoseView: View {
    let entry: PepTrackEntry

    var body: some View {
        HStack(spacing: 6) {
            Image(systemName: "syringe.fill")
                .font(.system(size: 12))
                .foregroundColor(.ptAccent)

            if let dose = entry.data.next_dose, dose.is_logged != true {
                VStack(alignment: .leading, spacing: 1) {
                    Text(dose.peptide_name ?? "Next Dose")
                        .font(.system(size: 12, weight: .bold))
                        .foregroundColor(.ptTextPrimary)
                        .lineLimit(1)
                    Text("\(Int(dose.dose_mcg ?? 0)) \(dose.dose_unit ?? "mcg")")
                        .font(.system(size: 10))
                        .foregroundColor(.ptTextSecondary)
                }
                Spacer()
                Text(countdownText(from: dose.scheduled_datetime))
                    .font(.system(size: 14, weight: .bold, design: .rounded))
                    .foregroundColor(.ptAccent)
            } else {
                Text("All doses logged")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundColor(.ptAccent)
                Spacer()
                Image(systemName: "checkmark.circle.fill")
                    .foregroundColor(.ptAccent)
            }
        }
    }
}

// MARK: - Lock Screen: Rectangular Weekly Adherence

struct RectangularWeeklyView: View {
    let entry: PepTrackEntry

    var body: some View {
        HStack(spacing: 4) {
            Image(systemName: "chart.bar.fill")
                .font(.system(size: 11))
                .foregroundColor(.ptAccent)

            if let weekly = entry.data.weekly_adherence {
                HStack(alignment: .bottom, spacing: 2) {
                    ForEach(weekly, id: \.day) { day in
                        RoundedRectangle(cornerRadius: 1)
                            .fill(day.pct >= 75 ? Color.ptAccent : (day.pct > 0 ? Color.ptWarning : Color.ptTextMuted.opacity(0.3)))
                            .frame(width: 8, height: max(2, CGFloat(day.pct) / 100.0 * 16))
                    }
                }

                Spacer()

                Text("\(Int(entry.data.adherence_pct ?? 0))%")
                    .font(.system(size: 13, weight: .bold, design: .rounded))
                    .foregroundColor(.ptAccent)
            }
        }
    }
}

// MARK: - Lock Screen: Inline Streak

struct InlineStreakView: View {
    let entry: PepTrackEntry

    var body: some View {
        HStack(spacing: 4) {
            Image(systemName: "flame.fill")
                .foregroundColor(.ptWarning)
            Text("\(entry.data.current_streak ?? 0)-day streak")
                .font(.system(size: 12, weight: .medium))
        }
    }
}

// MARK: - Lock Screen: Inline Adherence

struct InlineAdherenceView: View {
    let entry: PepTrackEntry

    var body: some View {
        HStack(spacing: 4) {
            Image(systemName: "chart.bar.fill")
                .foregroundColor(.ptAccent)
            Text("\(Int(entry.data.adherence_pct ?? 0))% weekly adherence")
                .font(.system(size: 12, weight: .medium))
        }
    }
}

// MARK: - Lock Screen: Circular Streak

struct CircularStreakView: View {
    let entry: PepTrackEntry

    var body: some View {
        VStack(spacing: 1) {
            Image(systemName: "flame.fill")
                .font(.system(size: 10))
                .foregroundColor(.ptWarning)
            Text("\(entry.data.current_streak ?? 0)")
                .font(.system(size: 14, weight: .bold, design: .rounded))
                .foregroundColor(.ptTextPrimary)
        }
    }
}

// MARK: - Widget Configuration

@main
struct PepTrackWidgetBundle: WidgetBundle {
    var body: some Widget {
        PepTrackHomeWidget()
        if #available(iOSApplicationExtension 16.0, *) {
            PepTrackLockScreenWidget()
        }
    }
}

// MARK: - Home Screen Widget (Small, Medium, Large)

struct PepTrackHomeWidget: Widget {
    let kind = "PepTrackHomeWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: PepTrackTimelineProvider()) { entry in
            PepTrackHomeWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("PepTrack")
        .description("Track your peptide doses, schedule, and adherence.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

struct PepTrackHomeWidgetEntryView: View {
    @Environment(\.widgetFamily) var family
    let entry: PepTrackEntry

    var body: some View {
        switch family {
        case .systemSmall:
            SmallNextDoseView(entry: entry)
        case .systemMedium:
            MediumScheduleView(entry: entry)
        case .systemLarge:
            LargeOverviewView(entry: entry)
        default:
            SmallNextDoseView(entry: entry)
        }
    }
}

// MARK: - Lock Screen Widget (Circular, Rectangular, Inline)

@available(iOSApplicationExtension 16.0, *)
struct PepTrackLockScreenWidget: Widget {
    let kind = "PepTrackLockScreenWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: PepTrackTimelineProvider()) { entry in
            PepTrackLockScreenEntryView(entry: entry)
        }
        .configurationDisplayName("PepTrack")
        .description("Dose countdown, adherence, and streak on your lock screen.")
        .supportedFamilies([
            .accessoryCircular,
            .accessoryRectangular,
            .accessoryInline
        ])
    }
}

@available(iOSApplicationExtension 16.0, *)
struct PepTrackLockScreenEntryView: View {
    @Environment(\.widgetFamily) var family
    let entry: PepTrackEntry

    var body: some View {
        switch family {
        case .accessoryCircular:
            CircularAdherenceView(entry: entry)
        case .accessoryRectangular:
            // Alternates between next dose and weekly adherence based on time
            if Calendar.current.component(.minute, from: Date()) < 30 {
                RectangularNextDoseView(entry: entry)
            } else {
                RectangularWeeklyView(entry: entry)
            }
        case .accessoryInline:
            if Calendar.current.component(.minute, from: Date()) < 30 {
                InlineStreakView(entry: entry)
            } else {
                InlineAdherenceView(entry: entry)
            }
        default:
            CircularAdherenceView(entry: entry)
        }
    }
}
