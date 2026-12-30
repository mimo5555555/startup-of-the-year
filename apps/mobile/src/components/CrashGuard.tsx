import { Component, type ErrorInfo, type ReactNode } from 'react';
import { dirOf, translate } from '../i18n';
import { useStore } from '../store';
import { useUi } from '../ui';

interface Props {
  /** the screen on show: leaving it is a fresh start */
  screen?: string;
  children: ReactNode;
}

/**
 * A screen that fails takes itself down, not the game: without this React removes everything and leaves a blank page. The progress is saved
 * after every step, so the card says so and leads back to the street. Around the whole app (no `screen`) there is no street to go back to:
 * the card opens the page again.
 */
export class CrashGuard extends Component<Props, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[crash]', this.props.screen ?? 'app', error, info.componentStack);
  }

  override componentDidUpdate(prev: Props) {
    if (this.state.failed && prev.screen !== this.props.screen) this.setState({ failed: false });
  }

  private back = () => {
    if (!this.props.screen) return location.reload();
    // whatever the failed screen was asked to show must not be asked for again
    const ui = useUi.getState();
    ui.clearRequests();
    ui.closeWord();
    useStore.getState().go(useStore.getState().profile ? 'world' : 'onboarding');
    this.setState({ failed: false });
  };

  override render() {
    if (!this.state.failed) return this.props.children;
    const lang = useStore.getState().uiLang;
    return (
      <div className="crash" dir={dirOf(lang)} role="alert" data-crash>
        <h1>{translate(lang, 'crash.title')}</h1>
        <p>{translate(lang, 'crash.saved')}</p>
        <button className="btn primary" onClick={this.back}>
          {translate(lang, this.props.screen ? 'crash.back' : 'crash.reload')}
        </button>
      </div>
    );
  }
}
