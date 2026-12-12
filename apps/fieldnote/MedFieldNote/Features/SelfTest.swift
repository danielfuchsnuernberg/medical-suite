import Foundation
import FieldNoteCore

/// Used only by `init.sh` (-selftest, in-memory store): proves screen, store, data and CSV together.
@MainActor enum SelfTest {
    static func run(_ store: CategoryStore) {
        var report: String
        do {
            let c = try store.add(name: "Self test")
            let columns = ColumnStore(context: store.context)
            let dose = try columns.add("Dosage", to: c), name = columns.active(c)[0]
            for (n, d) in [("Amoxicillin", "500 mg"), ("Paracetamol, oral", "1 g \"max\"")] {
                let r = Row(); store.context.insert(r); r.category = c
                for (col, t) in [(name, n), (dose, d)] {
                    let cell = Cell(text: t); store.context.insert(cell); cell.row = r; cell.column = col
                }
            }
            try? store.context.save()
            let cols = [name, dose]
            let rows = (c.rows ?? []).map { r in cols.map { col in (r.cells ?? []).first { $0.column === col }?.text ?? "" } }
            let table = CSVTable(header: cols.map(\.name), rows: rows)
            let back = try parseCSV(writeCSV(table))
            let hits = search(back.rows.map { SearchRow(id: UUID(), name: $0[0], otherCells: Array($0.dropFirst())) }, text: "amox", scope: .names)
            let duplicate: Bool = { if case .failure(.duplicate) = checkCategoryName("self TEST", existing: store.active().map(\.name)) { return true } else { return false } }()
            let ok = back == table && hits.count == 1 && store.rowCount(c) == 2 && duplicate
            report = ok ? "Round trip OK: \(store.active().count) category, \(store.rowCount(c)) rows, search found \(hits.count), duplicate refused"
                        : "Round trip FAILED"
        } catch { report = "Round trip FAILED: \(error)" }
        if let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first {
            try? report.write(to: dir.appendingPathComponent("selftest.txt"), atomically: true, encoding: .utf8)
        }
    }
}

/// Test data for the screen tests (-uitest only). Made-up words, never real notes.
@MainActor enum UITestSeed {
    static func run(_ store: CategoryStore) {
        let args = CommandLine.arguments
        if let i = args.firstIndex(of: "-uitest-seed"), i + 1 < args.count, let n = Int(args[i + 1]) {
            for k in 1...max(n, 1) where n > 0 { _ = try? store.add(name: "Category \(k)") }
        }
        if args.contains("-uitest-sample") {
            if let c = try? store.add(name: "Sample") {
                for _ in 0..<3 { let r = Row(); store.context.insert(r); r.category = c }
                try? store.context.save()
            }
        }
        if args.contains("-uitest-columns") { seedColumns(store) }
        if args.contains("-uitest-search") { seedSearch(store) }
        if args.contains("-uitest-second") { seedSecond(store) }
        if let i = args.firstIndex(of: "-uitest-many"), i + 1 < args.count, let n = Int(args[i + 1]) { seedMany(store, n) }
        if args.contains("-uitest-long") {
            _ = try? store.add(name: String(repeating: "Very long category name ", count: 4).trimmingCharacters(in: .whitespaces))
        }
    }

    /// One category with three more columns and 7 rows; 6 of them have text under Route. Made up.
    private static func seedColumns(_ store: CategoryStore) {
        guard let c = try? store.add(name: "Sample medicines") else { return }
        let columns = ColumnStore(context: store.context)
        let extra = ["Dosage", "Route", "Side effect"].compactMap { try? columns.add($0, to: c) }
        let all = [columns.active(c)[0]] + extra
        for i in 1...7 {
            let r = Row(); store.context.insert(r); r.category = c
            let texts = ["Sample \(i)", "Dose text \(i)\nsecond line", i == 7 ? "" : "Route text \(i)", "Effect text \(i)"]
            for (col, t) in zip(all, texts) {
                let cell = Cell(text: t); store.context.insert(cell); cell.row = r; cell.column = col
            }
        }
        try? store.context.save()
    }

    /// Conditions for the search tests (F4). Made up.
    private static func seedSearch(_ store: CategoryStore) {
        add(store, "Sample conditions", columns: ["Treatment", "Observations"], rows: [
            ["Malaria", "Treatment note one", "note"],
            ["Anemia", "Treatment note two", "can follow malaria"],
            ["Cerebral malaria", "Treatment note three", ""],
            ["Pénicilline allergy", "Avoid it", ""],
            ["Crohn's disease", "Treatment note four", ""],
        ], preview: true)
    }

    /// A second category that shares a name with `seedSearch`, for the search on the first screen (F6). Made up.
    private static func seedSecond(_ store: CategoryStore) {
        add(store, "Sample remedies", columns: ["Use"], rows: [
            ["Malaria", "Remedy note one"],
            ["Quinine", "Remedy for malaria"],
        ], preview: true)
    }

    private static func seedMany(_ store: CategoryStore, _ n: Int) {
        let long = String(repeating: "a made-up line of notes\n", count: 8)
        add(store, "Many rows", columns: ["Dosage", "Route", "Side effect"],
            rows: (1...max(n, 1)).map { ["Entry \($0)", long, "by mouth", long] }, preview: true)
    }

    private static func add(_ store: CategoryStore, _ name: String, columns names: [String], rows: [[String]], preview: Bool) {
        guard let c = try? store.add(name: name) else { return }
        let columns = ColumnStore(context: store.context)
        let extra = names.compactMap { try? columns.add($0, to: c) }
        let all = [columns.active(c)[0]] + extra
        for texts in rows {
            let r = Row(); store.context.insert(r); r.category = c
            for (col, t) in zip(all, texts) where !t.isEmpty {
                let cell = Cell(text: t); store.context.insert(cell); cell.row = r; cell.column = col
            }
        }
        if preview { c.previewColumnID = extra.first?.id }
        try? store.context.save()
    }
}
