import XCTest
@testable import MedFieldNote

/// F3.7, the file behind the draft. Test data is made up.
final class DraftStoreTests: XCTestCase {
    let store = DraftStore(url: URL.temporaryDirectory.appending(path: "draft-\(UUID().uuidString).json"))
    override func tearDown() { store.clear() }

    func testKeepsExactlyAndStaysOutOfTheBackup() throws {
        XCTAssertNil(store.load())
        let draft = DraftStore.Draft(categoryID: UUID(), rowID: nil, changes: [UUID(): "  two\nlines \"q\" -- ü\n"])
        store.keep(draft)
        XCTAssertEqual(store.load(), draft)
        XCTAssertEqual(try store.url.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup, true)
        var later = draft; later.changes = [UUID(): "newer"]
        store.keep(later)
        XCTAssertEqual(store.load(), later)
        XCTAssertEqual(try store.url.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup, true)
    }

    func testNoChangesMeansNoDraft() {
        store.keep(.init(categoryID: UUID(), rowID: nil, changes: [UUID(): "x"]))
        store.keep(.init(categoryID: UUID(), rowID: nil, changes: [:]))
        XCTAssertNil(store.load())
    }

    func testDamagedFileIsIgnored() throws {
        try Data("not json".utf8).write(to: store.url)
        XCTAssertNil(store.load())
    }
}
