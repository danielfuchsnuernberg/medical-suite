import Testing
import FieldNoteCore

/// F2: the one-line name field. Made-up text.
struct NameInputTests {
    @Test func plainTextIsLeftAlone() {
        #expect(oneLine("Route of use ") == "Route of use ")
    }
    @Test func pastedLinesBecomeSpaces() {
        #expect(oneLine("Line one\nLine two\r\n\nLine four\u{2028}five") == "Line one Line two Line four five")
    }
    @Test func lineBreaksAtTheEndsStillSeparateWords() {
        #expect(oneLine("one\ntwo\n") == "one two ")
        #expect(oneLine("\n\r\nthree") == " three")
        #expect(oneLine("\n") == " ")
    }
}
