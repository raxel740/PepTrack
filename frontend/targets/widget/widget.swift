import WidgetKit
import SwiftUI

// MARK: - Data Models
struct DoseData: Codable {
    let peptideName: String
    let doseMcg: Double
    let doseUnit: String
    let scheduledDatetime: String
    let source: String
    let isLogged: Bool
    let peptideId: String?
    let reminderId: String?
    
    enum CodingKeys: String, CodingKey {
        case peptideName = "peptide_name"
        case doseMcg = "dose_mcg"
        case doseUnit = "dose_unit"
        case scheduledDatetime = "scheduled_datetime"
        case source
        case isLogged = "is_logged"
        case peptideId = "peptide_id"
        case reminderId = "reminder_id"
    }
}

struct WidgetDataModel: Codable {
    let nextDose: DoseData?
    let currentStreak: Int
    let dosesRemainingToday: Int
    let lastUpdated: String
    
    enum CodingKeys: String, CodingKey {
        case nextDose = "next_dose"
        case currentStreak = "current_streak"
        case dosesRemainingToday = "doses_remaining_today"
        case lastUpdated = "last_updated"
    }
}

// MARK: - Widget Entry
struct PepTrackEntry: TimelineEntry {
    let date: Date
    let peptideName: String
    let doseMcg: Double
    let doseUnit: String
    let scheduledTime: Date?
    let currentStreak: Int
    let dosesRemaining: Int
    let isPlaceholder: Bool
    let peptideId: String?
    let reminderId: String?
    
    // Generate deep link URL for quick logging
    var quickLogURL: URL? {
        var components = URLComponents()
        components.scheme = "peptrack"
        components.host = "quicklog"
        
        var queryItems: [URLQueryItem] = []
        queryItems.append(URLQueryItem(name: "peptide_name", value: peptideName))
        queryItems.append(URLQueryItem(name: "dose", value: String(doseMcg)))
        queryItems.append(URLQueryItem(name: "unit", value: doseUnit))
        
        if let peptideId = peptideId {
            queryItems.append(URLQueryItem(name: "peptide_id", value: peptideId))
        }
        if let reminderId = reminderId {
            queryItems.append(URLQueryItem(name: "reminder_id", value: reminderId))
        }
        
        components.queryItems = queryItems
        return components.url
    }
    
    static func placeholder() -> PepTrackEntry {
        PepTrackEntry(
            date: Date(),
            peptideName: "BPC-157",
            doseMcg: 250,
            doseUnit: "mcg",
            scheduledTime: Date().addingTimeInterval(3600),
            currentStreak: 7,
            dosesRemaining: 2,
            isPlaceholder: true,
            peptideId: nil,
            reminderId: nil
        )
    }
    
    static func empty() -> PepTrackEntry {
        PepTrackEntry(
            date: Date(),
            peptideName: "",
            doseMcg: 0,
            doseUnit: "mcg",
            scheduledTime: nil,
            currentStreak: 0,
            dosesRemaining: 0,
            isPlaceholder: false,
            peptideId: nil,
            reminderId: nil
        )
    }
}

// MARK: - Timeline Provider
struct PepTrackProvider: TimelineProvider {
    let appGroup = "group.com.peptrack.app.widget"
    
    func placeholder(in context: Context) -> PepTrackEntry {
        PepTrackEntry.placeholder()
    }
    
    func getSnapshot(in context: Context, completion: @escaping (PepTrackEntry) -> Void) {
        let entry = loadData() ?? PepTrackEntry.placeholder()
        completion(entry)
    }
    
    func getTimeline(in context: Context, completion: @escaping (Timeline<PepTrackEntry>) -> Void) {
        var entries: [PepTrackEntry] = []
        let currentDate = Date()
        
        if let entry = loadData() {
            entries.append(entry)
            
            // Add entry for when the scheduled time passes
            if let scheduledTime = entry.scheduledTime, scheduledTime > currentDate {
                let expiredEntry = PepTrackEntry(
                    date: scheduledTime.addingTimeInterval(1),
                    peptideName: entry.peptideName,
                    doseMcg: entry.doseMcg,
                    doseUnit: entry.doseUnit,
                    scheduledTime: entry.scheduledTime,
                    currentStreak: entry.currentStreak,
                    dosesRemaining: entry.dosesRemaining,
                    isPlaceholder: false,
                    peptideId: entry.peptideId,
                    reminderId: entry.reminderId
                )
                entries.append(expiredEntry)
            }
        } else {
            entries.append(PepTrackEntry.empty())
        }
        
        // Refresh every 15 minutes
        let nextUpdate = Calendar.current.date(byAdding: .minute, value: 15, to: currentDate) ?? currentDate.addingTimeInterval(900)
        let timeline = Timeline(entries: entries, policy: .after(nextUpdate))
        completion(timeline)
    }
    
