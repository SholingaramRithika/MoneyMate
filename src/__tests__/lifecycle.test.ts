import { describe, expect, it } from 'vitest';
import { decideBackAction, registerBackHandler, runBackHandlers } from '../native/lifecycle';

describe('back button decision', () => {
  it('closes an open dialog first', () => {
    expect(decideBackAction({ handled: true, pathname: '/transactions', canGoBack: true })).toBe('handled');
  });
  it('goes back in history on an inner page', () => {
    expect(decideBackAction({ handled: false, pathname: '/budgets', canGoBack: true })).toBe('history');
  });
  it('goes to the dashboard when there is no history on an inner page', () => {
    expect(decideBackAction({ handled: false, pathname: '/settings', canGoBack: false })).toBe('home');
  });
  it('minimises the app from the dashboard rather than closing it', () => {
    expect(decideBackAction({ handled: false, pathname: '/', canGoBack: false })).toBe('minimize');
  });
});

describe('back handler registry', () => {
  it('runs the most recently registered handler first and stops once one consumes the press', () => {
    const calls: string[] = [];
    const unregisterOuter = registerBackHandler(() => { calls.push('outer'); return true; });
    const unregisterInner = registerBackHandler(() => { calls.push('inner'); return true; });
    expect(runBackHandlers()).toBe(true);
    expect(calls).toEqual(['inner']);
    unregisterInner();
    unregisterOuter();
  });

  it('falls through to earlier handlers when a later one does not consume the press', () => {
    const calls: string[] = [];
    const u1 = registerBackHandler(() => { calls.push('first'); return true; });
    const u2 = registerBackHandler(() => { calls.push('second'); return false; });
    expect(runBackHandlers()).toBe(true);
    expect(calls).toEqual(['second', 'first']);
    u1(); u2();
  });

  it('does not run a handler after it is unregistered', () => {
    const calls: string[] = [];
    const unregister = registerBackHandler(() => { calls.push('x'); return true; });
    unregister();
    expect(runBackHandlers()).toBe(false);
    expect(calls).toEqual([]);
  });
});
