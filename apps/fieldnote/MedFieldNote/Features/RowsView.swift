import SwiftUI
import SwiftData
import FieldNoteCore

/// The screen of one category: search (F4) above the list of rows; tap one to read it on its card (F5).
struct RowsView: View {
    let category: Category
    @Environment(\.modelContext) private var context
    @Environment(\.dynamicTypeSize) private var textSize
    @State private var text = ""
    @State private var scope: Scope = .names   // every time a category is opened (F4.3)
    @State private var searching = false
    @State private var recents: [String] = []
    @State private var editing: Target?   // only a new row; a row is edited from its card
    @State private var opened: Row?
    /// Read once when the screen appears and after an edit, not at every key press (F4.10).
    @State private var index: SearchIndex?

    /// The form for a new row.
    private struct Target: Identifiable { let id = UUID() }
    private var recentStore: RecentSearches { RecentSearches() }

    var body: some View {
        Group {
            if let index {
                if index.rows.isEmpty { emptyState } else { searchableList(index) }
            } else {
                Color.clear
            }
        }
        .navigationTitle(category.name)
        .onAppear(perform: reload)
        .fullScreenCover(item: $editing, onDismiss: reload) { _ in
            EditRowView(category: category, row: nil, context: context)
        }
        .navigationDestination(item: $opened) { CardView(category: category, row: $0) }
        .toolbar {
            if index?.rows.isEmpty == false {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Add row", systemImage: "plus") { editing = Target() }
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

    private func reload() {
        index = SearchIndex.build([category], context: context)
        recents = recentStore.list(category.id)
    }

    private func searchableList(_ index: SearchIndex) -> some View {
        let typed = !searchKey(text).isEmpty
        let showRecents = searching && !typed && !recents.isEmpty
        let hits = showRecents ? [] : search(index.rows, text: text, scope: scope)
        let nothing = typed && !showRecents && hits.isEmpty
        // At the large text sizes there is no room for both above the keyboard, and the button does what the switch does.
        let showSwitch = !(nothing && scope == .names && textSize.isAccessibilitySize)
        // One list for every state: swapping one scrolling view for another lost the title after a search (MD9-B20).
        return ScrollViewReader { proxy in
            List {
                Section {
                    if showRecents {
                        ForEach(recents, id: \.self, content: recentButton)
                    } else if nothing {
                        NoMatch(text: text, scope: $scope).listRowSeparator(.hidden)
                    } else {
                        ForEach(hits, id: \.id) { hit in
                            if let line = index.lines[hit.id] {
                                rowButton(line, matched: index.matchedColumn(hit))
                            }
                        }
                    }
                } header: {
                    // A header stays at the top while the rows scroll under it.
                    if showRecents {
                        recentHeader
                    } else if showSwitch {
                        ScopeSwitch(scope: $scope).padding(.vertical, 8).textCase(nil)
                            .listRowInsets(EdgeInsets(top: 0, leading: 16, bottom: 0, trailing: 16))
                    }
                }
            }
            .listStyle(.plain)
            .scrollDismissesKeyboard(.immediately)
            // A fresh list when a search opens or closes, so both start at the top with the title in place.
            // Scrolling back by hand hid the title on long lists (MD9-B20).
            .id(searching)
            // A new search starts at the top, where the best matches are. Only while searching: the same jump
            // on a closed search pushes the title off the screen (MD9-B20).
            .onChange(of: text) { if searching, typed, let first = hits.first { proxy.scrollTo(first.id, anchor: .top) } }
            .onChange(of: scope) { if searching, typed, let first = hits.first { proxy.scrollTo(first.id, anchor: .top) } }
        }
        .searchable(text: $text, isPresented: $searching,
                    placement: .navigationBarDrawer(displayMode: .always),
                    prompt: scope == .names ? "Search names" : "Search all columns")
        .autocorrectionDisabled()                 // a drug name must not be "corrected"
        .textInputAutocapitalization(.never)
        .onSubmit(of: .search) { remember(found: !hits.isEmpty) }
    }

    /// A search is remembered when she presses Search or opens a result, not at every letter.
    private func remember(found: Bool) {
        guard found else { return }
        recentStore.add(text, to: category.id)
        recents = recentStore.list(category.id)
    }

    private func rowButton(_ line: SearchLine, matched: String?) -> some View {
        Button {
            remember(found: true)
            opened = line.row
        } label: {
            RowLines(line: line, matched: matched)
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("row-\(line.name)")
    }

    private var recentHeader: some View {
        HStack {
            Text("Recent").font(.headline).foregroundStyle(Color.primary)
            Spacer()
            Button("Clear") { recentStore.clear(category.id); recents = [] }
                .font(.body).frame(minWidth: 44, minHeight: 44)
                .accessibilityIdentifier("recent-clear")
        }
        .textCase(nil)
    }

    private func recentButton(_ term: String) -> some View {
        Button { text = term } label: {
            Label { Text(term).foregroundStyle(.primary).lineLimit(1) } icon: {
                Image(systemName: "clock").foregroundStyle(Theme.muted)
            }
            .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("recent-\(term)")
    }

    private var emptyState: some View {
        ScrollView { VStack(spacing: 16) {
            Image(systemName: "square.and.pencil").font(.system(size: 48)).foregroundStyle(Theme.accent)
                .accessibilityHidden(true)
            Text("No rows yet").font(.title3.weight(.semibold))
            Button("Add row") { editing = Target() }
                .buttonStyle(PrimaryButtonStyle()).padding(.horizontal, 48)
                .accessibilityIdentifier("add-row-empty")
        }
        .padding(24).frame(maxWidth: .infinity) }
        .scrollBounceBehavior(.basedOnSize)
    }
}