    private func loadData() -> PepTrackEntry? {
        guard let userDefaults = UserDefaults(suiteName: appGroup),
              let jsonString = userDefaults.string(forKey: "widgetData"),
              let jsonData = jsonString.data(using: .utf8) else {
            return nil
        }
        
        do {
            let widgetData = try JSONDecoder().decode(WidgetDataModel.self, from: jsonData)
            
            var scheduledDate: Date? = nil
            var peptideName = ""
            var doseMcg = 0.0
            var doseUnit = "mcg"
            var peptideId: String? = nil
            var reminderId: String? = nil
            
            if let nextDose = widgetData.nextDose {
                peptideName = nextDose.peptideName
                doseMcg = nextDose.doseMcg
                doseUnit = nextDose.doseUnit
                peptideId = nextDose.peptideId
                reminderId = nextDose.reminderId
                
                // Parse ISO datetime
                let formatter = ISO8601DateFormatter()
                formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
                if let date = formatter.date(from: nextDose.scheduledDatetime) {
                    scheduledDate = date
                } else {
                    // Try without fractional seconds
                    formatter.formatOptions = [.withInternetDateTime]
                    scheduledDate = formatter.date(from: nextDose.scheduledDatetime)
                }
                
                // Try simpler format if ISO fails
                if scheduledDate == nil {
                    let simpleFormatter = DateFormatter()
                    simpleFormatter.dateFormat = "yyyy-MM-dd'T'HH:mm:ss"
                    scheduledDate = simpleFormatter.date(from: nextDose.scheduledDatetime)
                }
            }
            
            return PepTrackEntry(
                date: Date(),
                peptideName: peptideName,
                doseMcg: doseMcg,
                doseUnit: doseUnit,
                scheduledTime: scheduledDate,
                currentStreak: widgetData.currentStreak,
                dosesRemaining: widgetData.dosesRemainingToday,
                isPlaceholder: false,
                peptideId: peptideId,
                reminderId: reminderId
            )
        } catch {
            print("Widget data decode error: \(error)")
            return nil
        }
    }
}

// MARK: - Widget Views

struct PepTrackWidgetSmallView: View {
    var entry: PepTrackEntry
    @Environment(\.colorScheme) var colorScheme
    
    private let accentColor = Color(red: 0, green: 230/255, blue: 118/255)
    
    var body: some View {
        ZStack {
            // Background gradient
            LinearGradient(
                colors: [Color(white: 0.05), Color(white: 0.03)],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            
            VStack(alignment: .leading, spacing: 6) {
                // Header
                HStack {
                    Image(systemName: "syringe.fill")
                        .foregroundColor(accentColor)
                        .font(.system(size: 14, weight: .semibold))
                    Text("PepTrack")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(.white.opacity(0.7))
                    Spacer()
                    // Streak badge
                    HStack(spacing: 2) {
                        Image(systemName: "flame.fill")
                            .font(.system(size: 10))
                            .foregroundColor(.orange)
                        Text("\(entry.currentStreak)")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundColor(.white.opacity(0.8))
                    }
                }
                
                if entry.peptideName.isEmpty && !entry.isPlaceholder {
                    Spacer()
                    // No doses scheduled
                    Text("No doses")
                        .font(.system(size: 16, weight: .bold))
                        .foregroundColor(.white)
                    Text("scheduled")
                        .font(.system(size: 14))
                        .foregroundColor(.white.opacity(0.6))
                    Spacer()
                } else {
                    // Peptide name
                    Text(entry.peptideName)
                        .font(.system(size: 15, weight: .bold))
                        .foregroundColor(.white)
                        .lineLimit(1)
                    
                    // Dose
                    Text("\(Int(entry.doseMcg)) \(entry.doseUnit)")
                        .font(.system(size: 12))
                        .foregroundColor(accentColor)
                    
                    Spacer()
                    
                    // Countdown timer
                    if let scheduledTime = entry.scheduledTime {
                        if scheduledTime > Date() {
                            Text(scheduledTime, style: .timer)
                                .font(.system(size: 18, weight: .bold, design: .monospaced))
                                .foregroundColor(.white)
                        } else {
                            Text("Due now!")
                                .font(.system(size: 13, weight: .bold))
                                .foregroundColor(Color.orange)
                        }
                    }
                    
                    // Quick Log Button
                    if let url = entry.quickLogURL {
                        Link(destination: url) {
                            HStack(spacing: 4) {
                                Image(systemName: "checkmark.circle.fill")
                                    .font(.system(size: 12))
                                Text("Quick Log")
                                    .font(.system(size: 11, weight: .semibold))
                            }
                            .foregroundColor(.black)
                            .padding(.horizontal, 10)
                            .padding(.vertical, 5)
                            .background(accentColor)
                            .cornerRadius(12)
                        }
                    }
                }
            }
            .padding(12)
        }
        .containerBackground(for: .widget) {
            Color(white: 0.05)
        }
    }
}

struct PepTrackWidgetMediumView: View {
    var entry: PepTrackEntry
    
