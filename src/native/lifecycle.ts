import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { isNativeApp } from './bridge';

/*
 * Android shell integration: status bar, splash screen and the hardware back button.
 * Every call is a no-op in a browser, so the PWA behaves exactly as before.
 */

type BackHandler = () => boolean; // return true when the handler consumed the press (e.g. closed a dialog)
const handlers: BackHandler[] = [];

/** Open dialogs register here so the back button closes them before it navigates. Returns an unregister function. */
export function registerBackHandler(handler: BackHandler): () => void {
  handlers.push(handler);
  return () => {
    const i = handlers.indexOf(handler);
    if (i >= 0) handlers.splice(i, 1);
  };
}

/** Runs registered handlers, most recent first. Returns true as soon as one consumes the press. */
export function runBackHandlers(): boolean {
  for (let i = handlers.length - 1; i >= 0; i--) {
    if (handlers[i]()) return true;
  }
  return false;
}

/** Pure decision used by the back button. Exported so it can be tested without Android. */
export function decideBackAction(args: { handled: boolean; pathname: string; canGoBack: boolean }): 'handled' | 'history' | 'home' | 'minimize' {
  if (args.handled) return 'handled';
  if (args.pathname !== '/' && args.canGoBack) return 'history';
  if (args.pathname !== '/') return 'home';
  return 'minimize';
}

let shellInitialised = false;

/** Runs once per app session. React StrictMode mounts components twice in development, so guard against duplicate listeners. */
export async function initNativeShell(navigateHome: () => void): Promise<void> {
  if (!isNativeApp() || shellInitialised) return;
  shellInitialised = true;

  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: '#087f5b' });
    await StatusBar.setStyle({ style: Style.Dark });
  } catch {
    // Status bar styling is cosmetic; a failure must not stop the app from starting.
  }

  await App.addListener('backButton', () => {
    const handled = runBackHandlers();
    const action = decideBackAction({
      handled,
      pathname: window.location.pathname,
      canGoBack: window.history.length > 1,
    });
    if (action === 'history') window.history.back();
    else if (action === 'home') navigateHome();
    else if (action === 'minimize') void App.minimizeApp();
  });
}

export async function hideSplash(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await SplashScreen.hide();
  } catch {
    // Splash hiding is best-effort.
  }
}

/** Subscribes to app foreground / background changes. Returns an unsubscribe function. */
export async function onAppActiveChange(cb: (isActive: boolean) => void): Promise<() => void> {
  if (!isNativeApp()) return () => {};
  const handle = await App.addListener('appStateChange', ({ isActive }) => cb(isActive));
  return () => {
    void handle.remove();
  };
}
