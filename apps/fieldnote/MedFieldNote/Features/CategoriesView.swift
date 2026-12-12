import SwiftUI
import SwiftData
import FieldNoteCore

/// F1: the first screen. Her categories; add, rename, reorder, delete.
struct CategoriesView: View {
    @Environment(\.modelContext) private var context
    @Query(filter: #Predicate<Category> { $0.deletedAt == nil }, sort: \Category.sortOrder) private var categories: [Category]
    @State private var editing: NameSheet.Mode?
    @State private var deleting: Category?
    @State private var editMode: EditMode = .inactive
    @State private var restoring: RestoredForm?

    /// A row form that was open with unsaved text when the app was closed (F3.7).
    private struct RestoredForm: Identifiable {
        let id = UUID()
        let category: Category
        let row: Row?
        let changes: [UUID: String]
    }

    private var store: CategoryStore { CategoryStore(context: context) }

    var body: some View {
        NavigationStack {
            Group {
                if categories.isEmpty { emptyState } else { list }
            }
            .navigationTitle("MedFieldNote")
            .toolbar {
                if !categories.isEmpty {
                    ToolbarItem(placement: .topBarLeading) {
                        EditButton().accessibilityIdentifier("reorder")
                    }
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Add category", systemImage: "plus") { editing = .add }
                            .accessibilityIdentifier("add-toolbar")
                    }
                }
            }
            .environment(\.editMode, $editMode)
        }
        .tint(Theme.accent)
        .sheet(item: $editing) { mode in NameSheet(mode: mode, store: store) }
        .fullScreenCover(item: $restoring) { form in
            EditRowView(category: form.category, row: form.row, context: context, draft: form.changes)
        }
        .sheet(item: $deleting) { c in
            DeleteCategorySheet(name: c.name, rowCount: store.rowCount(c)) { store.softDelete(c) }
        }
        .task {
            #if DEBUG   // categories made by test builds before columns existed; no released app has any
            for c in store.active() { ColumnStore(context: context).ensureNameColumn(c) }
            #endif
            if CommandLine.arguments.contains("-selftest") { SelfTest.run(store) }
            if CommandLine.arguments.contains("-uitest") && store.active().isEmpty { UITestSeed.run(store) }
            restoreDraft()
        }
    }

    /// A row that is gone meanwhile comes back as a new one, so the text is not lost.
    private func restoreDraft() {
        guard let draft = DraftStore().load(),
              let category = store.active().first(where: { $0.id == draft.categoryID }) else { return }
        let row = RowStore(context: context).active(category).first { $0.id == draft.rowID }
        restoring = RestoredForm(category: category, row: row, changes: draft.changes)
    }

    private var emptyState: some View {
        ScrollView { VStack(spacing: 16) {
            Image(systemName: "folder.badge.plus").font(.system(size: 48)).foregroundStyle(Theme.accent)
            Text("No categories yet").font(.title3.weight(.semibold))
            Text("A category is a list, for example illnesses or medicines.")
                .multilineTextAlignment(.center).foregroundStyle(.secondary)
            Button("Add category") { editing = .add }
                .buttonStyle(PrimaryButtonStyle()).padding(.horizontal, 48)
                .accessibilityIdentifier("add-empty")
        }
        .padding(24).frame(maxWidth: .infinity) }
        .scrollBounceBehavior(.basedOnSize)
    }

    private var list: some View {
        List {
            ForEach(categories) { c in
                NavigationLink { RowsView(category: c) } label: {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(c.name).font(.body)
                        let n = store.rowCount(c)
                        Text(n == 1 ? "1 row" : "\(n) rows").font(.subheadline).foregroundStyle(.secondary)
                    }
                    .padding(.vertical, 4)
                }
                .accessibilityIdentifier("cat-\(c.name)")
                .accessibilityAction(named: "Rename") { editing = .rename(c) }
                .accessibilityAction(named: "Delete category") { deleting = c }
                .swipeActions(edge: .trailing) {
                    Button { deleting = c } label: { Label("Delete category", systemImage: "trash") }.tint(Theme.fill)
                    Button { editing = .rename(c) } label: { Label("Rename", systemImage: "pencil") }.tint(.gray)
                }
                .contextMenu {
                    Button { editing = .rename(c) } label: { Label("Rename", systemImage: "pencil") }
                    Button { deleting = c } label: { Label("Delete category", systemImage: "trash") }
                }
            }
            .onMove { store.move(from: $0, to: $1) }
        }
        .accessibilityIdentifier("category-list")
    }
}

/// Add or rename. The message sits beside the field (F1.2, F1.3).
struct NameSheet: View {
    enum Mode: Identifiable {
        case add, rename(Category)
        var id: String { switch self { case .add: "add"; case .rename(let c): c.id.uuidString } }
    }
    let mode: Mode
    let store: CategoryStore
    @Environment(\.dismiss) private var dismiss
    @State private var text = ""
    @State private var problem: NameProblem?
    @FocusState private var focused: Bool

    private var title: String { if case .add = mode { "New category" } else { "Rename category" } }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Name", text: $text)
                        .focused($focused).submitLabel(.done).onSubmit(save)
                        .accessibilityIdentifier("name-field")
                        .onChange(of: text) { problem = nil }
                } footer: {
                    if let problem {
                        Label(problem.message, systemImage: "exclamationmark.circle.fill")
                            .foregroundStyle(Theme.accent).font(.subheadline)
                            .accessibilityIdentifier("name-problem")
                    }
                }
            }
            .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Save", action: save).accessibilityIdentifier("name-save") }
            }
        }
        .presentationDetents([.medium])
        .onAppear { if case .rename(let c) = mode { text = c.name }; focused = true }
    }

    private func save() {
        do {
            switch mode {
            case .add: try store.add(name: text)
            case .rename(let c): try store.rename(c, to: text)
            }
            dismiss()
        } catch {
            problem = error
            AccessibilityNotification.Announcement(error.message).post()
        }
    }
}

/// Asks first, names the category and its rows, and says exactly what the button does (F1.7).
struct DeleteCategorySheet: View {
    let name: String
    let rowCount: Int
    let confirm: () -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        // Scrolls at the largest text size, so the name, the row count and the button words are never cut (F1.7).
        ScrollView {
            VStack(spacing: 16) {
                Text("Delete \(name)?").font(.title3.weight(.semibold)).multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("delete-title")
                Text(rowCount == 0 ? "This category has no rows."
                     : "This also deletes its \(rowCount == 1 ? "1 row" : "\(rowCount) rows").")
                    .multilineTextAlignment(.center).foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("delete-message")
                Button { confirm(); dismiss() } label: { Label("Delete category", systemImage: "trash").fixedSize(horizontal: false, vertical: true) }
                    .buttonStyle(DeleteButtonStyle()).accessibilityIdentifier("delete-confirm")
                Button("Cancel") { dismiss() }.buttonStyle(SecondaryButtonStyle()).accessibilityIdentifier("delete-cancel")
            }
            .padding(24)
        }
        .presentationDetents([.medium, .large])
    }
}
