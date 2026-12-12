import Foundation
import SwiftData
import FieldNoteCore

/// The only door to columns (F2). The first column is the name column: renamed only, never moved or deleted.
/// Deleting stamps a date; the text in the column's cells stays, so a restore brings it back (F2.4).
@MainActor struct ColumnStore {
    let context: ModelContext

    /// Columns that are not deleted, name column first. Every screen and the export use this order (F2.2).
    func active(_ c: Category) -> [Column] {
        (c.columns ?? []).filter { $0.deletedAt == nil }
            .sorted { ($0.isName ? 0 : 1, $0.sortOrder, $0.name) < ($1.isName ? 0 : 1, $1.sortOrder, $1.name) }
    }

    @discardableResult
    func add(_ raw: String, to c: Category) throws(NameProblem) -> Column {
        let list = active(c)
        let name = try checkColumnName(raw, existing: list.map(\.name)).get()
        let col = Column(name: name, sortOrder: (list.map(\.sortOrder).max() ?? -1) + 1)
        context.insert(col)
        col.category = c
        try? context.save()
        return col
    }

    func rename(_ col: Column, to raw: String) throws(NameProblem) {
        let others = col.category.map { active($0).filter { $0.id != col.id }.map(\.name) } ?? []
        col.name = try checkColumnName(raw, existing: others).get()
        try? context.save()
    }

    /// Moves like SwiftUI's onMove. The name column cannot be moved, and nothing can go above it.
    func move(in c: Category, from source: IndexSet, to destination: Int) {
        var list = active(c)
        if source.contains(where: { list[$0].isName }) { return }
        list.move(fromOffsets: source, toOffset: max(destination, 1))
        renumber(list)
        try? context.save()
    }

    func softDelete(_ col: Column) {
        guard !col.isName else { return }
        // Its old sortOrder is kept, so a restore can put it back where it was.
        col.deletedAt = Date()
        try? context.save()
    }

    /// Back where it was, with its text. A name taken meanwhile gets " (2)".
    func restore(_ col: Column) {
        guard let c = col.category, col.deletedAt != nil else { return }
        var list = active(c)
        var name = col.name, n = 2
        while list.contains(where: { normalize($0.name) == normalize(name) }) { name = "\(col.name) (\(n))"; n += 1 }
        col.name = name
        col.deletedAt = nil
        let place = list.firstIndex { !$0.isName && $0.sortOrder >= col.sortOrder } ?? list.count
        list.insert(col, at: place)
        renumber(list)
        try? context.save()
    }

    /// For the delete question (F2.3): rows of the category that have something written in this column.
    func rowsWithText(_ col: Column) -> (withText: Int, total: Int) {
        let rows = (col.category?.rows ?? []).filter { $0.deletedAt == nil }
        let filled = rows.filter { !text(of: col, in: $0).trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
        return (filled.count, rows.count)
    }

    func text(of col: Column, in row: Row) -> String {
        (row.cells ?? []).first { $0.column?.id == col.id }?.text ?? ""
    }

    /// The column shown as the one line under each name, or nil for none (F2.5). A deleted column counts as none.
    func preview(_ c: Category) -> Column? {
        active(c).first { !$0.isName && $0.id == c.previewColumnID }
    }

    func setPreview(_ col: Column?, in c: Category) {
        c.previewColumnID = col?.isName == true ? nil : col?.id
        try? context.save()
    }

    /// The preview text on one line; empty when there is none.
    func previewLine(of row: Row, preview col: Column?) -> String {
        guard let col else { return "" }
        return text(of: col, in: row).split(whereSeparator: \.isNewline).joined(separator: " ")
            .trimmingCharacters(in: .whitespaces)
    }

    /// F2.1: every category has a name column.
    func ensureNameColumn(_ c: Category) {
        if (c.columns ?? []).contains(where: \.isName) { return }
        let col = Column(name: "Name", sortOrder: 0, isName: true)
        context.insert(col)
        col.category = c
        try? context.save()
    }

    private func renumber(_ list: [Column]) { for (i, col) in list.enumerated() { col.sortOrder = i } }
}
