import SwiftUI

/// The main button: filled Cherry Red, white text (LAYOUT-RULES).
struct PrimaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.semibold))
            .frame(maxWidth: .infinity, minHeight: 44)
            .foregroundStyle(.white)
            .background(Theme.fill.opacity(configuration.isPressed ? 0.8 : 1), in: RoundedRectangle(cornerRadius: 12))
    }
}

/// Delete: Cherry Red like everything else (Danny, question 4 = B), told apart from the main button
/// by the outline, the trash icon and the action in words.
struct DeleteButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.semibold))
            .frame(maxWidth: .infinity, minHeight: 44)
            .foregroundStyle(Theme.accent)
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.accent, lineWidth: 2))
            .opacity(configuration.isPressed ? 0.6 : 1)
    }
}

struct SecondaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body)
            .frame(maxWidth: .infinity, minHeight: 44)
            .foregroundStyle(.primary)
            .opacity(configuration.isPressed ? 0.6 : 1)
    }
}
