import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Erro inesperado ao renderizar a aplicação.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f7f8fa] dark:bg-[#160305] px-6 py-12">
          <div className="max-w-md w-full bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl p-8 space-y-4">
            <h1 className="text-xl font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
              Algo saiu do esperado
            </h1>
            <p className="text-sm text-[#526071] dark:text-[#bfa3a5] leading-relaxed">
              Não foi possível carregar esta tela. Recarregue a página para tentar novamente.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium text-white bg-[#8a6100] rounded-lg hover:bg-[#6f4e00] transition-colors"
            >
              Recarregar
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
