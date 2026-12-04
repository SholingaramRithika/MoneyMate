import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// The settings panel only renders in the native app. The bridge is mocked to report native, and each context is
// replaced by a fixed value. The test checks what the panel shows, not how the native plugin behaves.
const { setMonitoredApps } = vi.hoisted(() => ({ setMonitoredApps: vi.fn(async () => {}) }));
vi.mock('../native/bridge', () => ({
  isNativeApp: () => true,
  PennyPilotNative: { setMonitoredApps, openNotificationAccessSettings: vi.fn(async () => {}) },
}));
vi.mock('../context/FinanceContext', () => ({
  useFinance: () => ({
    settings: { currency: 'INR', notificationApps: ['com.phonepe.app', 'in.co.examplebank.mobile'], appLock: { pinEnabled: false, biometricEnabled: false, lockAfterSeconds: 60 } },
    updateSettings: vi.fn(async () => {}),
  }),
}));
vi.mock('../context/candidatesState', () => ({
  useCandidates: () => ({ accessGranted: true, refreshAccess: vi.fn(async () => {}), syncNow: vi.fn(async () => ({ stored: 0 })) }),
}));
vi.mock('../context/securityState', () => ({
  useSecurity: () => ({ pinSet: false, biometricAvailable: false }),
}));
vi.mock('../context/ToastContext', () => ({ useToast: () => ({ toast: vi.fn() }) }));

import DetectionSettings from '../components/finance/DetectionSettings';

describe('detection settings panel (native mode, rendered)', () => {
  const html = renderToStaticMarkup(createElement(DetectionSettings));

  it('shows the Android setup guide with the Realme steps', () => {
    expect(html).toContain('Set up notification access');
    expect(html).toContain('Realme phones');
    expect(html).toContain('Don&#x27;t optimise or Unrestricted');
  });

  it('states that the guide has not been checked on a Realme device', () => {
    expect(html).toContain('have not yet been checked on a Realme device');
  });

  it('offers the package-name field for user-added apps', () => {
    expect(html).toContain('Add another app by package name');
    expect(html).toContain('placeholder="com.example.bank"');
  });

  it('lists the built-in apps with their unverified status', () => {
    expect(html).toContain('PhonePe');
    expect(html).toContain('Google Pay');
    expect(html).toContain('Not verified');
  });

  it('lists the user-added package and offers to remove it', () => {
    expect(html).toContain('in.co.examplebank.mobile');
    expect(html).toContain('>Remove<');
  });

  it('does not claim any app is verified', () => {
    expect(html).not.toMatch(/>Verified</);
  });

  it('keeps the privacy statement', () => {
    expect(html).toContain('Never reads banking app databases, passwords, PINs or OTPs');
  });
});
