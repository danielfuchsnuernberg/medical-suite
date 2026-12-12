import SwiftUI
import SwiftData
import UIKit
import FieldNoteCore

/// F3: add or edit one row, every column as a long text field. Full screen, so it cannot be swiped away:
/// the only ways out are Save, Cancel (which asks when something changed) and Delete row (which asks).
/// What is typed is also kept as a draft until then, in case the app is closed (F3.7).
struct EditRowView: View {
    let category: Category
    let row: Row?
    private let restored: Bool
    private let drafts = DraftStore()
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss

    @State private var texts: [UUID: String]
    private let start: [UUID: String]
    @State private var problem: RowProblem?
    @State private var leaving = false
    @State private var answer: LeaveSheet.Answer?
    @State private var askingDelete = false
    @State private var deleted = false

    /// `draft`: the unsaved text found at the start of the app.
    init(category: Category, row: Row?, context: ModelContext, draft: [UUID: String]? = nil) {
        self.category = category
        self.row = row
        restored = draft != nil
        let start = RowStore(context: context).texts(of: row, in: category)
        self.start = start
        _texts = State(initialValue: start.merging(draft ?? [:]) { _, typed in typed })
    }

    private var store: RowStore { RowStore(context: context) }
    private var columns: [Column] { ColumnStore(context: context).active(category) }
    private var changes: [UUID: String] { changed(texts) }

    private func changed(_ all: [UUID: String]) -> [UUID: String] { all.filter { $0.value != (start[$0.key] ?? "") } }

    /// Called with every keystroke, from the field itself. Watching `texts` instead misses fast typing (MD9-B16).
    private func type(_ text: String, in column: UUID) {
        var all = texts
        all[column] = text
        texts = all
        problem = nil
        drafts.keep(.init(categoryID: category.id, rowID: row?.id, changes: changed(all)))
    }

    private var rowName: String {
        let name = columns.first(where: \.isName).flatMap { start[$0.id] } ?? ""
        return name.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    var body: some View {
        NavigationStack {
            ScrollViewReader { proxy in
                ScrollView {
                    VStack(alignment: .leading, spacing: 24) {
                        if restored {
                            Text("Your unsaved text is back.").font(.subheadline).foregroundStyle(.secondary)
                                .accessibilityIdentifier("row-restored")
                        }
                        ForEach(columns) { col in field(col) }
                        if row != nil {
                            Button { endTyping(); askingDelete = true } label: { deleteRowLabel }
                                .buttonStyle(DeleteButtonStyle())
                                .accessibilityIdentifier("row-delete")
                        }
                    }
                    .padding(16)
                }
                .scrollDismissesKeyboard(.interactively)
                .onChange(of: problem) { _, new in
                    if new != nil, let first = columns.first { proxy.scrollTo(first.id, anchor: .top) }
                }
            }
            .navigationTitle(row == nil ? "New row" : "Edit row").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel", action: cancel).accessibilityIdentifier("row-cancel")
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save", action: save).accessibilityIdentifier("row-save")
                }
            }
            .sheet(isPresented: $leaving, onDismiss: leave) { LeaveSheet { answer = $0 } }
            .sheet(isPresented: $askingDelete, onDismiss: { if deleted { close() } }) {
                DeleteRowSheet(name: rowName) {
                    if let row { store.softDelete(row); drafts.clear(); deleted = true }
                }
            }
        }
        .tint(Theme.accent)
    }

    private func field(_ col: Column) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(col.name).font(.subheadline).foregroundStyle(.secondary).lineLimit(1).truncationMode(.tail)
                .accessibilityHidden(true)   // the field carries the same name
            LongTextField(label: col.name, identifier: "field-\(col.name)",
                          text: Binding(get: { texts[col.id] ?? "" },
                                        set: { type($0, in: col.id) }),
                          focusAtStart: row == nil && col.isName)
                .padding(12)
                .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 10))
            if col.isName, let problem {
                Label(problem.message, systemImage: "exclamationmark.circle.fill")
                    .foregroundStyle(Theme.accent).font(.subheadline)
                    .accessibilityIdentifier("row-problem")
            }
        }
        .id(col.id)
    }

    /// Puts the keyboard away, which also finishes a word the keyboard is still holding.
    private func endTyping() {
        UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
    }

    private func cancel() {
        endTyping()
        if changes.isEmpty { close() } else { leaving = true }
    }

    /// After the question has closed. Swiping it away means "Keep editing".
    private func leave() {
        let chosen = answer
        answer = nil
        switch chosen {
        case .save: save()
        case .discard: close()
        case nil: break
        }
    }

    /// Every way out of the form goes through here: the draft is no longer needed.
    private func close() {
        drafts.clear()
        dismiss()
    }

    private func save() {
        endTyping()
        do {
            try store.save(row, in: category, changes: changes)
            close()
        } catch {
            problem = error
            AccessibilityNotification.Announcement(error.message).post()
        }
    }
}

private var deleteRowLabel: some View {
    HStack(spacing: 8) {
        Image(systemName: "trash").accessibilityHidden(true)
        Text("Delete row").lineLimit(1).minimumScaleFactor(0.4)
    }
    .padding(.horizontal, 8)
}

/// Leaving with changes asks Save / Discard / Keep editing (F3.3).
struct LeaveSheet: View {
    enum Answer { case save, discard }
    let choose: (Answer) -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                Text("Save your changes?").font(.title3.weight(.semibold)).multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("leave-title")
                Button("Save") { choose(.save); dismiss() }
                    .buttonStyle(PrimaryButtonStyle()).accessibilityIdentifier("leave-save")
                Button { choose(.discard); dismiss() } label: {
                    HStack(spacing: 8) {
                        Image(systemName: "trash").accessibilityHidden(true)
                        Text("Discard").lineLimit(1).minimumScaleFactor(0.4)
                    }
                }
                .buttonStyle(DeleteButtonStyle()).accessibilityIdentifier("leave-discard")
                Button("Keep editing") { dismiss() }
                    .buttonStyle(SecondaryButtonStyle()).accessibilityIdentifier("leave-keep")
            }
            .padding(24)
        }
        .presentationDetents([.medium, .large])
    }
}

/// Asks first and names the row (F3.4).
struct DeleteRowSheet: View {
    let name: String
    let confirm: () -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                Text("Delete \(name.isEmpty ? "this row" : name)?").font(.title3.weight(.semibold))
                    .multilineTextAlignment(.center).lineLimit(4).truncationMode(.tail)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("row-delete-title")
                Button { confirm(); dismiss() } label: { deleteRowLabel }
                    .buttonStyle(DeleteButtonStyle()).accessibilityIdentifier("row-delete-confirm")
                Button("Cancel") { dismiss() }.buttonStyle(SecondaryButtonStyle()).accessibilityIdentifier("row-delete-cancel")
            }
            .padding(24)
        }
        .presentationDetents([.medium, .large])
    }
}
