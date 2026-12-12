import Foundation

/// Limits for files that come in from outside (SECURITY gate 4).
public enum ImportLimits {
    public static let maxBytes = 20 * 1024 * 1024
}

public struct CSVTable: Equatable, Sendable {
    public var header: [String]
    public var rows: [[String]]
    public init(header: [String], rows: [[String]]) { self.header = header; self.rows = rows }
}

public enum CSVError: Error, Equatable, Sendable {
    case tooLarge
    case notUTF8
    case empty
    case unterminatedQuote
}

/// Reads RFC 4180 CSV: BOM, CR/LF/CRLF, quoted commas, quotes and line breaks.
/// Rows shorter than the header are padded; longer rows keep their extra cells out (counted by the caller if needed).
public func parseCSV(_ data: Data) throws -> CSVTable {
    if data.count > ImportLimits.maxBytes { throw CSVError.tooLarge }
    var bytes = data
    if bytes.starts(with: [0xEF, 0xBB, 0xBF]) { bytes = bytes.dropFirst(3) }
    guard let text = String(data: bytes, encoding: .utf8) else { throw CSVError.notUTF8 }

    var records: [[String]] = []
    var field = ""
    var record: [String] = []
    var inQuotes = false
    var fieldWasQuoted = false
    var sawAnything = false
    let chars = Array(text.unicodeScalars)
    var i = 0

    func endField() { record.append(field); field = ""; fieldWasQuoted = false }
    func endRecord() {
        // A line with nothing on it (no comma, no quotes) is a blank line, not a row.
        let blank = record.isEmpty && field.isEmpty && !fieldWasQuoted
        endField()
        if !blank { records.append(record) }
        record = []
    }

    while i < chars.count {
        let c = chars[i]
        if inQuotes {
            if c == "\"" {
                if i + 1 < chars.count, chars[i + 1] == "\"" { field.unicodeScalars.append("\""); i += 1 }
                else { inQuotes = false }
            } else { field.unicodeScalars.append(c) }
        } else {
            switch c {
            case "\"" where field.isEmpty && !fieldWasQuoted:
                inQuotes = true; fieldWasQuoted = true; sawAnything = true
            case ",":
                endField(); sawAnything = true
            case "\r":
                if i + 1 < chars.count, chars[i + 1] == "\n" { i += 1 }
                endRecord(); sawAnything = false
            case "\n":
                endRecord(); sawAnything = false
            default:
                field.unicodeScalars.append(c); sawAnything = true
            }
        }
        i += 1
    }
    if inQuotes { throw CSVError.unterminatedQuote }
    if sawAnything || !field.isEmpty || !record.isEmpty { endRecord() }

    guard let header = records.first, !header.isEmpty else { throw CSVError.empty }
    let width = header.count
    let rows = records.dropFirst().map { r -> [String] in
        var r = r
        if r.count < width { r += Array(repeating: "", count: width - r.count) }
        if r.count > width { r = Array(r.prefix(width)) }
        return r
    }
    return CSVTable(header: header, rows: rows)
}

/// Writes UTF-8 with CRLF line ends; a cell is quoted when it holds a comma, quote or line break.
public func writeCSV(_ table: CSVTable) -> Data {
    func cell(_ s: String) -> String {
        // Scalars, not Characters: Swift sees "\r\n" as one Character.
        if s.isEmpty || s.unicodeScalars.contains(where: { $0 == "," || $0 == "\"" || $0 == "\n" || $0 == "\r" }) {
            return "\"" + s.replacingOccurrences(of: "\"", with: "\"\"") + "\""
        }
        return s
    }
    var out = table.header.map(cell).joined(separator: ",")
    for r in table.rows { out += "\r\n" + r.map(cell).joined(separator: ",") }
    out += "\r\n"
    return Data(out.utf8)
}
