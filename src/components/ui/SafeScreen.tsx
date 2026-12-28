/** Catches a screen that breaks. Without this one error takes the whole app off the page; with it the rest of Zuno carries on, and there is a way back. */
import { Component, type ReactNode } from "react";

interface Props { /** What stopped, as in "The game stopped." */ what: string; /** Where the button goes. */ back?: string; /** Something nobody needs to stop for, like a film: when it breaks, `onBack` is called at once and nothing is said. */ quiet?: boolean; onBack: () => void; children: ReactNode }
export class SafeScreen extends Component<Props, { broke: string | null }> {
  state = { broke: null as string | null };
  static getDerivedStateFromError(e: unknown) { return { broke: e instanceof Error ? e.message : String(e) }; }
  componentDidCatch(e: unknown) { console.error(`${this.props.what} stopped:`, e); if (this.props.quiet) this.props.onBack(); }
  render() {
    if (this.state.broke === null) return this.props.children;
    if (this.props.quiet) return null;
    return (
      <main role="alert" style={{ minHeight: "60vh", display: "grid", placeContent: "center", justifyItems: "center", gap: 14, padding: 24, textAlign: "center" }}>
        <h1 style={{ margin: 0, fontSize: 30 }}>{this.props.what} stopped</h1>
        <p style={{ margin: 0, maxWidth: "46ch" }}>Something went wrong on this screen. Everything you had saved is still there.</p>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10 }}>
          <button type="button" className="btn btn-primary" autoFocus onClick={() => { this.setState({ broke: null }); this.props.onBack(); }}>{this.props.back ?? "Go back"}</button>
          <button type="button" className="btn btn-secondary" onClick={() => this.setState({ broke: null })}>Try again</button>
        </div>
        <small style={{ opacity: 0.7, maxWidth: "60ch", overflowWrap: "anywhere" }}>{this.state.broke}</small>
      </main>
    );
  }
}
