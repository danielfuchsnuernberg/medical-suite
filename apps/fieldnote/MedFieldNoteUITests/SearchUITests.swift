import XCTest

/// Screen tests for F4. Test data is made up.
final class SearchUITests: XCTestCase {
    var app: XCUIApplication!
    override func setUp() { continueAfterFailure = false }

    func open(_ extra: [String] = []) {
        app = XCUIApplication(); app.launchArguments = ["-uitest", "-uitest-search"] + extra; app.launch()
        openCategory()
    }
    func openCategory() {
        let cat = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Sample conditions'")).firstMatch
        XCTAssertTrue(cat.waitForExistence(timeout: 8)); cat.tap()
        XCTAssertTrue(bar.waitForExistence(timeout: 5))
    }
    var bar: XCUIElement { app.searchFields.firstMatch }
    func row(_ name: String) -> XCUIElement { app.buttons["row-\(name)"].firstMatch }
    var names: [String] {
        app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'row-'"))
            .allElementsBoundByIndex.sorted { $0.frame.minY < $1.frame.minY }.map { String($0.identifier.dropFirst(4)) }
    }
    func type(_ text: String) {
        bar.tap(); XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 3)); sleep(1)
        bar.typeText(text); sleep(1)
    }

    // F4.1, F4.3, F4.7
    func testBarSwitchAndOrder() {
        open()
        XCTAssertEqual(bar.placeholderValue, "Search names")
        XCTAssertTrue(app.buttons["scope-names"].isSelected)
        XCTAssertEqual(names, ["Anemia", "Cerebral malaria", "Crohn's disease", "Malaria", "Pénicilline allergy"])
        XCTAssertLessThan(bar.frame.maxY, row("Anemia").frame.minY)
        app.buttons["scope-all"].tap()
        XCTAssertTrue(app.buttons["scope-all"].isSelected)
        app.navigationBars.buttons.element(boundBy: 0).tap()
        openCategory()
        XCTAssertTrue(app.buttons["scope-names"].isSelected, "starts on Names again")
    }

    // F4.1 and MD9-B23: the hint in the empty bar follows the switch, however the switch is changed
    func testHintFollowsTheSwitch() {
        open()
        XCTAssertEqual(bar.placeholderValue, "Search names")
        app.buttons["scope-all"].tap(); sleep(1)
        XCTAssertEqual(bar.placeholderValue, "Search all columns")
        app.buttons["scope-names"].tap(); sleep(1)
        XCTAssertEqual(bar.placeholderValue, "Search names")
        type("follow"); app.buttons["search-all"].tap(); sleep(1)
        bar.buttons.firstMatch.tap(); sleep(1)   // empty the bar while still searching
        XCTAssertEqual(bar.placeholderValue, "Search all columns")
        app.buttons["scope-names"].tap(); sleep(1)
        XCTAssertEqual(bar.placeholderValue, "Search names")
    }

    // F4.2, F4.4
    func testNamesThenAllColumns() {
        open(); type("MAL")
        XCTAssertEqual(names, ["Malaria", "Cerebral malaria"])
        app.buttons["scope-all"].tap(); sleep(1)
        XCTAssertEqual(names, ["Malaria", "Cerebral malaria", "Anemia"])
        XCTAssertTrue(row("Anemia").label.contains("matched in Observations"))
        XCTAssertFalse(row("Malaria").label.contains("matched in"))
    }

    // F4.2: accents
    func testAccentsAreIgnored() {
        open(); type("penici")
        XCTAssertEqual(names, ["Pénicilline allergy"])
    }

    // F4.6
    func testNothingMatches() {
        open(); type("follow")
        XCTAssertTrue(app.staticTexts["no-match"].waitForExistence(timeout: 3))
        XCTAssertEqual(app.staticTexts["no-match"].label, "Nothing matches \"follow\"")
        app.buttons["search-all"].tap(); sleep(1)
        XCTAssertEqual(names, ["Anemia"])
        app.buttons["scope-names"].tap(); sleep(1)
        bar.typeText("zz")
        XCTAssertTrue(app.staticTexts["no-match"].waitForExistence(timeout: 3))
        app.buttons["search-all"].tap(); sleep(1)
        XCTAssertTrue(app.staticTexts["no-match"].exists)
        XCTAssertFalse(app.buttons["search-all"].exists, "already searching all columns")
    }

    // F4.5
    func testRecentSearchesAndClear() {
        open(["-uitest-persist", "-uitest-reset"])
        bar.tap(); sleep(1)
        XCTAssertFalse(app.buttons["recent-clear"].exists, "nothing searched yet")
        for word in ["one", "mala", "anem", "cere", "croh", "penic"] {
            bar.tap(); sleep(1)
            bar.typeText(word == "one" ? "a" : word); bar.typeText("\n"); sleep(1)
            clearBar()
        }
        bar.tap(); sleep(1)
        XCTAssertTrue(app.buttons["recent-clear"].waitForExistence(timeout: 3))
        let recents = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'recent-' AND identifier != 'recent-clear'"))
        XCTAssertEqual(recents.count, 5)
        app.buttons["recent-mala"].tap(); sleep(1)
        XCTAssertEqual(names, ["Malaria", "Cerebral malaria"])
        clearBar(); bar.tap(); sleep(1)
        app.buttons["recent-clear"].tap()
        XCTAssertTrue(app.buttons["recent-clear"].waitForNonExistence(timeout: 3))
        XCTAssertTrue(row("Anemia").exists)
    }

    // MD9-B20: the title stays after the search is closed
    func testTitleStaysAfterClosingSearch() {
        open()
        let title = app.navigationBars.staticTexts["Sample conditions"]
        XCTAssertTrue(title.isHittable)
        for word in ["", "mal", "xyz"] {
            bar.tap(); XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 3)); sleep(1)
            if !word.isEmpty { bar.typeText(word); sleep(1) }
            let close = app.buttons["Close"].firstMatch
            (close.exists ? close : app.buttons["Cancel"].firstMatch).tap(); sleep(2)
            XCTAssertTrue(title.exists && title.isHittable, "after '\(word)'")
        }
    }

    // MD9-B20 on a long list: the search matched rows far down
    func testTitleAndTopAfterSearchingALongList() {
        app = XCUIApplication(); app.launchArguments = ["-uitest", "-uitest-many", "200"]; app.launch()
        let cat = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Many rows'")).firstMatch
        XCTAssertTrue(cat.waitForExistence(timeout: 20)); cat.tap()
        XCTAssertTrue(bar.waitForExistence(timeout: 10))
        let title = app.navigationBars.staticTexts["Many rows"]
        func close() {
            let x = app.buttons["Close"].firstMatch
            (x.exists ? x : app.buttons["Cancel"].firstMatch).tap(); sleep(2)
        }
        for scrolled in [false, true] {
            type("Entry 5")
            if scrolled { app.swipeUp(); sleep(1) }
            close()
            XCTAssertTrue(title.exists && title.isHittable, "scrolled: \(scrolled)")
            XCTAssertTrue(row("Entry 1").isHittable, "starts at the top, scrolled: \(scrolled)")
        }
        type("Entry 3")
        row("Entry 3").tap()
        XCTAssertTrue(app.buttons["card-edit"].waitForExistence(timeout: 5)); back()
        XCTAssertEqual(bar.value as? String, "Entry 3", "the search is kept")
        close()
        XCTAssertTrue(title.exists && title.isHittable, "after opening a result")
        XCTAssertTrue(row("Entry 1").isHittable)
    }

    // F4.9: a long search is shortened with an ellipsis
    func testLongSearchIsShortened() {
        open(); type("abcdefghij abcdefghij abcdefghij abcdefghij abcdefghij")
        XCTAssertEqual(app.staticTexts["no-match"].label, "Nothing matches \"abcdefghij abcdefghij abcdefghij abcdefg…\"")
    }

    private func back() { app.navigationBars.buttons.element(boundBy: 0).tap(); sleep(2) }

    private func clearBar() {
        let x = bar.buttons.firstMatch
        if x.exists { x.tap(); sleep(1) }
    }

    // Opening a result, saving a changed name, and coming back: the list follows
    func testListFollowsAnEdit() {
        open(); type("anem")
        row("Anemia").tap()
        XCTAssertTrue(app.buttons["card-edit"].waitForExistence(timeout: 3)); app.buttons["card-edit"].tap()
        let field = app.textViews["field-Name"]
        XCTAssertTrue(field.waitForExistence(timeout: 3))
        field.tap(); field.typeText("X")
        app.buttons["row-save"].tap()
        XCTAssertTrue(field.waitForNonExistence(timeout: 5)); back()
        XCTAssertEqual(names.count, 1)
        XCTAssertNotEqual(names.first, "Anemia")
    }
}
