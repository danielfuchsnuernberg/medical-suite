import Foundation

public enum NameProblem: Error, Equatable, Sendable {
    case empty, duplicate, tooLong

    /// The words shown beside the field (F1.2, F1.3).
    public var message: String {
        switch self {
        case .empty: "Please type a name"
        case .duplicate: "That name is already used"
        case .tooLong: "That name is too long (\(Limits.maxNameLength) letters at most)"
        }
    }
}

public enum Limits {
    public static let maxNameLength = 100
}

/// Checks a category name. Returns the cleaned name (spaces at the ends removed).
/// `existing` are the other names in use (deleted ones excluded by the caller). Case and accents do not make a name "different".
public func checkCategoryName(_ raw: String, existing: [String]) -> Result<String, NameProblem> {
    let name = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    if name.isEmpty { return .failure(.empty) }
    if name.count > Limits.maxNameLength { return .failure(.tooLong) }
    let key = normalize(name)
    if existing.contains(where: { normalize($0) == key }) { return .failure(.duplicate) }
    return .success(name)
}

/// Column names follow the same rules; `existing` are the other columns of the same category.
public func checkColumnName(_ raw: String, existing: [String]) -> Result<String, NameProblem> {
    checkCategoryName(raw, existing: existing)
}

/// Text pasted into a one-line name field: each run of line breaks becomes one space, also at the start
/// and end, so words never stick together. Saving trims the outer spaces.
public func oneLine(_ text: String) -> String {
    var out = "", broke = false
    for character in text {
        if character.isNewline { broke = true; continue }
        if broke { out += " "; broke = false }
        out.append(character)
    }
    return broke ? out + " " : out
}
