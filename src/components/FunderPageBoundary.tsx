import { Component, type ReactNode } from 'react';

export class FunderPageBoundary extends Component<{ children: ReactNode; onPulse: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <section role="alert" className="space-y-4 rounded-xl border border-[#DCE3E7] bg-white p-6">
      <h1 className="text-2xl">This view could not load</h1>
      <p className="text-sm text-[#46565E]">Reload to try again. Your programme and filters stay in the address.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => window.location.reload()} className="rounded-lg bg-[#0B4A7D] px-4 py-2 text-sm font-semibold text-white">Reload view</button>
        <button type="button" onClick={this.props.onPulse} className="rounded-lg border border-[#C3CDD2] px-4 py-2 text-sm font-semibold text-[#0B4A7D]">Return to Pulse</button>
      </div>
    </section>;
  }
}
