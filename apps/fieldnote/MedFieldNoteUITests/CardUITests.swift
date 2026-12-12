import XCTest

/// Screen tests for F5, the card. Test data is made up.
final class CardUITests: XCTestCase {
    var app: XCUIApplication!
    override func setUp() { continueAfterFailure = false }

    func open(_ category: String, _ args: [String]) {
        app = XCUIApplication(); app.launchArguments = ["-uitest"] + args; app.launch()
        let cat = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", category)).firstMatch
        XCTAssertTrue(cat.waitForExistence(timeout: 20)); cat.tap()
    }
    func row(_ name: String) -> XCUIElement { app.buttons["row-\(name)"].firstMatch }
    func value(_ column: String) -> XCUIElement { app.textViews["card-value-\(column)"] }
    var title: XCUIElement { app.textViews["card-title"] }
    var edit: XCUIElement { app.buttons["card-edit"] }
    func openCard(_ name: String) {
        XCTAssertTrue(row(name).waitForExistence(timeout: 10)); row(name).tap()
        XCTAssertTrue(title.waitForExistence(timeout: 5))
    }
    func back() { app.navigationBars.buttons.element(boundBy: 0).tap(); sleep(2) }
    var today: String {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "d MMM yyyy"
        return f.string(from: Date())
    }
    /// The rows on screen and where they are.
    var places: [String: Int] {
        let list = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'row-'")).allElementsBoundByIndex
        return Dictionary(list.filter { $0.isHittable }.map { ($0.identifier, Int($0.frame.minY.rounded())) }, uniquingKeysWith: { a, _ in a })
    }

    // F5.1, F5.2, F5.3
    func testColumnsInOrderEmptyOnesHiddenAndTheDate() {
        open("Sample medicines", ["-uitest-columns"])
        openCard("Sample 1")
        XCTAssertEqual(title.value as? String, "Sample 1")
        XCTAssertEqual(value("Dosage").value as? String, "Dose text 1\nsecond line")
        XCTAssertEqual(value("Route").value as? String, "Route text 1")
        XCTAssertEqual(value("Side effect").value as? String, "Effect text 1")
        let tops = [title, value("Dosage"), value("Route"), value("Side effect"), app.staticTexts["card-edited"]].map { $0.frame.minY }
        XCTAssertEqual(tops, tops.sorted(), "column order")
        XCTAssertEqual(app.staticTexts["card-edited"].label, today)
        XCTAssertGreaterThan(edit.frame.midX, app.frame.midX, "top right")
        XCTAssertFalse(app.buttons["row-delete"].exists, "Delete is inside Edit")
        back(); openCard("Sample 7")
        XCTAssertFalse(value("Route").exists, "an empty column is hidden on the card")
        XCTAssertFalse(app.staticTexts["card-label-Route"].exists)
        XCTAssertTrue(value("Side effect").exists)
        edit.tap()
        XCTAssertTrue(app.textViews["field-Route"].waitForExistence(timeout: 3), "but it shows when editing")
    }

    // F5.3: what is saved shows on the card; Delete row goes back to the list
    func testEditThenDeleteFromTheCard() {
        open("Sample medicines", ["-uitest-columns"])
        openCard("Sample 7"); edit.tap()
        let route = app.textViews["field-Route"]
        XCTAssertTrue(route.waitForExistence(timeout: 3)); route.tap(); route.typeText("by mouth")
        app.buttons["row-save"].tap()
        XCTAssertTrue(route.waitForNonExistence(timeout: 5))
        XCTAssertTrue(value("Route").waitForExistence(timeout: 3))
        XCTAssertEqual(value("Route").value as? String, "by mouth")
        edit.tap(); XCTAssertTrue(app.buttons["row-delete"].waitForExistence(timeout: 3))
        app.buttons["row-delete"].tap(); app.buttons["row-delete-confirm"].tap()
        XCTAssertTrue(app.buttons["add-row"].waitForExistence(timeout: 8), "back on the list")
        XCTAssertFalse(edit.exists)
        XCTAssertFalse(row("Sample 7").exists)
        XCTAssertTrue(row("Sample 6").exists)
    }

    // F5.6: the same place in the list
    func testBackKeepsThePlaceInTheList() {
        open("Many rows", ["-uitest-many", "200"])
        XCTAssertTrue(row("Entry 1").waitForExistence(timeout: 20))
        app.swipeUp(); app.swipeUp(); sleep(2)
        let before = places
        let name = before.sorted { $0.value < $1.value }[before.count / 2].key
        app.buttons[name].tap(); XCTAssertTrue(title.waitForExistence(timeout: 5))
        back()
        XCTAssertEqual(places, before)
    }

    // F5.6: the same search text, switch and place
    func testBackKeepsTheSearch() {
        open("Many rows", ["-uitest-many", "200"])
        let bar = app.searchFields.firstMatch
        XCTAssertTrue(bar.waitForExistence(timeout: 20)); bar.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 3)); sleep(1)
        bar.typeText("Entry 1"); sleep(1)
        app.buttons["scope-all"].tap(); sleep(1)
        app.swipeUp(); sleep(2)
        let before = places
        let name = before.sorted { $0.value < $1.value }[before.count / 2].key
        app.buttons[name].tap(); XCTAssertTrue(title.waitForExistence(timeout: 5))
        back()
        XCTAssertEqual(bar.value as? String, "Entry 1")
        XCTAssertTrue(app.buttons["scope-all"].isSelected)
        XCTAssertEqual(places, before)
    }

    // F5.4: a long entry scrolls to the end
    func testLongEntryScrolls() {
        open("Many rows", ["-uitest-many", "3"])
        openCard("Entry 1")
        let long = String(repeating: "a made-up line of notes\n", count: 8)
        XCTAssertEqual(value("Dosage").value as? String, long, "line breaks are kept")
        let date = app.staticTexts["card-edited"]
        for _ in 0..<6 where !date.isHittable { app.swipeUp() }
        XCTAssertTrue(date.isHittable)
    }
}
