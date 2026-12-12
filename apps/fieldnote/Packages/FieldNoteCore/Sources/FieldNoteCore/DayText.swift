import Foundation

/// The one way a date is written in the app (F5.2): 3 Nov 2026. Always English month names, whatever the
/// device is set to, like the rest of the app; the day is the day where the device is.
public func dayText(_ date: Date, timeZone: TimeZone = .current) -> String {
    let format = DateFormatter()
    format.locale = Locale(identifier: "en_US_POSIX")   // also keeps the Gregorian calendar and "Sep", not "Sept"
    format.timeZone = timeZone
    format.dateFormat = "d MMM yyyy"
    return format.string(from: date)
}