    private let accentColor = Color(red: 0, green: 230/255, blue: 118/255)
    
    var body: some View {
        ZStack {
            LinearGradient(
                colors: [Color(white: 0.05), Color(white: 0.03)],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            
            HStack(spacing: 16) {
                // Left: Timer section
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Image(systemName: "syringe.fill")
                            .foregroundColor(accentColor)
                            .font(.system(size: 16))
                        Text("Next Dose")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(.white.opacity(0.7))
                    }
                    
                    if entry.peptideName.isEmpty && !entry.isPlaceholder {
                        Text("No doses scheduled")
                            .font(.system(size: 18, weight: .bold))
                            .foregroundColor(.white)
                        Spacer()
                    } else {
                        Text(entry.peptideName)
                            .font(.system(size: 20, weight: .bold))
                            .foregroundColor(.white)
                            .lineLimit(1)
                        
                        Text("\(Int(entry.doseMcg)) \(entry.doseUnit)")
                            .font(.system(size: 15))
                            .foregroundColor(accentColor)
                        
                        Spacer()
                        
                        // Timer
                        if let scheduledTime = entry.scheduledTime {
                            if scheduledTime > Date() {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text("Time remaining")
                                        .font(.system(size: 10))
                                        .foregroundColor(.white.opacity(0.5))
                                    Text(scheduledTime, style: .timer)
                                        .font(.system(size: 26, weight: .bold, design: .monospaced))
                                        .foregroundColor(.white)
                                }
                            } else {
                                HStack(spacing: 4) {
                                    Image(systemName: "exclamationmark.circle.fill")
                                        .foregroundColor(.orange)
                                    Text("Due now!")
                                        .font(.system(size: 14, weight: .bold))
                                        .foregroundColor(.orange)
                                }
                            }
                        }
                    }
                }
                
                Spacer()
                
                // Right: Stats and Quick Log
                VStack(alignment: .trailing, spacing: 8) {
                    // Streak
                    VStack(alignment: .trailing, spacing: 2) {
                        HStack(spacing: 4) {
                            Image(systemName: "flame.fill")
                                .font(.system(size: 14))
                                .foregroundColor(.orange)
                            Text("\(entry.currentStreak)")
                                .font(.system(size: 22, weight: .bold))
                                .foregroundColor(.white)
                        }
                        Text("day streak")
                            .font(.system(size: 10))
                            .foregroundColor(.white.opacity(0.5))
                    }
                    
                    // Remaining doses
                    VStack(alignment: .trailing, spacing: 2) {
                        Text("\(entry.dosesRemaining)")
                            .font(.system(size: 18, weight: .bold))
                            .foregroundColor(accentColor)
                        Text("doses left")
                            .font(.system(size: 10))
                            .foregroundColor(.white.opacity(0.5))
                    }
                    
                    Spacer()
                    
                    // Quick Log Button
                    if !entry.peptideName.isEmpty, let url = entry.quickLogURL {
                        Link(destination: url) {
                            HStack(spacing: 6) {
                                Image(systemName: "checkmark.circle.fill")
                                    .font(.system(size: 14))
                                Text("Quick Log")
                                    .font(.system(size: 13, weight: .semibold))
                            }
                            .foregroundColor(.black)
                            .padding(.horizontal, 14)
                            .padding(.vertical, 8)
                            .background(accentColor)
                            .cornerRadius(14)
                        }
                    }
                }
            }
            .padding(16)
        }
        .containerBackground(for: .widget) {
            Color(white: 0.05)
        }
    }
}

