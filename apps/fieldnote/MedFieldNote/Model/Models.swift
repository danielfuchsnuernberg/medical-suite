import Foundation
import SwiftData

// CloudKit-compatible: no unique rules, every property has a default, every relationship is optional with an inverse.
// One record per cell, so two devices editing different columns of one row both survive.

@Model final class Category {
    var id: UUID = UUID()
    var name: String = ""
    var sortOrder: Int = 0
    var previewColumnID: UUID? = nil   // the line under each name (F2.5); nil = none
    var deletedAt: Date? = nil
    @Relationship(deleteRule: .cascade, inverse: \Column.category) var columns: [Column]? = []
    @Relationship(deleteRule: .cascade, inverse: \Row.category) var rows: [Row]? = []
    init(name: String, sortOrder: Int = 0) { self.name = name; self.sortOrder = sortOrder }
}

@Model final class Column {
    var id: UUID = UUID()
    var name: String = ""
    var sortOrder: Int = 0
    var isName: Bool = false
    var deletedAt: Date? = nil
    var category: Category? = nil
    @Relationship(deleteRule: .cascade, inverse: \Cell.column) var cells: [Cell]? = []
    init(name: String, sortOrder: Int, isName: Bool = false) { self.name = name; self.sortOrder = sortOrder; self.isName = isName }
}

@Model final class Row {
    var id: UUID = UUID()
    var lastEdited: Date = Date()
    var deletedAt: Date? = nil
    var category: Category? = nil
    @Relationship(deleteRule: .cascade, inverse: \Cell.row) var cells: [Cell]? = []
    init() {}
}

@Model final class Cell {
    var id: UUID = UUID()
    var text: String = ""
    var row: Row? = nil
    var column: Column? = nil
    init(text: String) { self.text = text }
}
