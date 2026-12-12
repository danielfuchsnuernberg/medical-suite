import XCTest

/// Screen tests for F3 (proof tag S and the on-screen side of U). Test data is made up.
final class RowsUITests: XCTestCase {
    var app: XCUIApplication!
    override func setUp() { continueAfterFailure = false }

    func open(_ extra: [String] = []) {
        app = XCUIApplication(); app.launchArguments = ["-uitest", "-uitest-columns"] + extra; app.launch()
        let cat = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Sample medicines'")).firstMatch
        XCTAssertTrue(cat.waitForExistence(timeout: 8)); cat.tap()
    }
    func field(_ column: String) -> XCUIElement { app.textViews["field-\(column)"] }
    func row(_ name: String) -> XCUIElement { app.descendants(matching: .any).matching(identifier: "row-\(name)").firstMatch }
    /// A tap on a row opens the card (F5); the form is behind Edit.
    func openForm(_ name: String) {
        row(name).tap()
        XCTAssertTrue(app.buttons["card-edit"].waitForExistence(timeout: 3))
        app.buttons["card-edit"].tap()
    }
    /// Back from the card to the list.
    func back() { app.navigationBars.buttons.element(boundBy: 0).tap(); sleep(1) }
    func newRow() {
        app.buttons["add-row"].tap()
        XCTAssertTrue(field("Name").waitForExistence(timeout: 3))
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 3)); sleep(1)
    }
    func type(_ text: String, into column: String) {
        field(column).tap(); field(column).typeText(text)
    }

    // F3.1, F3.2, F3.5
    func testAddWithNumberedLinesAndReopen() {
        open(); newRow()
        app.buttons["row-save"].tap()
        XCTAssertTrue(app.staticTexts["Please type a name"].waitForExistence(timeout: 3))
        let text = "1. first \"a\" -- 'b'\n2. second\n3. third\n4. fourth\n5. fifth"
        type("Alpha", into: "Name"); type(text, into: "Dosage")
        app.buttons["row-save"].tap()
        XCTAssertTrue(row("Alpha").waitForExistence(timeout: 3))
        openForm("Alpha")
        XCTAssertTrue(field("Dosage").waitForExistence(timeout: 3))
        XCTAssertEqual(field("Dosage").value as? String, text)
        XCTAssertEqual(field("Name").value as? String, "Alpha")
        app.buttons["row-cancel"].tap()   // nothing changed: no question
        XCTAssertTrue(field("Name").waitForNonExistence(timeout: 3))
        back(); newRow(); type("Alpha", into: "Name"); app.buttons["row-save"].tap()
        XCTAssertTrue(field("Name").waitForNonExistence(timeout: 3))
        XCTAssertEqual(app.descendants(matching: .any).matching(identifier: "row-Alpha").count, 2)
    }

    // F3.3: all three answers
    func testCancelWithChangesAsks() {
        open(); openForm("Sample 1")
        XCTAssertTrue(field("Route").waitForExistence(timeout: 3))
        type("x", into: "Route")
        let changed = field("Route").value as? String
        app.buttons["row-cancel"].tap()
        XCTAssertTrue(app.buttons["leave-keep"].waitForExistence(timeout: 3))
        XCTAssertEqual(app.buttons["leave-save"].label, "Save")
        XCTAssertEqual(app.buttons["leave-discard"].label, "Discard")
        XCTAssertEqual(app.buttons["leave-keep"].label, "Keep editing")
        app.buttons["leave-keep"].tap()
        XCTAssertTrue(app.buttons["leave-keep"].waitForNonExistence(timeout: 3))
        XCTAssertEqual(field("Route").value as? String, changed)
        app.buttons["row-cancel"].tap(); app.buttons["leave-discard"].tap()
        XCTAssertTrue(field("Route").waitForNonExistence(timeout: 5))
        app.buttons["card-edit"].tap()
        XCTAssertEqual(field("Route").value as? String, "Route text 1")
        type("x", into: "Route")
        let second = field("Route").value as? String
        app.buttons["row-cancel"].tap(); app.buttons["leave-save"].tap()
        XCTAssertTrue(field("Route").waitForNonExistence(timeout: 5))
        app.buttons["card-edit"].tap()
        XCTAssertEqual(field("Route").value as? String, second)
    }

    // F3.4
    func testDeleteAsksFirst() {
        open(); openForm("Sample 2")
        app.buttons["row-delete"].tap()
        XCTAssertTrue(app.staticTexts["row-delete-title"].waitForExistence(timeout: 3))
        XCTAssertEqual(app.staticTexts["row-delete-title"].label, "Delete Sample 2?")
        XCTAssertEqual(app.buttons["row-delete-confirm"].label, "Delete row")
        app.buttons["row-delete-cancel"].tap()
        XCTAssertTrue(app.buttons["row-delete-confirm"].waitForNonExistence(timeout: 3))
        sleep(1)
        app.buttons["row-delete"].tap(); app.buttons["row-delete-confirm"].tap()
        XCTAssertTrue(row("Sample 2").waitForNonExistence(timeout: 5))
        XCTAssertTrue(row("Sample 1").exists)
    }

    // A new, empty category: the first row can be added straight away
    func testFirstRowOfNewCategory() {
        app = XCUIApplication(); app.launchArguments = ["-uitest"]; app.launch()
        app.buttons["add-empty"].tap()
        let name = app.textFields["name-field"]; XCTAssertTrue(name.waitForExistence(timeout: 3))
        _ = app.keyboards.firstMatch.waitForExistence(timeout: 3); sleep(1)
        name.typeText("Notes"); app.buttons["name-save"].tap()
        app.buttons["cat-Notes"].tap()
        XCTAssertTrue(app.buttons["add-row-empty"].waitForExistence(timeout: 3))
        app.buttons["add-row-empty"].tap()
        XCTAssertTrue(field("Name").waitForExistence(timeout: 5))
        field("Name").typeText("Alpha"); app.buttons["row-save"].tap()
        XCTAssertTrue(row("Alpha").waitForExistence(timeout: 3))
    }

    // F3.7: the app is closed with a form open; the text comes back, unsaved until Save
    func testDraftComesBackAfterTheAppIsClosed() {
        open(["-uitest-persist", "-uitest-reset"])
        func relaunch() {
            app.terminate()
            app.launchArguments = ["-uitest", "-uitest-persist"]; app.launch()
        }
        func openSample() {
            app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Sample medicines'")).firstMatch.tap()
            XCTAssertTrue(app.buttons["add-row"].waitForExistence(timeout: 3))
        }
        // an edited row
        openForm("Sample 1"); XCTAssertTrue(field("Route").waitForExistence(timeout: 3))
        type("x", into: "Route")
        let typed = field("Route").value as? String
        relaunch()
        XCTAssertTrue(app.staticTexts["row-restored"].waitForExistence(timeout: 8))
        XCTAssertEqual(field("Route").value as? String, typed)
        app.buttons["row-cancel"].tap(); app.buttons["leave-discard"].tap()
        XCTAssertTrue(field("Route").waitForNonExistence(timeout: 5))
        relaunch()
        XCTAssertFalse(app.staticTexts["row-restored"].waitForExistence(timeout: 3), "discard removes the draft")
        openSample(); openForm("Sample 1")
        XCTAssertEqual(field("Route").value as? String, "Route text 1", "nothing was saved")
        app.buttons["row-cancel"].tap()
        XCTAssertTrue(field("Route").waitForNonExistence(timeout: 5)); back()
        // a new row
        newRow(); type("Draft name", into: "Name"); type("two\nlines", into: "Dosage")
        relaunch()
        XCTAssertTrue(app.staticTexts["row-restored"].waitForExistence(timeout: 8))
        XCTAssertTrue(app.navigationBars["New row"].exists)
        XCTAssertEqual(field("Name").value as? String, "Draft name")
        XCTAssertEqual(field("Dosage").value as? String, "two\nlines")
        app.buttons["row-save"].tap()
        XCTAssertTrue(field("Name").waitForNonExistence(timeout: 5))
        relaunch()
        XCTAssertFalse(app.staticTexts["row-restored"].waitForExistence(timeout: 3), "save removes the draft")
        openSample()
        XCTAssertEqual(app.descendants(matching: .any).matching(identifier: "row-Draft name").count, 1)
    }
}
