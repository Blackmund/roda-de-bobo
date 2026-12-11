import React from 'react';
import { isStaleBuildError, reloadForNewVersion } from '../utils/staleBuild';

interface Props {
  /** muda quando a tela muda (tela + jogo): a protecao zera sozinha ao trocar de tela */
  resetKey: string;
  /** onde esta (para o log): 'tv' ou 'celular' */
  where: 'tv' | 'celular';
  /** volta ao lobby mantendo a sala (codigo, jogadores e sessao) */
  onBackToLobby: () => void;
  backLabel?: string;
  children: React.ReactNode;
}

interface State {
  error: Error | null;
  key: string;
}

/**
 * Protecao contra erros por tela, na TV e no celular: um erro numa tela de jogo nao derruba o app inteiro.
 * Mostra o aviso e um botao "Voltar ao lobby", que leva ao lobby sem perder a sala.
 */
export class ScreenErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null, key: this.props.resetKey };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    // trocou de tela: tenta de novo
    if (props.resetKey !== state.key) return { error: null, key: props.resetKey };
    return null;
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Página de antes da publicação pedindo um arquivo que já não existe: recarrega uma vez em vez de mostrar o erro.
    if (isStaleBuildError(error) && reloadForNewVersion()) return;
    console.error(`[roda-de-bobo] erro na tela (${this.props.where}, ${this.props.resetKey}):`, error, info.componentStack);
  }

  private back = () => {
    this.setState({ error: null });
    this.props.onBackToLobby();
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        role="alert"
        data-testid="screen-error"
        className="min-h-[50dvh] w-full flex flex-col items-center justify-center gap-4 p-6 text-center text-white bg-[#07080d]"
      >
        <span className="font-anton text-3xl uppercase tracking-wide text-[#FFE600]">Ops! Esta tela travou.</span>
        <p className="max-w-md text-base leading-snug text-slate-200">
          A sala continua aberta, com os mesmos jogadores e o placar da sessão.
        </p>
        <button
          type="button"
          onClick={this.back}
          data-testid="screen-error-back"
          className="rdb-btn rdb-btn--amber min-h-[48px] px-6"
        >
          {this.props.backLabel || 'Voltar ao lobby'}
        </button>
      </div>
    );
  }
}
