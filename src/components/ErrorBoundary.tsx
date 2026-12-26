import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#F8F7F4] text-[#111113] flex items-center justify-center px-4"
        >
          <div className="max-w-md w-full bg-white border-2 border-[#111113] rounded-2xl p-6 shadow-brutal-lg text-center space-y-4">
            <h1 className="text-xl font-black">حصل خطأ غير متوقع</h1>
            <p className="text-sm font-semibold text-[#111113]/75">
              يرجى إعادة تحميل الصفحة والمحاولة مرة أخرى.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-editorial px-6 py-2.5 rounded-xl text-sm font-black cursor-pointer"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
