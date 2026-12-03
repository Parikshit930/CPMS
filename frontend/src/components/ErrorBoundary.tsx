import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './ui/button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FBF9F6] dark:bg-[#131412] px-4">
          <div className="glass-box max-w-md w-full p-8 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-full bg-destructive/15 text-destructive flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-headline text-2xl font-semibold text-[#1B1C1A] dark:text-[#E4E2DF]">
              Something went wrong
            </h1>
            <p className="text-sm text-[#44474D] dark:text-[#C4C6CE]">
              An unexpected error occurred while rendering this view. Please reload the page to continue.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button onClick={() => window.location.reload()} className="gap-2">
                <RotateCcw className="w-4 h-4" /> Reload Page
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  window.location.href = '/';
                }}
              >
                Go Home
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
