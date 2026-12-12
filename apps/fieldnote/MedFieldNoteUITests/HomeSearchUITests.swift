import XCTest

/// Screen tests for F6, the search on the first screen. Test data is made up.
final class HomeSearchUITests: XCTestCase {
    var app: XCUIApplication!
    override func setUp() { continueAfterFailure = false }

    func open(_ extra: [String] = []) {
        app = XCUIApplication(); app.launchArguments = ["-uitest", "-uitest-search", "-uitest-second"] + extra; app.launch()
        XCTAssertTrue(bar.waitForExistence(timeout: 8))
    }
    var bar: XCUIElement { app.searchFields.firstMatch }
    func result(_ category: String, _ name: String) -> XCUIElement { app.buttons["result-\(category)-\(name)"].firstMatch }
    var results: [String] {
        app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'result-'"))
            .allElementsBoundByIndex.sorted { $0.frame.minY < $1.frame.minY }.map { String($0.identifier.dropFirst(7)) }
    }
    func category(_ name: String) -> XCUIElement { app.buttons["cat-\(name)"].firstMatch }
    func type(_ text: String) {
        bar.tap(); XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 3)); sleep(1)
        bar.typeText(text); sleep(1)
    }
    private func back() { app.navigationBars.buttons.element(boundBy: 0).tap(); sleep(2) }
    private func closeSearch() {
        let x = app.buttons["Close"].firstMatch
        (x.exists ? x : app.buttons["Cancel"].firstMatch).tap(); sleep(2)
    }

    // F6.1, F6.3: names in every category, each with its category
    func testSameNameInTwoCategories() {
        open(); XCTAssertEqual(bar.placeholderValue, "Search all categories")
        type("mal")
        XCTAssertEqual(results, ["Sample conditions-Malaria", "Sample remedies-Malaria", "Sample conditions-Cerebral malaria"])
        XCTAssertTrue(result("Sample remedies", "Malaria").label.contains("Sample remedies"))
        XCTAssertFalse(category("Sample conditions").exists, "the results replace the categories")
    }

    // F6.2: the switch, starting on Names every time
    func testSwitchStartsOnNames() {
        open(); XCTAssertFalse(app.buttons["scope-names"].exists, "no switch before the bar is used")
        type("mal")
        XCTAssertTrue(app.buttons["scope-names"].isSelected)
        app.buttons["scope-all"].tap(); sleep(1)
        XCTAssertEqual(results.count, 5, "\(results)")
        XCTAssertTrue(result("Sample remedies", "Quinine").label.contains("matched in Use"))
        XCTAssertTrue(result("Sample conditions", "Anemia").label.contains("matched in Observations"))
        closeSearch()
        type("mal")
        XCTAssertTrue(app.buttons["scope-names"].isSelected, "starts on Names again")
        XCTAssertEqual(results.count, 3)
    }

    // F6.3: card, Back, results still there
    func testOpenACardAndComeBack() {
        open(); type("mal")
        result("Sample remedies", "Malaria").tap()
        XCTAssertTrue(app.buttons["card-edit"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["Remedy note one"].exists || app.textViews["card-value-Use"].exists)
        back()
        XCTAssertEqual(bar.value as? String, "mal", "the search is kept")
        XCTAssertEqual(results, ["Sample conditions-Malaria", "Sample remedies-Malaria", "Sample conditions-Cerebral malaria"])
    }

    // F6.3: an edit made from a result shows in the results
    func testResultsFollowAnEdit() {
        open(); type("quin")
        result("Sample remedies", "Quinine").tap()
        XCTAssertTrue(app.buttons["card-edit"].waitForExistence(timeout: 3)); app.buttons["card-edit"].tap()
        let field = app.textViews["field-Name"]
        XCTAssertTrue(field.waitForExistence(timeout: 3))
        field.tap(); field.typeText("X")
        app.buttons["row-save"].tap()
        XCTAssertTrue(field.waitForNonExistence(timeout: 5)); back()
        XCTAssertEqual(results.count, 1)
        XCTAssertNotEqual(results.first, "Sample remedies-Quinine")
    }

    // F6.4: the same message and button as F4.6
    func testNothingMatches() {
        open(); type("follow")
        XCTAssertEqual(app.staticTexts["no-match"].label, "Nothing matches \"follow\"")
        app.buttons["search-all"].tap(); sleep(1)
        XCTAssertEqual(results, ["Sample conditions-Anemia"])
        app.buttons["scope-names"].tap(); sleep(1)
        bar.typeText("zz")
        XCTAssertTrue(app.staticTexts["no-match"].waitForExistence(timeout: 3))
        app.buttons["search-all"].tap(); sleep(1)
        XCTAssertFalse(app.buttons["search-all"].exists)
    }

    // MD9-B31: a category deleted while the search is open is gone from the results
    func testDeletedCategoryLeavesTheResults() {
        open(); bar.tap(); XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 3)); sleep(1)
        category("Sample remedies").swipeLeft()   // not the long-press menu: the test tool waits two minutes on it
        app.buttons["Delete category"].firstMatch.tap()
        XCTAssertTrue(app.buttons["delete-confirm"].waitForExistence(timeout: 3)); app.buttons["delete-confirm"].tap()
        XCTAssertTrue(category("Sample remedies").waitForNonExistence(timeout: 5)); sleep(1)
        type("mal")
        XCTAssertEqual(results, ["Sample conditions-Malaria", "Sample conditions-Cerebral malaria"])
    }

    // F6.5: an empty bar shows the categories, and closing leaves the title in place (MD9-B20)
    func testEmptyBarShowsCategories() {
        open()
        let title = app.navigationBars.staticTexts["MedFieldNote"]
        XCTAssertTrue(category("Sample conditions").exists && category("Sample remedies").exists)
        for word in ["", "mal", "xyz"] {
            bar.tap(); XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 3)); sleep(1)
            if !word.isEmpty { bar.typeText(word); sleep(1); bar.buttons.firstMatch.tap(); sleep(1) }
            XCTAssertTrue(category("Sample conditions").exists, "emptied after '\(word)'")
            closeSearch()
            XCTAssertTrue(title.exists && title.isHittable, "after '\(word)'")
            XCTAssertTrue(category("Sample conditions").isHittable)
            XCTAssertFalse(app.buttons["scope-names"].exists)
        }
    }

    // F6.1 with many rows: the title stays and the list starts at the top after a search
    func testLongResults() {
        app = XCUIApplication(); app.launchArguments = ["-uitest", "-uitest-many", "200"]; app.launch()
        XCTAssertTrue(bar.waitForExistence(timeout: 20))
        type("Entry 5"); app.swipeUp(); sleep(1); closeSearch()
        XCTAssertTrue(category("Many rows").isHittable)
        XCTAssertTrue(app.navigationBars.staticTexts["MedFieldNote"].isHittable)
    }
}
