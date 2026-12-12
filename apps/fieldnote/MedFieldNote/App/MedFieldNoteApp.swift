import SwiftUI
import SwiftData

@main
struct MedFieldNoteApp: App {
    let container: ModelContainer = {
        let schema = Schema([Category.self, Column.self, Row.self, Cell.self])
        // Skeleton: local store only. iCloud sync (CloudKit) is switched on in F10 once the iCloud container and devices exist.
        let args = CommandLine.arguments
        // -uitest: an in-memory store the screen tests can fill; -uitest-persist keeps the real file so a relaunch can be tested.
        let inMemory = args.contains("-selftest") || (args.contains("-uitest") && !args.contains("-uitest-persist"))
        if args.contains("-uitest-reset") { MedFieldNoteApp.wipeStore() }
        let config = ModelConfiguration(schema: schema, isStoredInMemoryOnly: inMemory, cloudKitDatabase: .none)
        do { return try ModelContainer(for: schema, configurations: config) }
        catch { fatalError("Could not open the data store: \(error)") }
    }()

    private static func wipeStore() {
        guard let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first,
              let files = try? FileManager.default.contentsOfDirectory(atPath: dir.path) else { return }
        DraftStore().clear()
        RecentSearches().clearAll()
        for f in files where f.hasPrefix("default.store") { try? FileManager.default.removeItem(at: dir.appendingPathComponent(f)) }
    }

    var body: some Scene {
        WindowGroup { CategoriesView() }
            .modelContainer(container)
    }
}
