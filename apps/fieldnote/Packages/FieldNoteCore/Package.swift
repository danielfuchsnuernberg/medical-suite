// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "FieldNoteCore",
    platforms: [.iOS(.v18), .macOS(.v15)],
    products: [.library(name: "FieldNoteCore", targets: ["FieldNoteCore"])],
    targets: [
        .target(name: "FieldNoteCore"),
        .testTarget(name: "FieldNoteCoreTests", dependencies: ["FieldNoteCore"]),
    ]
)
