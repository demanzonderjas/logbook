import SwiftUI
import Capacitor
import WebKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        LogbookBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// On a Mac (the iPad app running as "Designed for iPad") the page renders at 100%,
/// which reads small on a desktop screen. Zoom the web view in there, and let
/// ⌘+ / ⌘− / ⌘0 adjust it, remembering the choice. iPhone and iPad are untouched.
final class LogbookBridgeViewController: CAPBridgeViewController {
    private static let zoomKey = "macPageZoom"
    private static let defaultZoom: CGFloat = 1.15
    private static let zoomRange: ClosedRange<CGFloat> = 0.8...2.0

    private var isOnMac: Bool { ProcessInfo.processInfo.isiOSAppOnMac }

    private var zoom: CGFloat {
        get {
            let saved = UserDefaults.standard.double(forKey: Self.zoomKey)
            return saved > 0 ? CGFloat(saved) : Self.defaultZoom
        }
        set {
            let clamped = min(max(newValue, Self.zoomRange.lowerBound), Self.zoomRange.upperBound)
            UserDefaults.standard.set(Double(clamped), forKey: Self.zoomKey)
            webView?.pageZoom = clamped
        }
    }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        if isOnMac { webView?.pageZoom = zoom }
        // The web clipboard API doesn't reliably reach the system pasteboard from this
        // web view (notably on a Mac), so the page copies through UIPasteboard instead:
        // window.webkit.messageHandlers.copyText.postMessage(text)
        webView?.configuration.userContentController.add(CopyTextHandler(), name: "copyText")
    }

    override var keyCommands: [UIKeyCommand]? {
        guard isOnMac else { return super.keyCommands }
        return (super.keyCommands ?? []) + [
            UIKeyCommand(title: "Zoom In", action: #selector(zoomIn), input: "+", modifierFlags: .command),
            UIKeyCommand(title: "Zoom In", action: #selector(zoomIn), input: "=", modifierFlags: .command),
            UIKeyCommand(title: "Zoom Out", action: #selector(zoomOut), input: "-", modifierFlags: .command),
            UIKeyCommand(title: "Actual Size", action: #selector(resetZoom), input: "0", modifierFlags: .command),
        ]
    }

    @objc private func zoomIn() { zoom += 0.1 }
    @objc private func zoomOut() { zoom -= 0.1 }
    @objc private func resetZoom() { zoom = Self.defaultZoom }
}

/// Receives text from the page and puts it on the system pasteboard.
private final class CopyTextHandler: NSObject, WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let text = message.body as? String else { return }
        UIPasteboard.general.string = text
    }
}
