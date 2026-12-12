import SwiftUI
import SwiftData
import FieldNoteCore

/// The screen of one category. Rows themselves come in F3; search and the card later.
struct RowsView: View {
    let category: Category
    @Environment(\.modelContext) private var context
    @State private var text = ""

    private struct Line: Identifiable { let id: UUID; let name: String; let preview: String }

    private var lines: [Line] {
        let store = ColumnStore(context: context)
        let name = store.active(category).first { $0.isName }
        let preview = store.preview(category)
        return (category.rows ?? []).filter { $0.deletedAt == nil }.map { r in
            Line(id: r.id, name: name.map { store.text(of: $0, in: r) } ?? "", preview: store.previewLine(of: r, preview: preview))
        }
        // A to Z, so the order is the same every time.
        .sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }

    var body: some View {
        let lines = lines
        let hits = Set(search(lines.map { SearchRow(id: $0.id, name: $0.name) }, text: text, scope: .names).map(\.id))
        List(lines.filter { hits.contains($0.id) }) { line in
            VStack(alignment: .leading, spacing: 4) {
                Text(line.name)
                if !line.preview.isEmpty {
                    Text(line.preview).font(.subheadline).foregroundStyle(.secondary)
                        .lineLimit(1).truncationMode(.tail)
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("row-\(line.name)")
        }
        .navigationTitle(category.name)
        .searchable(text: $text, prompt: "Search \(category.name) by name")
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                NavigationLink { ColumnsView(category: category) } label: {
                    Label("Columns", systemImage: "slider.horizontal.3")
                }
                .accessibilityIdentifier("columns")
            }
        }
    }
}
