import SwiftUI
import SwiftData
import FieldNoteCore

/// F2: the columns of one category. Add, rename, drag to reorder, delete, and pick the preview line.
struct ColumnsView: View {
    let category: Category
    @Environment(\.modelContext) private var context
    @State private var editing: ColumnSheet.Mode?
    @State private var showPreview = false
    @Environment(\.dynamicTypeSize) private var textSize

    private var store: ColumnStore { ColumnStore(context: context) }

    var body: some View {
        let columns = store.active(category)
        return List {
            Section {
                ForEach(columns) { col in row(col).moveDisabled(col.isName) }
                    .onMove { store.move(in: category, from: $0, to: $1) }
            } footer: {
                Text(store.active(category).count > 1 ? "Tap a column to rename or delete it. Drag to change the order."
                     : "Tap the column to rename it.")
            }
            Section {
                Button { editing = .add } label: {
                    // Not a Label: in a list its title would be cut at the largest text size instead of shrinking.
                    HStack(spacing: 8) {
                        Image(systemName: "plus").accessibilityHidden(true)
                        Text("Add column").lineLimit(1).minimumScaleFactor(0.4)
                        Spacer(minLength: 0)
                    }
                }
                .accessibilityIdentifier("add-column")
            }
            Section {
                Button { showPreview = true } label: {
                    HStack(spacing: 8) {
                        // Very large text: the value goes under the label, so both stay readable.
                        let layout = textSize.isAccessibilitySize
                            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 4)) : AnyLayout(HStackLayout(spacing: 8))
                        layout {
                            Text("Preview line").foregroundStyle(.primary)
                                .lineLimit(1).minimumScaleFactor(0.6).layoutPriority(1)
                            if !textSize.isAccessibilitySize { Spacer(minLength: 8) }
                            Text(store.preview(category)?.name ?? "None").foregroundStyle(.secondary)
                                .lineLimit(1).truncationMode(.tail)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        Image(systemName: "chevron.right").font(.footnote).foregroundStyle(.secondary).accessibilityHidden(true)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("preview-line")
            } footer: {
                Text("Shown under each name in the list.")
            }
        }
        .environment(\.editMode, .constant(.active))   // drag handles always showing
        .navigationTitle("Columns")
        .navigationBarTitleDisplayMode(.inline)
        .navigationDestination(isPresented: $showPreview) { PreviewLineView(category: category) }
        .sheet(item: $editing) { mode in ColumnSheet(mode: mode, category: category, store: store) }
    }

    private func row(_ col: Column) -> some View {
        Button { editing = .rename(col) } label: {
            HStack(spacing: 8) {
                if col.isName { Image(systemName: "lock").foregroundStyle(.secondary).accessibilityLabel("Always first") }
                Text(col.name).foregroundStyle(.primary).lineLimit(1).truncationMode(.tail)
                Spacer(minLength: 0)
            }
            .frame(minHeight: 28)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("col-\(col.name)")
    }
}

/// Trash icon plus words. Not a Label: in a list row its title is cut at the largest text size instead of shrinking.
private var deleteColumnLabel: some View {
    HStack(spacing: 8) {
        Image(systemName: "trash").accessibilityHidden(true)
        Text("Delete column").lineLimit(1).minimumScaleFactor(0.4)
    }
    .padding(.horizontal, 8)
}

/// Add or rename one column; delete is here too (not for the name column).
struct ColumnSheet: View {
    enum Mode: Identifiable {
        case add, rename(Column)
        var id: String { switch self { case .add: "add"; case .rename(let c): c.id.uuidString } }
    }
    let mode: Mode
    let category: Category
    let store: ColumnStore
    @Environment(\.dismiss) private var dismiss
    @State private var text = ""
    @State private var problem: NameProblem?
    @State private var asking = false
    @State private var deleted = false
    @State private var refused: String?

    init(mode: Mode, category: Category, store: ColumnStore) {
        self.mode = mode; self.category = category; self.store = store
        if case .rename(let column) = mode { _text = State(initialValue: column.name) }
    }

    private var column: Column? { if case .rename(let c) = mode { c } else { nil } }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    // Wraps, so a long name is shown in full while it is edited (F2.6). Return or Done saves.
                    NameField(label: "Column name", text: $text, done: save)
                        .overlay(alignment: .topLeading) {
                            if text.isEmpty {
                                Text("Column name").foregroundStyle(Color(.placeholderText)).lineLimit(1)
                                    .minimumScaleFactor(0.4).allowsHitTesting(false).accessibilityHidden(true)
                            }
                        }
                        .onChange(of: text) { _, new in if new != refused { problem = nil } }
                } footer: {
                    if let problem {
                        Label(problem.message, systemImage: "exclamationmark.circle.fill")
                            .foregroundStyle(Theme.accent).font(.subheadline)
                            .accessibilityIdentifier("column-problem")
                    } else if column?.isName == true {
                        Text("The first column is always the name. It can only be renamed.")
                    }
                }
                if let column, !column.isName {
                    Section {
                        Button { asking = true } label: { deleteColumnLabel }
                            .buttonStyle(DeleteButtonStyle())
                            .accessibilityIdentifier("column-delete")
                    }
                    // Inset, so the row's round corners do not cut the outline.
                    .listRowBackground(Color.clear).listRowInsets(EdgeInsets(top: 8, leading: 12, bottom: 8, trailing: 12))
                }
            }
            .navigationTitle(column == nil ? "New column" : "Rename column").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Save", action: save).accessibilityIdentifier("column-save") }
            }
            .sheet(isPresented: $asking, onDismiss: { if deleted { dismiss() } }) {
                if let column {
                    let count = store.rowsWithText(column)
                    DeleteColumnSheet(name: column.name, withText: count.withText, total: count.total) {
                        store.softDelete(column); deleted = true
                    }
                }
            }
        }
        .presentationDetents([.medium, .large])
    }

    private func save() {
        do {
            if let column { try store.rename(column, to: text) } else { try store.add(text, to: category) }
            dismiss()
        } catch {
            problem = error
            refused = text
            AccessibilityNotification.Announcement(error.message).post()
        }
    }
}

