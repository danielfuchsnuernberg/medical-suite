import SwiftUI
import UIKit

/// Colour tokens from docs/md9/design/LAYOUT-RULES.md. Light and dark values; contrast measured there.
enum Theme {
    /// Cherry Red for text and icons on the page background.
    static let accent = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: 0xFF5A6E) : UIColor(hex: 0xB3122F) })
    /// Cherry Red as a button fill (white text on it, 4.5:1 or better).
    static let fill = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: 0xD62F4B) : UIColor(hex: 0xB3122F) })
    /// Second line of text (previews, hints): 6:1 on the page, where the system's grey is weaker.
    static let muted = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: 0xA1A1A8) : UIColor(hex: 0x636366) })
    /// The background of a switch.
    static let track = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: 0x1C1C1E) : UIColor(hex: 0xECEEF0) })
}

extension UIColor {
    convenience init(hex: Int) {
        self.init(red: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
                  blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
    }
}
