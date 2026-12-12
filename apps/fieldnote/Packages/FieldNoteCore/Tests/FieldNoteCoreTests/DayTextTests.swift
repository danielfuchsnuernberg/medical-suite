import XCTest
@testable import FieldNoteCore

/// F5.2. The expected words are worked out by hand.
final class DayTextTests: XCTestCase {
    private func date(_ iso: String) -> Date { ISO8601DateFormatter().date(from: iso)! }
    private let utc = TimeZone(identifier: "UTC")!
    private let png = TimeZone(identifier: "Pacific/Port_Moresby")!   // UTC+10

    func testShape() {
        XCTAssertEqual(dayText(date("2026-11-03T12:00:00Z"), timeZone: utc), "3 Nov 2026")
        XCTAssertEqual(dayText(date("2026-09-30T12:00:00Z"), timeZone: utc), "30 Sep 2026")
    }

    func testTheDayIsTheDayWhereTheDeviceIs() {
        let lastMinute = date("2026-12-31T23:59:00Z")
        XCTAssertEqual(dayText(lastMinute, timeZone: utc), "31 Dec 2026")
        XCTAssertEqual(dayText(lastMinute, timeZone: png), "1 Jan 2027")
    }
}
