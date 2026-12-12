import SwiftUI
import UIKit

/// A field for long text with line breaks (F3.2). It grows with its text; the screen around it scrolls.
/// UIKit, so the keyboard can be told to change nothing on its own: no autocorrect, no curly quotes, no long dashes.
/// `text` is the starting text; later changes go from the field to `text` only.
struct LongTextField: UIViewRepresentable {
    let label: String
    let identifier: String
    @Binding var text: String
    var focusAtStart = false

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> UITextView {
        let view: UITextView = focusAtStart ? FocusingTextView() : UITextView()
        view.delegate = context.coordinator
        view.font = .preferredFont(forTextStyle: .body)
        view.adjustsFontForContentSizeCategory = true
        view.textColor = .label
        view.tintColor = UIColor(Theme.accent)
        view.backgroundColor = .clear
        view.textContainerInset = .zero
        view.textContainer.lineFragmentPadding = 0
        view.textLayoutManager?.delegate = context.coordinator
        view.isScrollEnabled = false
        view.autocorrectionType = .no
        view.inlinePredictionType = .no
        view.smartQuotesType = .no
        view.smartDashesType = .no
        view.smartInsertDeleteType = .no
        if #available(iOS 18.0, *) { view.mathExpressionCompletionType = .no }
        view.accessibilityLabel = label
        view.accessibilityIdentifier = identifier
        view.text = text
        view.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        return view
    }

    /// The view owns the text once it is made. Never write `text` back into it (MD9-B8).
    func updateUIView(_ view: UITextView, context: Context) {
        context.coordinator.field = self
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: UITextView, context: Context) -> CGSize? {
        guard let width = proposal.width, width.isFinite else { return nil }
        let fit = uiView.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude))
        return CGSize(width: width, height: fit.height)
    }

    @MainActor final class Coordinator: NSObject, UITextViewDelegate, NSTextLayoutManagerDelegate {
        var field: LongTextField
        init(_ field: LongTextField) { self.field = field }

        /// A long word breaks without a hyphen: one that is not in the text could read as a minus in a dose.
        nonisolated func textLayoutManager(_ manager: NSTextLayoutManager, shouldBreakLineBefore location: any NSTextLocation,
                                           hyphenating: Bool) -> Bool { !hyphenating }

        func textViewDidChange(_ view: UITextView) {
            field.text = view.text
            showCursor(view)
        }

        /// The field grows downwards, so the screen follows the line being written: one turn later, when the
        /// new height is laid out, and once more for a large paste that takes longer.
        private func showCursor(_ view: UITextView) {
            scrollToCursor(view, after: 0)
            scrollToCursor(view, after: 0.2)
        }

        private func scrollToCursor(_ view: UITextView, after delay: Double) {
            DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
                guard view.isFirstResponder, let end = view.selectedTextRange?.end else { return }
                var parent = view.superview
                while let p = parent, !(p is UIScrollView) { parent = p.superview }
                guard let scroll = parent as? UIScrollView else { return }
                scroll.layoutIfNeeded()
                let caret = view.convert(view.caretRect(for: end), to: scroll)
                scroll.scrollRectToVisible(caret.insetBy(dx: 0, dy: -24), animated: false)
            }
        }
    }
}
