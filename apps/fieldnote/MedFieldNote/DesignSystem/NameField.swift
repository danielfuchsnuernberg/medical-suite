import SwiftUI
import UIKit
import FieldNoteCore

/// A name is one line, shown in full: the text wraps, but no line break ever gets into it (MD9-B1, B2).
/// UIKit, because SwiftUI's wrapping field lets Return and pasted line breaks into the text first.
/// `text` is the starting text; later changes go from the field to `text` only.
/// Return or Done calls `done`. Pasted or dropped line breaks become spaces before they are inserted.
struct NameField: UIViewRepresentable {
    let label: String
    @Binding var text: String
    let done: () -> Void

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> UITextView {
        let view = FocusingTextView()
        view.delegate = context.coordinator
        view.pasteDelegate = context.coordinator
        view.font = .preferredFont(forTextStyle: .body)
        view.adjustsFontForContentSizeCategory = true
        view.textColor = .label
        view.tintColor = UIColor(Theme.accent)
        view.backgroundColor = .clear
        view.textContainerInset = .zero
        view.textContainer.lineFragmentPadding = 0
        view.isScrollEnabled = false            // grows with its text; the form scrolls
        view.returnKeyType = .done
        view.autocorrectionType = .no
        view.spellCheckingType = .no
        view.inlinePredictionType = .no
        view.smartInsertDeleteType = .no
        view.accessibilityLabel = label
        view.accessibilityIdentifier = "column-field"
        view.text = text
        view.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        return view
    }

    /// The view owns the text once it is made. Never write `text` back into it: that copy can be a keystroke
    /// behind, and writing it back loses letters and moves the cursor (seen 12 Dec 2026).
    func updateUIView(_ view: UITextView, context: Context) {
        context.coordinator.field = self
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: UITextView, context: Context) -> CGSize? {
        guard let width = proposal.width, width.isFinite else { return nil }
        let fit = uiView.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude))
        return CGSize(width: width, height: fit.height)
    }

    @MainActor final class Coordinator: NSObject, UITextViewDelegate, UITextPasteDelegate {
        var field: NameField
        init(_ field: NameField) { self.field = field }

        func textView(_ view: UITextView, shouldChangeTextIn range: NSRange, replacementText new: String) -> Bool {
            guard new.contains(where: \.isNewline) else { return true }
            if new == "\n" {
                // One turn later: the key press is over before the sheet closes.
                DispatchQueue.main.async { self.field.done() }
            } else {
                view.selectedRange = range
                view.insertText(oneLine(new))
                field.text = view.text
            }
            return false
        }

        func textViewDidChange(_ view: UITextView) { field.text = view.text }

        /// Paste and drop: cleaned before the view sees it, so a pasted line break alone is not taken as Return.
        func textPasteConfigurationSupporting(_ supporting: any UITextPasteConfigurationSupporting,
                                              transform item: any UITextPasteItem) {
            guard item.itemProvider.canLoadObject(ofClass: NSString.self) else { return item.setDefaultResult() }
            nonisolated(unsafe) let item = item
            _ = item.itemProvider.loadObject(ofClass: NSString.self) { object, _ in
                let pasted = object as? String
                DispatchQueue.main.async {
                    if let pasted { item.setResult(string: oneLine(pasted)) } else { item.setNoResult() }
                }
            }
        }
    }
}

/// Takes the keyboard once, as soon as it is on screen.
private final class FocusingTextView: UITextView {
    private var focusedOnce = false
    override func didMoveToWindow() {
        super.didMoveToWindow()
        guard window != nil, !focusedOnce else { return }
        focusedOnce = true
        DispatchQueue.main.async { self.becomeFirstResponder() }
    }
}
