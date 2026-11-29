import { Component } from "react";
import { startAgain } from "../state/useDoor.js";

// Security gate 8 (failing safely): if a screen breaks, a plain message shows instead of a blank or half-drawn screen.
// Nothing from the broken screen is saved, no technical details are shown (they go to the console only), and nothing is
// granted: whoever is signed in stays exactly as the ordinary rules allow. "Go back to Home" draws the screens afresh.
export default class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { broken: false }; }
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(error, info) { console.error("A screen broke:", error, info && info.componentStack); }
  componentDidUpdate(prev) { if (this.state.broken && prev.resetKey !== this.props.resetKey) this.setState({ broken: false }); }
  render() {
    if (!this.state.broken) return this.props.children;
    const { onHome, homeLabel = "Go back to Home", part } = this.props;
    // B156: one part of the window (the menu, the search, the banners) breaks alone; the rest, and Sign out, keep working
    if (part) return <span className="muted small" role="alert" data-testid="part-broke">{part} couldn't be shown.</span>;
    return (
      <div className="placeholder" role="alert" data-testid="screen-broke">
        <h2>Something went wrong on this screen.</h2>
        <p>Nothing was saved from it. {onHome ? "Go back to Home." : "Start the screen again."}</p>
        <button type="button" className="btn primary" style={{ marginTop: 12 }} onClick={() => { this.setState({ broken: false }); if (onHome) onHome(); else startAgain(); }}>{onHome ? homeLabel : "Start again"}</button>
      </div>
    );
  }
}
