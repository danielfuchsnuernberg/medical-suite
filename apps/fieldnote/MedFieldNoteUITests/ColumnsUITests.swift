import XCTest

/// Screen tests for F2 (proof tag S and the on-screen side of U). Test data is made up.
final class ColumnsUITests: XCTestCase {
    var app: XCUIApplication!
    override func setUp() { continueAfterFailure = false }

    func open(_ extra: [String] = []) {
        app = XCUIApplication(); app.launchArguments = ["-uitest", "-uitest-columns"] + extra; app.launch()
        let cat = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Sample medicines'")).firstMatch
        XCTAssertTrue(cat.waitForExistence(timeout: 8)); cat.tap()
    }
    func openColumns() {
        app.buttons["columns"].firstMatch.tap()
        XCTAssertTrue(app.buttons["col-Name"].waitForExistence(timeout: 5))
    }
    /// The rename sheet slides up and then the keyboard: tap only when both have stopped.
    func settle() { XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 3)); sleep(1) }
    func y(_ id: String) -> CGFloat { app.buttons[id].frame.minY }
    func replaceText(_ new: String) {
        let f = app.textViews["column-field"].exists ? app.textViews["column-field"] : app.textFields["column-field"]
        XCTAssertTrue(f.waitForExistence(timeout: 3))
        let old = (f.value as? String) ?? ""
        f.coordinate(withNormalizedOffset: CGVector(dx: 0.98, dy: 0.9)).tap()
        f.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: old.count) + new)
    }

    // F2.1, F2.2
    func testAddRenameAndNameColumnHasNoDelete() {
        open(); openColumns()
        app.buttons["col-Name"].tap()
        XCTAssertTrue(app.buttons["column-save"].waitForExistence(timeout: 3))
        XCTAssertFalse(app.buttons["column-delete"].exists, "the name column cannot be deleted")
        replaceText("Drug"); app.buttons["column-save"].tap()
        XCTAssertTrue(app.buttons["col-Drug"].waitForExistence(timeout: 3))
        app.buttons["add-column"].tap(); replaceText("dosage"); app.buttons["column-save"].tap()
        XCTAssertTrue(app.staticTexts["That name is already used"].waitForExistence(timeout: 3))
        replaceText("Use\n")   // the Done key saves
        XCTAssertTrue(app.buttons["col-Use"].waitForExistence(timeout: 3))
        XCTAssertGreaterThan(y("col-Use"), y("col-Side effect"))
    }
    // F2.2: drag to reorder; nothing goes above the name column
    func testDragToReorder() {
        open(); openColumns()
        let handles = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Reorder'"))
        XCTAssertEqual(handles.count, 3, "no drag handle on the name column")
        func dragLast(onto id: String) {
            let from = handles.element(boundBy: 2).coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
            let to = app.buttons[id].coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.3))
            from.press(forDuration: 0.5, thenDragTo: to, withVelocity: .slow, thenHoldForDuration: 0.5)
        }
        dragLast(onto: "col-Dosage")
        XCTAssertLessThan(y("col-Name"), y("col-Side effect"))
        XCTAssertLessThan(y("col-Side effect"), y("col-Dosage"))
        dragLast(onto: "col-Name")   // the last one is now Route
        XCTAssertLessThan(y("col-Name"), y("col-Route"))
        XCTAssertLessThan(y("col-Name"), y("col-Side effect"))
        XCTAssertLessThan(y("col-Name"), y("col-Dosage"))
    }
    // F2.3
    func testDeleteAsksFirst() {
        open(); openColumns()
        app.buttons["col-Route"].tap(); settle(); app.buttons["column-delete"].tap()
        XCTAssertTrue(app.staticTexts["column-delete-title"].waitForExistence(timeout: 3))
        XCTAssertEqual(app.staticTexts["column-delete-title"].label, "Delete column Route?")
        XCTAssertEqual(app.staticTexts["column-delete-message"].label, "6 of 7 rows have text in it.")
        XCTAssertEqual(app.buttons["column-delete-confirm"].label, "Delete column")
        app.buttons["column-delete-cancel"].tap()
        app.buttons["Cancel"].firstMatch.tap()
        XCTAssertTrue(app.buttons["col-Route"].waitForExistence(timeout: 3), "cancel keeps it")
        app.buttons["col-Route"].tap(); settle(); app.buttons["column-delete"].tap()
        app.buttons["column-delete-confirm"].tap()
        XCTAssertTrue(app.buttons["col-Route"].waitForNonExistence(timeout: 5))
        XCTAssertTrue(app.buttons["col-Dosage"].exists)
    }
    // F2.5: None, then a column, then None again
    func testPreviewLine() {
        open()
        XCTAssertTrue(app.staticTexts["Sample 1"].waitForExistence(timeout: 3))
        XCTAssertFalse(app.staticTexts["Dose text 1 second line"].exists, "None: names only")
        openColumns()
        app.buttons["preview-line"].tap(); app.buttons["preview-Dosage"].tap()
        XCTAssertTrue(app.buttons["preview-Dosage"].isSelected)
        app.navigationBars.buttons.element(boundBy: 0).tap()
        app.navigationBars.buttons.element(boundBy: 0).tap()
        XCTAssertTrue(app.staticTexts["Dose text 1 second line"].waitForExistence(timeout: 3))
        openColumns(); app.buttons["preview-line"].tap(); app.buttons["preview-none"].tap()
        app.navigationBars.buttons.element(boundBy: 0).tap()
        app.navigationBars.buttons.element(boundBy: 0).tap()
        XCTAssertTrue(app.staticTexts["Sample 1"].waitForExistence(timeout: 3))
        XCTAssertFalse(app.staticTexts["Dose text 1 second line"].exists)
    }
    // F2.6
    func testLongColumnNameStaysOnOneLineAndIsWholeWhenEdited() {
        open(); openColumns()
        let height = app.buttons["col-Dosage"].frame.height
        let long = "Very long column name that cannot fit on one line of any telephone"
        app.buttons["add-column"].tap()
        let empty = app.textViews["column-field"].exists ? app.textViews["column-field"] : app.textFields["column-field"]
        XCTAssertTrue(empty.waitForExistence(timeout: 3))
        let oneLine = empty.frame.height
        replaceText(long); app.buttons["column-save"].tap()
        let row = app.buttons["col-\(long)"]; XCTAssertTrue(row.waitForExistence(timeout: 3))
        XCTAssertEqual(row.frame.height, height, accuracy: 1, "one line")
        row.tap()
        let f = app.textViews["column-field"].exists ? app.textViews["column-field"] : app.textFields["column-field"]
        XCTAssertTrue(f.waitForExistence(timeout: 3))
        XCTAssertEqual(f.value as? String, long)
        XCTAssertGreaterThan(f.frame.height, oneLine * 1.5, "wraps, so it is shown in full")
    }
}