/// Asks first, names the column and says how many rows have text in it (F2.3).
struct DeleteColumnSheet: View {
    let name: String
    let withText: Int
    let total: Int
    let confirm: () -> Void
    @Environment(\.dismiss) private var dismiss

    private var message: String {
        if total == 0 { return "This category has no rows yet." }
        if withText == 0 { return "No row has text in it." }
        return "\(withText) of \(total == 1 ? "1 row" : "\(total) rows") \(withText == 1 ? "has" : "have") text in it."
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                Text("Delete column \(name)?").font(.title3.weight(.semibold)).multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("column-delete-title")
                Text(message).multilineTextAlignment(.center).foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("column-delete-message")
                Button { confirm(); dismiss() } label: { deleteColumnLabel }
                    .buttonStyle(DeleteButtonStyle()).accessibilityIdentifier("column-delete-confirm")
                Button("Cancel") { dismiss() }.buttonStyle(SecondaryButtonStyle()).accessibilityIdentifier("column-delete-cancel")
            }
            .padding(24)
        }
        .presentationDetents([.medium, .large])
    }
}

/// One column as the line under each name, or none (F2.5).
struct PreviewLineView: View {
    let category: Category
    @Environment(\.modelContext) private var context

    var body: some View {
        let store = ColumnStore(context: context)
        let chosen = store.preview(category)
        List {
            row("None", id: "preview-none", selected: chosen == nil) { store.setPreview(nil, in: category) }
            ForEach(store.active(category).filter { !$0.isName }) { col in
                row(col.name, id: "preview-\(col.name)", selected: chosen?.id == col.id) { store.setPreview(col, in: category) }
            }
        }
        .navigationTitle("Preview line")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func row(_ title: String, id: String, selected: Bool, pick: @escaping () -> Void) -> some View {
        Button(action: pick) {
            HStack(spacing: 8) {
                Text(title).foregroundStyle(.primary).lineLimit(1).truncationMode(.tail)
                Spacer(minLength: 8)
                Image(systemName: "checkmark").foregroundStyle(Theme.accent).opacity(selected ? 1 : 0).accessibilityHidden(true)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
        .accessibilityIdentifier(id)
    }
}
