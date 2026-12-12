import SwiftUI
import SwiftData
import FieldNoteCore

/// F1: the first screen. Her categories; add, rename, reorder, delete. F6: one search over all of them.
struct CategoriesView: View {
    @Environment(\.modelContext) private var context
    @Query(filter: #Predicate<Category> { $0.deletedAt == nil }, sort: \Category.sortOrder) private var categories: [Category]
    @State private var editing: NameSheet.Mode?
    @State private var deleting: Category?
    @State private var editMode: EditMode = .inactive
    @State private var restoring: RestoredForm?
    @Environment(\.dynamicTypeSize) private var textSize
    @State private var text = ""
    @State private var scope: Scope = .names   // every new search starts on Names (F6.2)
    @State private var searching = false
    @State private var opened: Opened?
    /// Every row of every category, read when a search starts and again on coming back, not at every key press.
    @State private var index: SearchIndex?

    private struct Opened: Hashable { let category: Category; let row: Row }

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
            .navigationDestination(item: $opened) {
                CardView(category: $0.category, row: $0.row)
                    .autocorrectionDisabled(false).textInputAutocapitalization(nil)   // only the search bar has these off
            }
            .onAppear { if index != nil { reload() } }   // back from a card: an edit shows in the results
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

    private func reload() {
        index = SearchIndex.build(categories, context: context)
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

    /// Her categories, or the results while something is typed in the search bar (F6.5).
    private var list: some View {
        let typed = !searchKey(text).isEmpty
        let hits = typed ? search(index?.rows ?? [], text: text, scope: scope) : []
        let nothing = typed && index != nil && hits.isEmpty
        // At the large text sizes there is no room for both above the keyboard, and the button does what the switch does.
        let showSwitch = (searching || typed) && !(nothing && scope == .names && textSize.isAccessibilitySize)
        // One list for every state: swapping one scrolling view for another lost the title after a search (MD9-B20).
        return ScrollViewReader { proxy in
            List {
                if !typed {
                    categoryRows
                } else if nothing {
                    NoMatch(text: text, scope: $scope)
                        .listRowSeparator(.hidden).listRowBackground(Color.clear)
                } else {
                    ForEach(hits, id: \.id) { hit in
                        if let line = index?.lines[hit.id] {
                            resultButton(line, matched: index?.matchedColumn(hit))
                        }
                    }
                }
            }
            .accessibilityIdentifier("category-list")
            // The results start 8 pt under the switch, not under a second margin of their own.
            .contentMargins(.top, showSwitch ? 0 : nil, for: .scrollContent)
            .scrollDismissesKeyboard(.immediately)
            // A fresh list when a search opens or closes, so both start at the top with the title in place (MD9-B20).
            .id(searching)
            // A new search starts at the top, where the best matches are. Only while searching (MD9-B20).
            .onChange(of: text) { if searching, typed, let first = hits.first { proxy.scrollTo(first.id, anchor: .top) } }
            .onChange(of: scope) { if searching, typed, let first = hits.first { proxy.scrollTo(first.id, anchor: .top) } }
        }
        // Stays at the top while the results scroll under it.
        .safeAreaInset(edge: .top, spacing: 0) {
            if showSwitch {
                ScopeSwitch(scope: $scope)
                    .padding(.horizontal, 16).padding(.vertical, 8)
                    .background(Color(.systemGroupedBackground))
            }
        }
        .searchable(text: $text, isPresented: $searching,
                    placement: .navigationBarDrawer(displayMode: .always),
                    prompt: scope == .names ? "Search all categories" : "Search all columns")
        .autocorrectionDisabled()                 // a drug name must not be "corrected"
        .textInputAutocapitalization(.never)
        // A category deleted while the search is open takes its rows out of the results (MD9-B31).
        .onChange(of: categories.map(\.id)) { if index != nil { reload() } }
        .onChange(of: searching) {
            if searching {
                if text.isEmpty { scope = .names }
                editMode = .inactive
                reload()
            } else if text.isEmpty {
                index = nil
                scope = .names
            }
        }
    }

    private var categoryRows: some View {
        ForEach(categories) { c in
            NavigationLink {
                RowsView(category: c)
                    .autocorrectionDisabled(false).textInputAutocapitalization(nil)
            } label: {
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

    private func resultButton(_ line: SearchLine, matched: String?) -> some View {
        Button { opened = Opened(category: line.category, row: line.row) } label: {
            RowLines(line: line, matched: matched, showsCategory: true)
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("result-\(line.category.name)-\(line.name)")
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
