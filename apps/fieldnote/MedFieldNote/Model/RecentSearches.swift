import Foundation
import FieldNoteCore

/// The last five searches of each category (F4.5). Kept on this device only, never synced.
struct RecentSearches {
    static let limit = 5
    private static let key = "recentSearches"
    var defaults: UserDefaults = .standard

    private var all: [String: [String]] { defaults.dictionary(forKey: Self.key) as? [String: [String]] ?? [:] }

    func list(_ category: UUID) -> [String] { all[category.uuidString] ?? [] }

    /// Newest first. The same word typed again moves to the top, whatever its capitals or accents.
    func add(_ text: String, to category: UUID) {
        let term = String(text.trimmingCharacters(in: .whitespacesAndNewlines).prefix(searchTextLimit))
        if term.isEmpty { return }
        var terms = list(category).filter { searchKey($0) != searchKey(term) }
        terms.insert(term, at: 0)
        set(Array(terms.prefix(Self.limit)), category)
    }

    func clear(_ category: UUID) { set(nil, category) }

    func clearAll() { defaults.removeObject(forKey: Self.key) }

    private func set(_ terms: [String]?, _ category: UUID) {
        var map = all
        map[category.uuidString] = terms
        defaults.set(map, forKey: Self.key)
    }
}
