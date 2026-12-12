import XCTest
import SwiftData
@testable import MedFieldNote
import FieldNoteCore

/// F3, proof tag U. Test data is made up.
@MainActor final class RowStoreTests: XCTestCase {
    var container: ModelContainer!
    var categories: CategoryStore!
    var columns: ColumnStore!
    var store: RowStore!

    override func setUp() async throws {
        let schema = Schema([MedFieldNote.Category.self, MedFieldNote.Column.self, MedFieldNote.Row.self, MedFieldNote.Cell.self])
        container = try ModelContainer(for: schema, configurations: ModelConfiguration(schema: schema, isStoredInMemoryOnly: true, cloudKitDatabase: .none))
        let context = ModelContext(container)
        categories = CategoryStore(context: context); columns = ColumnStore(context: context); store = RowStore(context: context)
    }

    private func category() throws -> (MedFieldNote.Category, UUID, UUID) {
        let c = try categories.add(name: "Pain")
        let dose = try columns.add("Dosage", to: c)
        return (c, columns.active(c)[0].id, dose.id)
    }

    // F3.1
    func testNameIsNeededEverythingElseOptional() throws {
        let (c, name, dose) = try category()
        for bad in [[:], [name: "  \n "], [dose: "1 g"]] as [[UUID: String]] {
            XCTAssertThrowsError(try store.save(nil, in: c, changes: bad)) { XCTAssertEqual($0 as? RowProblem, .noName) }
        }
        XCTAssertEqual(store.active(c).count, 0)
        let r = try store.save(nil, in: c, changes: [name: "Alpha"])
        XCTAssertEqual(store.table(c).rows, [["Alpha", ""]])
        XCTAssertThrowsError(try store.save(r, in: c, changes: [name: ""]))
        XCTAssertEqual(store.table(c).rows, [["Alpha", ""]], "a refused save changes nothing")
    }

    // F3.2: stored and exported exactly
    func testLongTextWithLineBreaksIsExact() throws {
        let (c, name, dose) = try category()
        let numbered = (1...5).map { "\($0). step \"quoted\", with, commas -- 'single'" }.joined(separator: "\n")
        let long = String(("  lead\n\n" + String(repeating: "abcdefghi\n", count: 1_000)).prefix(9_998)) + " \n"
        XCTAssertEqual(long.count, 10_000)
        try store.save(nil, in: c, changes: [name: "Two\nlines ", dose: long])
        try store.save(nil, in: c, changes: [name: "Numbered", dose: numbered])
        let fresh = ModelContext(container)
        let again = try XCTUnwrap(fresh.fetch(FetchDescriptor<MedFieldNote.Category>()).first)
        let table = RowStore(context: fresh).table(again)
        let byName = Dictionary(uniqueKeysWithValues: table.rows.map { ($0[0], $0[1]) })
        XCTAssertEqual(byName["Two\nlines "]?.unicodeScalars.map(\.value), long.unicodeScalars.map(\.value))
        XCTAssertEqual(byName["Numbered"], numbered)
        XCTAssertEqual(try parseCSV(writeCSV(table)), table)
    }

    // F3.4
    func testDeletedRowIsKeptButNotListed() throws {
        let (c, name, _) = try category()
        let r = try store.save(nil, in: c, changes: [name: "Alpha"])
        store.softDelete(r)
        XCTAssertNotNil(r.deletedAt)
        XCTAssertEqual(store.active(c).count, 0)
        XCTAssertEqual(categories.rowCount(c), 0)
        XCTAssertEqual(c.rows?.count, 1)
        XCTAssertEqual(columns.text(of: columns.active(c)[0], in: r), "Alpha")
    }

    // F3.5
    func testSameNameTwiceIsFine() throws {
        let (c, name, _) = try category()
        try store.save(nil, in: c, changes: [name: "Alpha"])
        try store.save(nil, in: c, changes: [name: "Alpha"])
        XCTAssertEqual(store.active(c).count, 2)
        XCTAssertEqual(categories.rowCount(c), 2)
    }

    // F3.6
    func testSavingSetsTheDate() throws {
        let (c, name, _) = try category()
        let old = Date(timeIntervalSince1970: 0)
        let r = try store.save(nil, in: c, changes: [name: "Alpha"], now: old)
        XCTAssertEqual(r.lastEdited, old)
        try store.save(r, in: c, changes: [:])
        XCTAssertTrue(Calendar.current.isDateInToday(r.lastEdited))
    }

    // Only changed columns are written; a deleted column's text stays (F2.4)
    func testOnlyChangedColumnsAreWritten() throws {
        let (c, name, dose) = try category()
        let r = try store.save(nil, in: c, changes: [name: "Alpha", dose: "1 g"])
        let doseColumn = columns.active(c)[1]
        columns.softDelete(doseColumn)
        try store.save(r, in: c, changes: [name: "Beta", dose: "ignored"])
        XCTAssertEqual(columns.text(of: doseColumn, in: r), "1 g")
        XCTAssertEqual(store.texts(of: r, in: c), [name: "Beta"])
        XCTAssertEqual(r.cells?.count, 2)
    }
}
