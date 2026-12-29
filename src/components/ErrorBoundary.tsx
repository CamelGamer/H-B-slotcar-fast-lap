import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Er is een onverwachte fout opgetreden.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      let readableMessage = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && typeof parsed.error === 'string') {
          readableMessage = parsed.error.includes('Missing or insufficient permissions')
            ? 'Geen toegang tot deze gegevens in de database. Log opnieuw in met een geverifieerd Google-account.'
            : parsed.error;
        }
      } catch {
        // Keep raw message
      }

      return (
        <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E4E7EC] rounded-xl p-8 text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-[#FEF2F2] flex items-center justify-center text-[#C81E24] mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[#111827] mb-2">Er ging iets mis</h1>
            <p className="text-sm text-[#4B5563] mb-6 leading-relaxed">{readableMessage}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Opnieuw laden
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
