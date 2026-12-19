import { AlertTriangle, Home } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { reportErrorSafely } from "../lib/telemetry";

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
    reportErrorSafely(error, { componentStack: info.componentStack });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-12 max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <AlertTriangle className="mx-auto h-10 w-10 text-[#E63946]" />
          <h1 className="mt-3 font-display text-xl font-extrabold text-[#14213D]">
            Something went wrong / कुछ गड़बड़ हो गई
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Your saved records are safe. Please return to the Dashboard and try again.
          </p>
          <a
            href="/dashboard"
            onClick={() => this.setState({ hasError: false })}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#20C997] px-5 py-2.5 text-sm font-bold text-[#14213D]"
          >
            <Home className="h-4 w-4" />
            Back to Dashboard
          </a>
        </div>
      );
    }
    return this.props.children;
  }
}
