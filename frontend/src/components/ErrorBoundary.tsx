'use client';

import { Component, ReactNode } from 'react';

interface Props { children: ReactNode }
interface State { hasError: boolean; message: string }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(e: Error): State {
    return { hasError: true, message: e.message };
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen flex items-center justify-center px-6 bg-slate-950">
        <div className="text-center max-w-sm">
          <div className="text-4xl mb-4">⚠️</div>
          <h1 className="text-base font-semibold text-slate-200 mb-2">Something went wrong</h1>
          <p className="text-xs text-slate-500 mb-6">{this.state.message}</p>
          <button
            onClick={() => { this.setState({ hasError: false, message: '' }); window.location.href = '/'; }}
            className="px-5 py-2.5 text-sm bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl transition-colors"
          >
            Return home
          </button>
        </div>
      </div>
    );
  }
}
