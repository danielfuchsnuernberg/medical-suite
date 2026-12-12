import SwiftUI
import SwiftData
import FieldNoteCore

/// The screen of one category: its rows; tap one to edit it (F3). Search and the card come in F4 and F5.
struct RowsView: View {
    let category: Category
    @Environment(\.modelContext) private var context
    @State private var text = ""
    @State private var editing: Target?

    /// What the edit screen is open for: a row, or nil for a new one.
    private struct Target: Identifiable { let id = UUID(); let row: Row? }
    private struct Line: Identifiable { let id: UUID; let row: Row; let name: String; let preview: String }

    private var lines: [Line] {
        let store = ColumnStore(context: context)
        let name = store.active(category).first { $0.isName }
        let preview = store.preview(category)
        return RowStore(context: context).active(category).map { r in
            // Blank lines around a name are kept in the data but not shown in the list.
            let text = name.map { store.text(of: $0, in: r).trimmingCharacters(in: .whitespacesAndNewlines) } ?? ""
            return Line(id: r.id, row: r, name: text, preview: store.previewLine(of: r, preview: preview))
        }
        // A to Z, so the order is the same every time.
        .sorted {
            let order = $0.name.localizedStandardCompare($1.name)
            return order == .orderedSame ? $0.id.uuidString < $1.id.uuidString : order == .orderedAscending
        }
    }

    var body: some View {
        let lines = lines
        let hits = Set(search(lines.map { SearchRow(id: $0.id, name: $0.name) }, text: text, scope: .names).map(\.id))
        Group {
            if lines.isEmpty { emptyState } else {
                List(lines.filter { hits.contains($0.id) }) { line in
                    Button { editing = Target(row: line.row) } label: {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(line.name).foregroundStyle(.primary)
                            if !line.preview.isEmpty {
                                Text(line.preview).font(.subheadline).foregroundStyle(.secondary)
                                    .lineLimit(1).truncationMode(.tail)
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("row-\(line.name)")
                }
            }
        }
        .navigationTitle(category.name)
        .searchable(text: $text, prompt: "Search \(category.name) by name")
        .fullScreenCover(item: $editing) { target in
            EditRowView(category: category, row: target.row, context: context)
        }
        .toolbar {
            if !lines.isEmpty {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Add row", systemImage: "plus") { editing = Target(row: nil) }
                        .accessibilityIdentifier("add-row")
                }
            }
            ToolbarItem(placement: .topBarTrailing) {
                NavigationLink { ColumnsView(category: category) } label: {
                    Label("Columns", systemImage: "slider.horizontal.3")
                }
                .accessibilityIdentifier("columns")
            }
        }
    }

    private var emptyState: some View {
        ScrollView { VStack(spacing: 16) {
            Image(systemName: "square.and.pencil").font(.system(size: 48)).foregroundStyle(Theme.accent)
                .accessibilityHidden(true)
            Text("No rows yet").font(.title3.weight(.semibold))
            Button("Add row") { editing = Target(row: nil) }
                .buttonStyle(PrimaryButtonStyle()).padding(.horizontal, 48)
                .accessibilityIdentifier("add-row-empty")
        }
        .padding(24).frame(maxWidth: .infinity) }
        .scrollBounceBehavior(.basedOnSize)
    }
}
