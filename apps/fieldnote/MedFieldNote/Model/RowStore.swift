import Foundation
import SwiftData
import FieldNoteCore

enum RowProblem: Error, Equatable {
    case noName, notSaved

    /// The words shown in the form.
    var message: String {
        switch self {
        case .noName: NameProblem.empty.message
        case .notSaved: "Could not save. Your text is still here."
        }
    }
}

/// The only door to rows (F3). Text is stored exactly as typed. Two rows may have the same name (F3.5).
/// Deleting stamps a date; nothing is removed (Recently deleted is F7).
@MainActor struct RowStore {
    let context: ModelContext

    private var columns: ColumnStore { ColumnStore(context: context) }

    func active(_ c: Category) -> [Row] { (c.rows ?? []).filter { $0.deletedAt == nil } }

    /// What the form starts with: the text of every column that is not deleted. A new row starts empty.
    func texts(of row: Row?, in c: Category) -> [UUID: String] {
        Dictionary(columns.active(c).map { col in (col.id, row.map { columns.text(of: col, in: $0) } ?? "") },
                   uniquingKeysWith: { first, _ in first })
    }

    /// Writes only the columns given in `changes`, so a column edited on another device meanwhile is left alone.
    /// The cells of deleted columns are never touched (F2.4). Needs a name (F3.1); sets the date (F3.6).
    @discardableResult
    func save(_ row: Row?, in c: Category, changes: [UUID: String], now: Date = Date()) throws(RowProblem) -> Row {
        let list = columns.active(c)
        guard let name = list.first(where: \.isName) else { throw .notSaved }
        let newName = changes[name.id] ?? row.map { columns.text(of: name, in: $0) } ?? ""
        if newName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { throw .noName }

        let target: Row
        if let row { target = row } else {
            target = Row()
            context.insert(target)
            target.category = c
        }
        for col in list {
            guard let text = changes[col.id] else { continue }
            if let cell = (target.cells ?? []).first(where: { $0.column?.id == col.id }) {
                cell.text = text
            } else if !text.isEmpty {
                let cell = Cell(text: text)
                context.insert(cell)
                cell.row = target
                cell.column = col
            }
        }
        target.lastEdited = now
        do { try context.save() } catch {
            context.rollback()
            throw .notSaved
        }
        return target
    }

    func softDelete(_ row: Row) {
        row.deletedAt = Date()
        try? context.save()
    }

    /// The category as it is exported: columns in screen order, one line of texts per row (F3.2; the file is F9).
    func table(_ c: Category) -> CSVTable {
        let list = columns.active(c)
        return CSVTable(header: list.map(\.name),
                        rows: active(c).map { row in list.map { columns.text(of: $0, in: row) } })
    }
}
