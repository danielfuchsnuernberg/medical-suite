import XCTest

/// Screen tests for F1 (proof tag S). Test data is made up.
final class CategoriesUITests: XCTestCase {
    var app: XCUIApplication!
    override func setUp() { continueAfterFailure = false }

    func launch(_ extra: [String] = []) {
        app = XCUIApplication(); app.launchArguments = ["-uitest"] + extra; app.launch()
    }
    func add(_ name: String) {
        (app.buttons["add-toolbar"].exists ? app.buttons["add-toolbar"] : app.buttons["add-empty"]).tap()
        let f = app.textFields["name-field"]; XCTAssertTrue(f.waitForExistence(timeout: 3))
        f.typeText(name); app.buttons["name-save"].tap()
    }

    // F1.1
    func testEmptyFirstStart() {
        launch()
        XCTAssertTrue(app.staticTexts["No categories yet"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["add-empty"].exists)
        XCTAssertFalse(app.buttons["add-toolbar"].exists)
        XCTAssertFalse(app.searchFields.firstMatch.exists)
        XCTAssertEqual(app.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'add'")).count, 1)
    }
    // F1.2 and F1.3
    func testEmptyAndDuplicateNamesRefused() {
        launch()
        app.buttons["add-empty"].tap()
        XCTAssertTrue(app.textFields["name-field"].waitForExistence(timeout: 3))
        _ = app.keyboards.firstMatch.waitForExistence(timeout: 3)
        sleep(1)   // the sheet has finished sliding up
        app.buttons["name-save"].tap()
        XCTAssertTrue(app.staticTexts["Please type a name"].waitForExistence(timeout: 3))
        app.textFields["name-field"].typeText("Pain"); app.buttons["name-save"].tap()
        XCTAssertTrue(app.buttons["cat-Pain"].waitForExistence(timeout: 3))
        app.buttons["add-toolbar"].tap()
        app.textFields["name-field"].typeText("pain"); app.buttons["name-save"].tap()
        XCTAssertTrue(app.staticTexts["That name is already used"].waitForExistence(timeout: 3))
        XCTAssertTrue(app.textFields["name-field"].exists)   // the sheet stays open, nothing was added
    }
    // F1.4 and F1.6 on screen
    func testRenameAndRowCountShown() {
        launch(["-uitest-sample"])
        let row = app.buttons["cat-Sample"]; XCTAssertTrue(row.waitForExistence(timeout: 5))
        XCTAssertTrue(row.staticTexts["3 rows"].exists)
        row.swipeLeft(); app.buttons["Rename"].tap()
        let f = app.textFields["name-field"]; XCTAssertTrue(f.waitForExistence(timeout: 3))
        f.tap(); f.press(forDuration: 1.2); if app.menuItems["Select All"].waitForExistence(timeout: 1) { app.menuItems["Select All"].tap() }
        f.typeText("Renamed"); app.buttons["name-save"].tap()
        XCTAssertTrue(app.buttons["cat-Renamed"].waitForExistence(timeout: 3))
        XCTAssertTrue(app.buttons["cat-Renamed"].staticTexts["3 rows"].exists)
    }
    // F1.7
    func testDeleteAsksFirst() {
        launch(["-uitest-sample"])
        let row = app.buttons["cat-Sample"]; XCTAssertTrue(row.waitForExistence(timeout: 5))
        row.swipeLeft(); app.buttons["Delete category"].firstMatch.tap()
        XCTAssertTrue(app.staticTexts["delete-title"].waitForExistence(timeout: 3) || app.staticTexts["Delete Sample?"].exists)
        XCTAssertTrue(app.staticTexts["Delete Sample?"].exists)
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label CONTAINS '3 rows'")).count >= 1)
        XCTAssertTrue(app.buttons["Delete category"].exists)
        app.buttons["delete-cancel"].tap()
        XCTAssertTrue(app.buttons["cat-Sample"].waitForExistence(timeout: 3))     // cancel keeps it
        row.swipeLeft(); app.buttons["Delete category"].firstMatch.tap()
        app.buttons["delete-confirm"].tap()
        XCTAssertTrue(app.staticTexts["No categories yet"].waitForExistence(timeout: 3))  // confirm removes it
    }
    // F1.7 at the largest text size (checker finding, 12 Dec 2026): name, row count and button words must stay whole
    func testDeleteQuestionWholeAtLargestTextSize() {
        launch(["-uitest-sample", "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL"])
        let row = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Sample'")).firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 5))
        row.swipeLeft()
        app.buttons["Delete category"].firstMatch.tap()
        let title = app.staticTexts["delete-title"]; XCTAssertTrue(title.waitForExistence(timeout: 3))
        XCTAssertEqual(title.label, "Delete Sample?", "the question names the category in full")
        XCTAssertEqual(app.staticTexts["delete-message"].label, "This also deletes its 3 rows.")
        let confirm = app.buttons["delete-confirm"]
        for _ in 0..<4 where !confirm.isHittable { app.scrollViews.firstMatch.swipeUp() }
        XCTAssertEqual(confirm.label, "Delete category", "the button still says what it does")
        XCTAssertTrue(confirm.isHittable)
    }
    // F1.8
    func testTwoHundredCategoriesScrollAndLongNameWraps() {
        launch(["-uitest-seed", "200", "-uitest-long"])
        let list = app.collectionViews["category-list"]; XCTAssertTrue(list.waitForExistence(timeout: 20))
        XCTAssertTrue(app.buttons["cat-Category 1"].waitForExistence(timeout: 5))
        let normalHeight = app.buttons["cat-Category 1"].frame.height
        for _ in 0..<80 where !app.buttons["cat-Category 200"].exists { list.swipeUp(velocity: .fast) }
        XCTAssertTrue(app.buttons["cat-Category 200"].exists, "the 200th category can be reached by scrolling")
        // the long name is last (201st): it wraps onto more lines and is shown in full, not cut
        let long = "Very long category name Very long category name Very long category name Very long category name"
        let match = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Very long'")).firstMatch
        for _ in 0..<10 where !match.exists { list.swipeUp(velocity: .fast) }
        XCTAssertTrue(match.exists, "the long name is in the list")
        let b = match
        XCTAssertGreaterThan(b.frame.height, normalHeight, "a long name wraps instead of being cut")
        XCTAssertTrue(b.label.hasPrefix(long), "the whole name is there")
        XCTAssertFalse(b.staticTexts.matching(NSPredicate(format: "label ENDSWITH '…'")).count > 0)
    }
    func testZeroAndOneCategory() {
        launch(); XCTAssertTrue(app.staticTexts["No categories yet"].waitForExistence(timeout: 5))
        add("Only one"); XCTAssertTrue(app.buttons["cat-Only one"].waitForExistence(timeout: 3))
        XCTAssertFalse(app.staticTexts["No categories yet"].exists)
    }
    // F1.5 on the simulator: kept after closing and reopening (a real device is still needed for the criterion)
    func testOrderAndNamesKeptAfterRelaunch() {
        app = XCUIApplication(); app.launchArguments = ["-uitest", "-uitest-persist", "-uitest-reset"]; app.launch()
        add("Alpha"); add("Beta"); add("Gamma")
        app.terminate()
        app = XCUIApplication(); app.launchArguments = ["-uitest", "-uitest-persist"]; app.launch()
        XCTAssertTrue(app.buttons["cat-Alpha"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["cat-Beta"].exists && app.buttons["cat-Gamma"].exists)
        let a = app.buttons["cat-Alpha"].frame.minY, b = app.buttons["cat-Beta"].frame.minY, g = app.buttons["cat-Gamma"].frame.minY
        XCTAssertTrue(a < b && b < g)
    }
}
