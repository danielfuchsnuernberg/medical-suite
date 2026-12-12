import Foundation

public enum Scope: Sendable { case names, allColumns }

public struct SearchRow: Equatable, Sendable {
    public let id: UUID
    public let name: String
    public let otherCells: [String]
    public init(id: UUID, name: String, otherCells: [String] = []) {
        self.id = id; self.name = name; self.otherCells = otherCells
    }
}

public struct SearchHit: Equatable, Sendable {
    public let id: UUID
    public let isPrefix: Bool
}

/// Folds case and accents: "Pénicilline" matches "penicilline".
public func normalize(_ s: String) -> String {
    s.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil)
        .trimmingCharacters(in: .whitespacesAndNewlines)
}

/// Names that start with the text come first, then names that contain it; each group keeps the list order.
/// With `.names` only the first column is searched. An empty search returns everything in order.
public func search(_ rows: [SearchRow], text: String, scope: Scope) -> [SearchHit] {
    let q = normalize(text)
    if q.isEmpty { return rows.map { SearchHit(id: $0.id, isPrefix: false) } }
    var prefix: [SearchHit] = [], contains: [SearchHit] = []
    for r in rows {
        let n = normalize(r.name)
        if n.hasPrefix(q) { prefix.append(SearchHit(id: r.id, isPrefix: true)) }
        else if n.contains(q) { contains.append(SearchHit(id: r.id, isPrefix: false)) }
        else if scope == .allColumns, r.otherCells.contains(where: { normalize($0).contains(q) }) {
            contains.append(SearchHit(id: r.id, isPrefix: false))
        }
    }
    return prefix + contains
}
