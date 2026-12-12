import XCTest
import SwiftData
@testable import MedFieldNote
import FieldNoteCore

@MainActor final class ColumnStoreTests: XCTestCase {
    var categories: CategoryStore!
    var store: ColumnStore!
    var keep: ModelContainer?

    override func setUp() async throws {
        let schema = Schema([MedFieldNote.Category.self, MedFieldNote.Column.self, MedFieldNote.Row.self, MedFieldNote.Cell.self])
        let container = try ModelContainer(for: schema, configurations: ModelConfiguration(schema: schema, isStoredInMemoryOnly: true, cloudKitDatabase: .none))
        let context = ModelContext(container)
        categories = CategoryStore(context: context); store = ColumnStore(context: context)
        keep = container
    }

    private func names(_ c: MedFieldNote.Category) -> [String] { store.active(c).map(\.name) }

    private func category(_ columns: String...) throws -> MedFieldNote.Category {
        let c = try categories.add(name: "Pain")
        for n in columns { try store.add(n, to: c) }
        return c
    }

    private func addRow(_ c: MedFieldNote.Category, _ texts: [String]) -> MedFieldNote.Row {
        let r = MedFieldNote.Row(); store.context.insert(r); r.category = c
        for (col, t) in zip(store.active(c), texts) {
            let cell = MedFieldNote.Cell(text: t); store.context.insert(cell); cell.row = r; cell.column = col
        }
        try? store.context.save()
        return r
    }

    // F2.1
    func testNewCategoryHasOneNameColumn() throws {
        let c = try category()
        XCTAssertEqual(names(c), ["Name"]); XCTAssertTrue(store.active(c)[0].isName)
        store.ensureNameColumn(c); XCTAssertEqual(c.columns?.count, 1)
    }
    func testNameColumnRenameOnly() throws {
        let c = try category("Dosage", "Route"); let name = store.active(c)[0]
        try store.rename(name, to: "Drug")
        XCTAssertEqual(names(c), ["Drug", "Dosage", "Route"])
        store.softDelete(name); XCTAssertNil(name.deletedAt)
        store.move(in: c, from: IndexSet(integer: 0), to: 3)
        XCTAssertEqual(names(c), ["Drug", "Dosage", "Route"])
    }
    // F2.2
    func testAddRenameReorder() throws {
        let c = try category("Dosage", "Route", "Side effect")
        try store.rename(store.active(c)[2], to: "Way")
        XCTAssertEqual(names(c), ["Name", "Dosage", "Way", "Side effect"])
        store.move(in: c, from: IndexSet(integer: 3), to: 0)     // a destination above Name is stored as second (on screen iPhone refuses the drop)
        XCTAssertEqual(names(c), ["Name", "Side effect", "Dosage", "Way"])
        store.move(in: c, from: IndexSet(integer: 1), to: 4)
        XCTAssertEqual(names(c), ["Name", "Dosage", "Way", "Side effect"])
        XCTAssertEqual(store.active(c).map(\.sortOrder), [0, 1, 2, 3])
    }
    func testEmptyDuplicateAndLongColumnNamesRefused() throws {
        let c = try category("Dosage", "Route")
        XCTAssertThrowsError(try store.add("  ", to: c)) { XCTAssertEqual($0 as? NameProblem, .empty) }
        XCTAssertThrowsError(try store.add("dosage", to: c)) { XCTAssertEqual($0 as? NameProblem, .duplicate) }
        XCTAssertThrowsError(try store.add("name", to: c)) { XCTAssertEqual($0 as? NameProblem, .duplicate) }
        XCTAssertThrowsError(try store.rename(store.active(c)[2], to: "DOSAGE")) { XCTAssertEqual($0 as? NameProblem, .duplicate) }
        XCTAssertThrowsError(try store.add(String(repeating: "x", count: 101), to: c)) { XCTAssertEqual($0 as? NameProblem, .tooLong) }
        try store.rename(store.active(c)[1], to: "dosage")   // case change of itself
        XCTAssertEqual(names(c), ["Name", "dosage", "Route"])
        let other = try categories.add(name: "Other"); XCTAssertNoThrow(try store.add("Route", to: other))
    }
    // F2.3 data side
    func testRowsWithTextCount() throws {
        let c = try category("Route")
        XCTAssertEqual(store.rowsWithText(store.active(c)[1]).total, 0)
        _ = addRow(c, ["a", "oral"]); _ = addRow(c, ["b", "  \n "]); _ = addRow(c, ["c"])
        let gone = addRow(c, ["d", "iv"]); gone.deletedAt = Date()
        let count = store.rowsWithText(store.active(c)[1])
        XCTAssertEqual(count.withText, 1); XCTAssertEqual(count.total, 3)
    }
    // F2.4 data side (the Recently deleted screen is F7)
    func testDeleteAndRestoreBringsBackPlaceAndText() throws {
        let c = try category("Dosage", "Route", "Side effect")
        let row = addRow(c, ["a", "d1", "line 1\nline 2", "e1"])
        let route = store.active(c)[2]
        store.softDelete(route)
        XCTAssertEqual(names(c), ["Name", "Dosage", "Side effect"]); XCTAssertNotNil(route.deletedAt)
        XCTAssertEqual(store.text(of: route, in: row), "line 1\nline 2")
        store.restore(route)
        XCTAssertEqual(names(c), ["Name", "Dosage", "Route", "Side effect"])
        XCTAssertEqual(store.text(of: route, in: row), "line 1\nline 2")
    }
    func testRestoreWhenNameTakenMeanwhile() throws {
        let c = try category("Route"); let route = store.active(c)[1]
        store.softDelete(route); try store.add("route", to: c)
        store.restore(route)
        XCTAssertEqual(Set(names(c)), ["Name", "route", "Route (2)"])
    }
    // F2.5
    func testPreviewColumn() throws {
        let c = try category("Dosage", "Route")
        XCTAssertNil(store.preview(c), "a new category starts with none")
        let dosage = store.active(c)[1]
        store.setPreview(dosage, in: c); XCTAssertEqual(store.preview(c)?.name, "Dosage")
        let row = addRow(c, ["a", "1 g\n\nthen 500 mg", "oral"])
        XCTAssertEqual(store.previewLine(of: row, preview: store.preview(c)), "1 g then 500 mg")
        store.softDelete(dosage); XCTAssertNil(store.preview(c))
        store.restore(dosage); XCTAssertEqual(store.preview(c)?.name, "Dosage")
        store.setPreview(store.active(c)[0], in: c); XCTAssertNil(store.preview(c), "the name column cannot be the preview")
        store.setPreview(nil, in: c); XCTAssertEqual(store.previewLine(of: row, preview: store.preview(c)), "")
    }
}
