import SwiftUI
import UIKit

/// Text to read on the card (F5.4, F5.5): wraps fully, keeps its line breaks, and any part of it can be
/// selected and copied. UIKit, because SwiftUI's own selectable text can only copy all of it.
struct ReadingText: UIViewRepresentable {
    let text: String
    let label: String
    let identifier: String
    var title = false
    @Environment(\.dynamicTypeSize) private var textSize   // a new text size measures the view again

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> UITextView {
        let view = UITextView()
        view.isEditable = false
        view.isScrollEnabled = false
        view.adjustsFontForContentSizeCategory = true
        view.tintColor = UIColor(Theme.accent)
        view.backgroundColor = .clear
        view.textContainerInset = .zero
        view.textContainer.lineFragmentPadding = 0
        view.textLayoutManager?.delegate = context.coordinator
        view.accessibilityLabel = label
        view.accessibilityIdentifier = identifier
        if title { view.accessibilityTraits.insert(.header) }
        view.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        return view
    }

    /// Nothing is typed here, so writing the text in is safe; it changes after an edit.
    func updateUIView(_ view: UITextView, context: Context) {
        guard view.text != text else { return }
        view.text = text
        view.font = font
        view.textColor = .label
    }

    private var font: UIFont {
        guard title else { return .preferredFont(forTextStyle: .body) }
        let plain = UIFontDescriptor.preferredFontDescriptor(withTextStyle: .title2)
        return UIFont(descriptor: plain.withSymbolicTraits(.traitBold) ?? plain, size: 0)
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: UITextView, context: Context) -> CGSize? {
        guard let width = proposal.width, width.isFinite else { return nil }
        let fit = uiView.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude))
        return CGSize(width: width, height: fit.height)
    }

    final class Coordinator: NSObject, NSTextLayoutManagerDelegate {
        /// A long word breaks without a hyphen, as in the form (MD9-B11).
        func textLayoutManager(_ manager: NSTextLayoutManager, shouldBreakLineBefore location: any NSTextLocation,
                               hyphenating: Bool) -> Bool { !hyphenating }
    }
}
