import XCTest
@testable import FieldNoteCore

final class CSVTests: XCTestCase {
    func parse(_ s: String) throws -> CSVTable { try parseCSV(Data(s.utf8)) }

    func testPlain() throws {
        let t = try parse("Name,Dose\nA,1\nB,2\n")
        XCTAssertEqual(t.header, ["Name", "Dose"]); XCTAssertEqual(t.rows, [["A", "1"], ["B", "2"]])
    }
    func testBOMAndCRLFAndCR() throws {
        var d = Data([0xEF, 0xBB, 0xBF]); d.append(Data("Name,Dose\r\nA,1\rB,2".utf8))
        let t = try parseCSV(d)
        XCTAssertEqual(t.header, ["Name", "Dose"]); XCTAssertEqual(t.rows.count, 2)
    }
    func testQuotedCommaQuoteAndNewline() throws {
        let t = try parse("Name,Note\n\"A, B\",\"say \"\"hi\"\"\nline2\"\n")
        XCTAssertEqual(t.rows, [["A, B", "say \"hi\"\nline2"]])
    }
    func testShortAndLongRows() throws {
        let t = try parse("A,B,C\n1\n1,2,3,4\n")
        XCTAssertEqual(t.rows, [["1", "", ""], ["1", "2", "3"]])
    }
    func testEmptyCellsKept() throws {
        XCTAssertEqual(try parse("A,B\n,\n").rows, [["", ""]])
    }
    func testErrors() {
        XCTAssertThrowsError(try parseCSV(Data())) { XCTAssertEqual($0 as? CSVError, .empty) }
        XCTAssertThrowsError(try parseCSV(Data([0xFF, 0xFE, 0x00, 0xD8]))) { XCTAssertEqual($0 as? CSVError, .notUTF8) }
        XCTAssertThrowsError(try parse("A\n\"open")) { XCTAssertEqual($0 as? CSVError, .unterminatedQuote) }
        XCTAssertThrowsError(try parseCSV(Data(count: ImportLimits.maxBytes + 1))) { XCTAssertEqual($0 as? CSVError, .tooLarge) }
    }
    func testFormulaLookingTextIsJustText() throws {
        XCTAssertEqual(try parse("A\n=1+1\n").rows, [["=1+1"]])
    }
    func testRoundTrip() throws {
        let t = CSVTable(header: ["Name", "Note"], rows: [["a,b", "q\"uote"], ["multi\nline", ""], ["é ü 日本", "x"]])
        XCTAssertEqual(try parseCSV(writeCSV(t)), t)
    }
    func testRoundTripRandom() throws {
        let alphabet = Array("ab ,\"\n\r\téß日") .map(String.init)
        var g = SystemRandomNumberGenerator()
        for _ in 0..<500 {
            let cols = Int.random(in: 1...4, using: &g)
            func cell() -> String { (0..<Int.random(in: 0...6, using: &g)).map { _ in alphabet.randomElement(using: &g)! }.joined() }
            let t = CSVTable(header: (0..<cols).map { "H\($0)" }, rows: (0..<Int.random(in: 0...5, using: &g)).map { _ in (0..<cols).map { _ in cell() } }
                )
            XCTAssertEqual(try parseCSV(writeCSV(t)), t)
        }
    }
}

final class SearchTests: XCTestCase {
    func rows() -> [SearchRow] {
        [SearchRow(id: UUID(), name: "Amoxicillin", otherCells: ["pneumonia"]),
         SearchRow(id: UUID(), name: "Penicilline", otherCells: ["strep"]),
         SearchRow(id: UUID(), name: "Pneumonia, community", otherCells: ["amoxicillin"])]
    }
    func testNamesOnly() {
        let r = rows()
        let hits = search(r, text: "pneu", scope: .names)
        XCTAssertEqual(hits.map(\.id), [r[2].id])
    }
    func testPrefixBeforeContains() {
        let r = rows()
        XCTAssertEqual(search(r, text: "ci", scope: .names).map(\.id), [r[0].id, r[1].id])
        XCTAssertEqual(search(r, text: "pen", scope: .names).map(\.id), [r[1].id])
    }
    func testAccentsAndCase() {
        let r = rows()
        XCTAssertEqual(search(r, text: "PÉNICILLINE", scope: .names).map(\.id), [r[1].id])
    }
    func testAllColumns() {
        let r = rows()
        XCTAssertEqual(Set(search(r, text: "amox", scope: .allColumns).map(\.id)), [r[0].id, r[2].id])
        XCTAssertEqual(search(r, text: "amox", scope: .names).map(\.id), [r[0].id])
    }
    func testEmptyReturnsAllInOrder() {
        let r = rows()
        XCTAssertEqual(search(r, text: "  ", scope: .names).map(\.id), r.map(\.id))
    }
}

final class NameTests: XCTestCase {
    func testEmptyAndSpaces() {
        XCTAssertEqual(checkCategoryName("", existing: []), .failure(.empty))
        XCTAssertEqual(checkCategoryName("  \n\t ", existing: []), .failure(.empty))
    }
    func testTrimmed() {
        XCTAssertEqual(checkCategoryName("  Pain  ", existing: []), .success("Pain"))
    }
    func testDuplicateIgnoresCaseAccentsSpaces() {
        XCTAssertEqual(checkCategoryName("pain medicine", existing: ["Pain Medicine"]), .failure(.duplicate))
        XCTAssertEqual(checkCategoryName(" Pénicilline ", existing: ["penicilline"]), .failure(.duplicate))
        XCTAssertEqual(checkCategoryName("Pain 2", existing: ["Pain"]), .success("Pain 2"))
    }
    func testTooLong() {
        XCTAssertEqual(checkCategoryName(String(repeating: "a", count: 101), existing: []), .failure(.tooLong))
        XCTAssertEqual(checkCategoryName(String(repeating: "a", count: 100), existing: []), .success(String(repeating: "a", count: 100)))
    }
    func testMessagesAreTheApprovedWords() {
        XCTAssertEqual(NameProblem.duplicate.message, "That name is already used")
    }
}
