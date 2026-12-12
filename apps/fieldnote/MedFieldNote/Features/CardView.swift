import SwiftUI
import SwiftData
import FieldNoteCore

/// F5: one entry in full. To read; Edit (top right) opens the form, and Delete row is in there.
struct CardView: View {
    let category: Category
    let row: Row
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @State private var editing = false

    private struct Entry: Identifiable { let id: UUID; let column: String; let text: String }

    var body: some View {
        let store = ColumnStore(context: context)
        let columns = store.active(category)
        // The name is the card's heading. A column with nothing in it is not shown (F5.1).
        let name = (columns.first(where: \.isName).map { store.text(of: $0, in: row) } ?? "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        let entries = columns.filter { !$0.isName }
            .map { Entry(id: $0.id, column: $0.name, text: store.text(of: $0, in: row)) }
            .filter { !$0.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

        return ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if !name.isEmpty {   // only data without a name, which the form does not allow
                    ReadingText(text: name, label: "Name", identifier: "card-title", title: true)
                }
                ForEach(entries) { entry in
                    section(entry.column) {
                        ReadingText(text: entry.text, label: entry.column, identifier: "card-value-\(entry.column)")
                    }
                }
                section("Last edited") {
                    Text(dayText(row.lastEdited)).font(.footnote).accessibilityIdentifier("card-edited")
                }
            }
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button("Edit") { editing = true }.accessibilityIdentifier("card-edit")
            }
        }
        // A deleted row has no card: back to the list.
        .fullScreenCover(isPresented: $editing, onDismiss: { if row.deletedAt != nil { dismiss() } }) {
            EditRowView(category: category, row: row, context: context)
        }
    }

    /// A column name in Cherry Red over its text (F5.7).
    private func section(_ heading: String, @ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(heading).font(.caption.weight(.semibold)).textCase(.uppercase).foregroundStyle(Theme.accent)
                .lineLimit(1).truncationMode(.tail)
                .accessibilityAddTraits(.isHeader)
                .accessibilityIdentifier("card-label-\(heading)")
            content()
        }
    }
}
