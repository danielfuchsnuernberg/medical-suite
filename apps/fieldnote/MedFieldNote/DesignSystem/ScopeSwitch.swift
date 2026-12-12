import SwiftUI
import FieldNoteCore

/// Names | All columns (F4). Choosing changes colour only, so nothing moves (design rule S2).
/// Side by side; one under the other when the text size leaves no room, so a label never breaks.
struct ScopeSwitch: View {
    @Binding var scope: Scope

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 4) { buttons }
            VStack(spacing: 4) { buttons }
        }
        .padding(4)
        .background(Theme.track, in: RoundedRectangle(cornerRadius: 12))
    }

    @ViewBuilder private var buttons: some View {
        button("Names", .names, id: "scope-names")
        button("All columns", .allColumns, id: "scope-all")
    }

    private func button(_ title: String, _ value: Scope, id: String) -> some View {
        let selected = scope == value
        return Button { scope = value } label: {
            // Never cut: a half that is too small for its words takes the room it needs from the other (MD9-B30).
            Text(title).font(.body).lineLimit(1).fixedSize(horizontal: true, vertical: false)
                .padding(.horizontal, 8)
                .frame(maxWidth: .infinity, minHeight: 44)
                .foregroundStyle(selected ? Color.white : Color.primary)
                .background(selected ? Theme.fill : .clear, in: RoundedRectangle(cornerRadius: 8))
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
        .accessibilityIdentifier(id)
    }
}
