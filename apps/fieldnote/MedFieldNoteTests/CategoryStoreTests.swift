import XCTest
import SwiftData
@testable import MedFieldNote
import FieldNoteCore

@MainActor final class CategoryStoreTests: XCTestCase {
    var store: CategoryStore!

    override func setUp() async throws {
        let schema = Schema([MedFieldNote.Category.self, MedFieldNote.Column.self, MedFieldNote.Row.self, MedFieldNote.Cell.self])
        let container = try ModelContainer(for: schema, configurations: ModelConfiguration(schema: schema, isStoredInMemoryOnly: true, cloudKitDatabase: .none))
        store = CategoryStore(context: ModelContext(container))
        keep = container
    }
    var keep: ModelContainer?

    func addRows(_ c: MedFieldNote.Category, _ n: Int) {
        let col = c.columns!.first { $0.isName }!
        for i in 0..<n {
            let r = Row(); store.context.insert(r); r.category = c
            let cell = Cell(text: "Row \(i)"); store.context.insert(cell); cell.row = r; cell.column = col
        }
        try? store.context.save()
    }

    // F1.2
    func testAddAndEmptyRefused() throws {
        _ = try store.add(name: "Pain")
        XCTAssertEqual(store.active().map(\.name), ["Pain"])
        XCTAssertThrowsError(try store.add(name: "   ")) { XCTAssertEqual($0 as? NameProblem, .empty) }
        XCTAssertEqual(store.active().count, 1)
    }
    // F1.3
    func testDuplicateRefusedOnAddAndRename() throws {
        let a = try store.add(name: "Pain"); _ = try store.add(name: "Infections")
        XCTAssertThrowsError(try store.add(name: "pain")) { XCTAssertEqual($0 as? NameProblem, .duplicate) }
        XCTAssertThrowsError(try store.rename(a, to: "INFECTIONS")) { XCTAssertEqual($0 as? NameProblem, .duplicate) }
        XCTAssertEqual(a.name, "Pain")
        try store.rename(a, to: "Pain")   // its own name is not a duplicate
        try store.rename(a, to: "pain")   // case change of itself is allowed
        XCTAssertEqual(a.name, "pain")
    }
    func testDeletedNameCanBeUsedAgain() throws {
        let a = try store.add(name: "Pain"); store.softDelete(a)
        XCTAssertNoThrow(try store.add(name: "Pain"))
    }
    // F1.4
    func testRenameKeepsColumnsAndRows() throws {
        let c = try store.add(name: "Old"); addRows(c, 4)
        try store.rename(c, to: "New")
        XCTAssertEqual(c.name, "New"); XCTAssertEqual(store.rowCount(c), 4); XCTAssertEqual(c.columns?.count, 1)
        XCTAssertEqual(c.rows?.flatMap { $0.cells ?? [] }.count, 4)
    }
    // F1.5 (order logic; the relaunch is in the screen tests and on a real device)
    func testMoveWritesOrder() throws {
        for n in ["A", "B", "C", "D"] { _ = try store.add(name: n) }
        store.move(from: IndexSet(integer: 3), to: 0)   // D to the top
        XCTAssertEqual(store.active().map(\.name), ["D", "A", "B", "C"])
        store.move(from: IndexSet(integer: 0), to: 4)   // D to the end
        XCTAssertEqual(store.active().map(\.name), ["A", "B", "C", "D"])
        XCTAssertEqual(store.active().map(\.sortOrder), [0, 1, 2, 3])
    }
    func testNewCategoryGoesToTheEnd() throws {
        _ = try store.add(name: "A"); let b = try store.add(name: "B"); store.softDelete(b)
        let c = try store.add(name: "C")
        XCTAssertEqual(store.active().map(\.name), ["A", "C"]); XCTAssertEqual(c.sortOrder, 1)
    }
    // F1.6
    func testRowCountAfterAddsAndDeletes() throws {
        let c = try store.add(name: "Pain")
        XCTAssertEqual(store.rowCount(c), 0)
        addRows(c, 3); XCTAssertEqual(store.rowCount(c), 3)
        c.rows?.first?.deletedAt = Date(); XCTAssertEqual(store.rowCount(c), 2)
        let r = Row(); store.context.insert(r); r.category = c; XCTAssertEqual(store.rowCount(c), 3)
    }
    // F1.7 data side: delete stamps a date, keeps everything
    func testDeleteKeepsData() throws {
        let c = try store.add(name: "Pain"); addRows(c, 2)
        store.softDelete(c)
        XCTAssertTrue(store.active().isEmpty); XCTAssertNotNil(c.deletedAt); XCTAssertEqual(c.rows?.count, 2)
    }
}
