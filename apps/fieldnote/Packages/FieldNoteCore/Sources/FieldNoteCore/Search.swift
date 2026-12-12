import Foundation

public enum Scope: Sendable { case names, allColumns }

/// One row as search sees it. The folded copies are made once, so a key press only compares (F4.10).
public struct SearchRow: Equatable, Sendable {
    public let id: UUID
    public let name: String
    public let otherCells: [String]
    let nameKey: String
    let otherKeys: [String]
    public init(id: UUID, name: String, otherCells: [String] = []) {
        self.id = id; self.name = name; self.otherCells = otherCells
        nameKey = searchKey(name)
        otherKeys = otherCells.map(searchKey)
    }
}

public struct SearchHit: Equatable, Sendable {
    public let id: UUID
    public let isPrefix: Bool
    /// Set when only another column matched: its position in `otherCells`.
    public let matchedCell: Int?
}

/// Folds case and accents: "Pénicilline" matches "penicilline".
public func normalize(_ s: String) -> String {
    s.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil)
        .trimmingCharacters(in: .whitespacesAndNewlines)
}

/// What search compares: `normalize`, plus the things a keyboard or a pasted file writes differently.
/// Curly and straight quotes are the same, long dashes are hyphens, and a line break or a run of spaces is one space.
public func searchKey(_ s: String) -> String {
    var out = String.UnicodeScalarView()
    var gap = false
    for u in normalize(s).precomposedStringWithCanonicalMapping.unicodeScalars {
        if u.properties.isWhitespace { gap = true; continue }
        if u == "\u{00AD}" || u == "\u{200B}" { continue }   // soft hyphen, zero-width space
        if gap, !out.isEmpty { out.append(" ") }
        gap = false
        switch u {
        case "\u{2018}", "\u{2019}", "\u{02BC}", "\u{2032}": out.append("'")
        case "\u{201C}", "\u{201D}": out.append("\"")
        case "\u{2010}"..."\u{2015}", "\u{2212}": out.append("-")
        default: out.append(u)
        }
    }
    return String(out)
}

/// The longest text that is searched for or remembered.
public let searchTextLimit = 200

/// Names that start with the text come first, then names that contain it, then (with `.allColumns`) rows
/// where only another column matches. Each group keeps the list order. An empty search returns everything.
public func search(_ rows: [SearchRow], text: String, scope: Scope) -> [SearchHit] {
    let q = searchKey(String(text.prefix(searchTextLimit)))
    if q.isEmpty { return rows.map { SearchHit(id: $0.id, isPrefix: false, matchedCell: nil) } }
    func has(_ key: String) -> Bool { (key as NSString).range(of: q, options: .literal).location != NSNotFound }
    var prefix: [SearchHit] = [], contains: [SearchHit] = [], elsewhere: [SearchHit] = []
    for r in rows {
        if (r.nameKey as NSString).range(of: q, options: [.literal, .anchored]).location != NSNotFound {
            prefix.append(SearchHit(id: r.id, isPrefix: true, matchedCell: nil))
        } else if has(r.nameKey) {
            contains.append(SearchHit(id: r.id, isPrefix: false, matchedCell: nil))
        } else if scope == .allColumns, let i = r.otherKeys.firstIndex(where: has) {
            elsewhere.append(SearchHit(id: r.id, isPrefix: false, matchedCell: i))
        }
    }
    return prefix + contains + elsewhere
}
