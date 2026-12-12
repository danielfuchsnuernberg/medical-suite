import XCTest
@testable import MedFieldNote

/// F4.5. Test data is made up.
final class RecentSearchesTests: XCTestCase {
    private var store = RecentSearches()

    override func setUp() {
        let suite = "recent-tests-\(UUID().uuidString)"
        store = RecentSearches(defaults: UserDefaults(suiteName: suite)!)
    }

    func testNewestFirstAndOnlyFive() {
        let c = UUID()
        for i in 1...7 { store.add("word \(i)", to: c) }
        XCTAssertEqual(store.list(c), ["word 7", "word 6", "word 5", "word 4", "word 3"])
    }

    func testSameWordMovesUpAndEmptyIsNotKept() {
        let c = UUID()
        store.add("malaria", to: c); store.add("anemia", to: c); store.add("  Malaria ", to: c); store.add("   ", to: c)
        XCTAssertEqual(store.list(c), ["Malaria", "anemia"])
    }

    func testEachCategoryHasItsOwnAndClearRemovesOne() {
        let a = UUID(), b = UUID()
        store.add("one", to: a); store.add("two", to: b)
        store.clear(a)
        XCTAssertEqual(store.list(a), [])
        XCTAssertEqual(store.list(b), ["two"])
    }
}
