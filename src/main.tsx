import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AuthProvider } from './contexts/AuthContext.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class RootErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  public componentDidCatch(error: Error): void {
    console.error('RootErrorBoundary caught error:', error);
  }

  public render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-screen bg-zinc-950 text-zinc-100 font-mono flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-zinc-900 border border-red-700/70 rounded-lg p-6 shadow-2xl space-y-4">
            <div className="text-xs font-black tracking-widest text-red-400 uppercase">
              TACTICAL DISPLAY FAULT DETECTED
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              A subsystem encountered an unexpected runtime error: <span className="text-amber-300">{this.state.message}</span>
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs rounded uppercase tracking-wider cursor-pointer"
            >
              REBOOT COMMAND INTERFACE
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Tier 1 Demo Key Quota Defense: detect Google Maps JS API auth/quota failures globally
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

createRoot(document.getElementById('root')!).render(
  <RootErrorBoundary>
    <AuthProvider>
      <App />
    </AuthProvider>
  </RootErrorBoundary>
);
