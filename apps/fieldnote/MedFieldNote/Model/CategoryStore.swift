import Foundation
import SwiftData
import FieldNoteCore

/// The only door to categories (F1). Deleting stamps a date; nothing is removed (decision M4, Recently deleted is F7).
@MainActor struct CategoryStore {
    let context: ModelContext

    func active() -> [Category] {
        let all = (try? context.fetch(FetchDescriptor<Category>(sortBy: [SortDescriptor(\.sortOrder)]))) ?? []
        return all.filter { $0.deletedAt == nil }
    }

    @discardableResult
    func add(name raw: String) throws(NameProblem) -> Category {
        let name = try checkCategoryName(raw, existing: active().map(\.name)).get()
        let c = Category(name: name, sortOrder: (active().map(\.sortOrder).max() ?? -1) + 1)
        context.insert(c)
        ColumnStore(context: context).ensureNameColumn(c)   // F2.1: one column, Name
        try? context.save()
        return c
    }

    /// Rename keeps every column and row: only the name changes (F1.4).
    func rename(_ c: Category, to raw: String) throws(NameProblem) {
        let others = active().filter { $0.id != c.id }.map(\.name)
        c.name = try checkCategoryName(raw, existing: others).get()
        try? context.save()
    }

    func softDelete(_ c: Category) {
        c.deletedAt = Date()
        renumber(active())
        try? context.save()
    }

    /// Moves like SwiftUI's onMove and writes the new order into sortOrder (F1.5).
    func move(from source: IndexSet, to destination: Int) {
        var list = active()
        list.move(fromOffsets: source, toOffset: destination)
        renumber(list)
        try? context.save()
    }

    /// Rows that are not deleted (F1.6).
    func rowCount(_ c: Category) -> Int { (c.rows ?? []).filter { $0.deletedAt == nil }.count }

    private func renumber(_ list: [Category]) { for (i, c) in list.enumerated() { c.sortOrder = i } }
}
