import SwiftUI
import SwiftData
import FieldNoteCore

// What the search of one category (F4) and the search on the first screen (F6) share.

struct SearchLine: Identifiable {
    let id: UUID
    let category: Category
    let row: Row
    let name: String
    let preview: String
    /// Names of the columns after the name column, as in `SearchRow.otherCells`.
    let columns: [String]
}

struct SearchIndex {
    var lines: [UUID: SearchLine] = [:]
    var rows: [SearchRow] = []       // A to Z

    /// The column a hit was found in, when its name did not match.
    func matchedColumn(_ hit: SearchHit) -> String? {
        guard let i = hit.matchedCell else { return nil }
        return lines[hit.id]?.columns[i]
    }

    /// Reads every row of the given categories, A to Z by name; rows with the same name keep the order of the categories.
    @MainActor static func build(_ categories: [Category], context: ModelContext) -> SearchIndex {
        let store = ColumnStore(context: context)
        var all: [(line: SearchLine, row: SearchRow, place: Int)] = []
        for (place, category) in categories.enumerated() {
            let columns = store.active(category)
            let preview = store.preview(category)
            let others = columns.filter { !$0.isName }.map(\.name)
            for r in RowStore(context: context).active(category) {
                let texts = Dictionary((r.cells ?? []).compactMap { c in c.column.map { ($0.id, c.text) } },
                                       uniquingKeysWith: { first, _ in first })
                // Blank lines around a name are kept in the data but not shown in the list.
                let name = columns.first(where: \.isName).flatMap { texts[$0.id] }?
                    .trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
                let line = SearchLine(id: r.id, category: category, row: r, name: name,
                                      preview: store.previewLine(of: r, preview: preview), columns: others)
                let search = SearchRow(id: r.id, name: name,
                                       otherCells: columns.filter { !$0.isName }.map { texts[$0.id] ?? "" })
                all.append((line, search, place))
            }
        }
        all.sort {
            let order = $0.line.name.localizedStandardCompare($1.line.name)
            if order != .orderedSame { return order == .orderedAscending }
            return $0.place == $1.place ? $0.line.id.uuidString < $1.line.id.uuidString : $0.place < $1.place
        }
        return SearchIndex(lines: Dictionary(all.map { ($0.line.id, $0.line) }, uniquingKeysWith: { first, _ in first }),
                           rows: all.map(\.row))
    }
}

/// One row in a list: name, preview line, the column that matched, and (first screen) its category.
struct RowLines: View {
    let line: SearchLine
    let matched: String?
    var showsCategory = false

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            if showsCategory {
                // Beside the name; under it when the two do not fit on one line.
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        name.lineLimit(1)
                        Spacer(minLength: 8)
                        category.lineLimit(1)
                    }
                    VStack(alignment: .leading, spacing: 4) {
                        name
                        category   // never cut: at the largest text size it takes the lines it needs
                    }
                }
            } else {
                name
            }
            if !line.preview.isEmpty {
                Text(line.preview).font(.subheadline).foregroundStyle(Theme.muted)
                    .lineLimit(1).truncationMode(.tail)
            }
            if let matched {
                Text("matched in \(matched)").font(.footnote).foregroundStyle(Theme.accent)
                    .lineLimit(2).truncationMode(.tail)
            }
        }
        .padding(.vertical, 4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .contentShape(Rectangle())
    }

    private var name: some View { Text(line.name).foregroundStyle(.primary) }
    private var category: some View { Text(line.category.name).font(.footnote).foregroundStyle(Theme.muted) }
}

/// F4.6 and F6.4: nothing matches, and on Names the way to search everything.
struct NoMatch: View {
    let text: String
    @Binding var scope: Scope
    @Environment(\.dynamicTypeSize) private var textSize

    var body: some View {
        VStack(spacing: textSize.isAccessibilitySize ? 8 : 16) {
            // At the large text sizes the words come first: the picture would push them behind the keyboard.
            if !textSize.isAccessibilitySize {
                Image(systemName: "magnifyingglass").font(.system(size: 44)).foregroundStyle(Theme.muted)
                    .accessibilityHidden(true)
            }
            Text("Nothing matches \"\(shortened)\"")
                .font(.title3.weight(.semibold)).multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)   // a list row would otherwise cut it to one line
                .accessibilityIdentifier("no-match")
            if scope == .names {
                Button { scope = .allColumns } label: {
                    Text("Search all columns").multilineTextAlignment(.center).padding(.horizontal, 8)
                }
                .buttonStyle(PrimaryButtonStyle()).padding(.horizontal, 32)
                .accessibilityIdentifier("search-all")
            }
        }
        .padding(.vertical, textSize.isAccessibilitySize ? 0 : 24).frame(maxWidth: .infinity)
        // Still over twice the normal size (F4.9 asks for 200 %), and the button stays above the keyboard.
        .dynamicTypeSize(...DynamicTypeSize.accessibility3)
    }

    /// The search words as the message repeats them: at most 40 characters, with "…" when cut.
    private var shortened: String {
        let words = text.trimmingCharacters(in: .whitespaces)
        return words.count > 40 ? words.prefix(40).trimmingCharacters(in: .whitespaces) + "…" : words
    }
}
