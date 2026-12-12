import Foundation

/// A spare copy of what is being typed in the row form and not yet saved (F3.7), so it is not lost
/// when the app is closed. One file, on this device only: not synced and not in the iCloud backup.
struct DraftStore {
    struct Draft: Codable, Equatable {
        var categoryID: UUID
        var rowID: UUID?               // nil: a new row
        var changes: [UUID: String]    // only the columns she changed, by column
    }

    var url: URL = .applicationSupportDirectory.appending(path: "row-draft.json")

    /// Nothing changed means there is nothing to keep.
    func keep(_ draft: Draft) {
        if draft.changes.isEmpty { return clear() }
        guard let data = try? JSONEncoder().encode(draft) else { return }
        try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        guard (try? data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])) != nil else { return }
        var file = url, values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? file.setResourceValues(values)
    }

    func load() -> Draft? {
        (try? Data(contentsOf: url)).flatMap { try? JSONDecoder().decode(Draft.self, from: $0) }
    }

    func clear() { try? FileManager.default.removeItem(at: url) }
}