// MARK: - Lock Screen Widget
struct PepTrackLockScreenView: View {
    var entry: PepTrackEntry
    @Environment(\.widgetFamily) var widgetFamily
    
    private let accentColor = Color(red: 0, green: 230/255, blue: 118/255)
    
    var body: some View {
        switch widgetFamily {
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                VStack(spacing: 2) {
                    if let scheduledTime = entry.scheduledTime, scheduledTime > Date() {
                        Image(systemName: "syringe.fill")
                            .font(.system(size: 12))
                        Text(scheduledTime, style: .timer)
                            .font(.system(size: 12, weight: .semibold, design: .monospaced))
                            .minimumScaleFactor(0.5)
                    } else if !entry.peptideName.isEmpty {
                        Image(systemName: "exclamationmark.circle")
                            .font(.system(size: 16))
                        Text("Now")
                            .font(.system(size: 10, weight: .semibold))
                    } else {
                        Image(systemName: "checkmark.circle")
                            .font(.system(size: 16))
                        Text("Done")
                            .font(.system(size: 10))
                    }
                }
            }
            
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Image(systemName: "syringe.fill")
                        .font(.system(size: 12))
                    if entry.peptideName.isEmpty && !entry.isPlaceholder {
                        Text("No doses scheduled")
                            .font(.system(size: 12, weight: .semibold))
                    } else {
                        Text(entry.peptideName)
                            .font(.system(size: 12, weight: .semibold))
                            .lineLimit(1)
                    }
                }
                
                if !entry.peptideName.isEmpty || entry.isPlaceholder {
                    HStack {
                        Text("\(Int(entry.doseMcg)) \(entry.doseUnit)")
                            .font(.system(size: 11))
                        Spacer()
                        if let scheduledTime = entry.scheduledTime {
                            if scheduledTime > Date() {
                                Text(scheduledTime, style: .timer)
                                    .font(.system(size: 14, weight: .bold, design: .monospaced))
                            } else {
                                Text("Due now")
                                    .font(.system(size: 11, weight: .bold))
                            }
                        }
                    }
                }
                
                HStack {
                    Image(systemName: "flame.fill")
                        .font(.system(size: 10))
                    Text("\(entry.currentStreak) day streak")
                        .font(.system(size: 10))
                }
            }
            
        case .accessoryInline:
            if entry.peptideName.isEmpty && !entry.isPlaceholder {
                Label("No doses scheduled", systemImage: "checkmark.circle")
            } else if let scheduledTime = entry.scheduledTime, scheduledTime > Date() {
                Label("\(entry.peptideName) in ", systemImage: "syringe.fill") + Text(scheduledTime, style: .timer)
            } else {
                Label("\(entry.peptideName) - Due now!", systemImage: "exclamationmark.circle")
            }
            
        default:
            Text("PepTrack")
        }
    }
}

// MARK: - Widget Configuration

struct PepTrackWidgetEntryView: View {
    var entry: PepTrackEntry
    @Environment(\.widgetFamily) var widgetFamily
    
    var body: some View {
        switch widgetFamily {
        case .systemSmall:
            PepTrackWidgetSmallView(entry: entry)
        case .systemMedium:
            PepTrackWidgetMediumView(entry: entry)
        case .accessoryCircular, .accessoryRectangular, .accessoryInline:
            PepTrackLockScreenView(entry: entry)
        default:
            PepTrackWidgetSmallView(entry: entry)
        }
    }
}

@main
struct PepTrackWidget: Widget {
    let kind: String = "PepTrackWidget"
    
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: PepTrackProvider()) { entry in
            PepTrackWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("PepTrack Timer")
        .description("Track your next peptide dose with a live countdown timer.")
        .supportedFamilies([
            .systemSmall,
            .systemMedium,
            .accessoryCircular,
            .accessoryRectangular,
            .accessoryInline
        ])
    }
}

// MARK: - Previews
#Preview(as: .systemSmall) {
    PepTrackWidget()
} timeline: {
    PepTrackEntry.placeholder()
    PepTrackEntry.empty()
}

#Preview(as: .systemMedium) {
    PepTrackWidget()
} timeline: {
    PepTrackEntry.placeholder()
}

#Preview(as: .accessoryRectangular) {
    PepTrackWidget()
} timeline: {
    PepTrackEntry.placeholder()
}
