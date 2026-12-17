'use client';

import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  LogOut,
  RefreshCw,
  X
} from 'lucide-react';
import { useState } from 'react';
import { epsonApiClient } from '@/lib/api/epsonApiClient';
import type { EpsonAuthStatus, EpsonDeviceInfo } from '@/lib/rip/types';

interface EpsonConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  authStatus: EpsonAuthStatus | null;
  deviceInfo: EpsonDeviceInfo | null;
  onRefreshState: () => Promise<void>;
  onLog: (message: string) => void;
}

export function EpsonConnectModal({
  isOpen,
  onClose,
  authStatus,
  deviceInfo,
  onRefreshState,
  onLog
}: EpsonConnectModalProps) {
  const [authCode, setAuthCode] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [manualRefreshToken, setManualRefreshToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleOpenOAuth = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const { authorizeUrl } = await epsonApiClient.getAuthorizeUrl();
      window.open(authorizeUrl, 'epsonOAuthPopup', 'width=620,height=740');
      onLog('Opened Epson Connect OAuth authorization window.');
      setFeedback(
        'Complete login in the popup window. Once redirected, click Refresh Connection.'
      );
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleExchangeCode = async () => {
    if (!authCode.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      await epsonApiClient.submitTokenOperation({
        mode: 'authorization_code',
        code: authCode.trim()
      });
      await onRefreshState();
      setAuthCode('');
      setFeedback('Authorization code exchanged and printer linked.');
      onLog('Exchanged OAuth authorization code via common Epson API.');
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleManualToken = async () => {
    if (!manualToken.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      await epsonApiClient.submitTokenOperation({
        mode: 'manual',
        deviceToken: manualToken.trim(),
        ...(manualRefreshToken.trim()
          ? { refreshToken: manualRefreshToken.trim() }
          : {})
      });
      await onRefreshState();
      setManualToken('');
      setManualRefreshToken('');
      setFeedback('Manual device token saved in backend session.');
      onLog('Stored manual Epson device token via POST /api/auth/token.');
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshToken = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await epsonApiClient.submitTokenOperation({ mode: 'refresh_token' });
      await onRefreshState();
      setFeedback('Device token refreshed.');
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await epsonApiClient.revokeTokens();
      await onRefreshState();
      setFeedback('Tokens revoked and session cleared.');
      onLog('Revoked active Epson Connect tokens.');
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-lg border border-slate-300 bg-[#f4f6f9] text-xs text-slate-800 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-300 bg-[#e6ebf1] px-4 py-2.5">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <KeyRound className="h-4 w-4 text-[#18579b]" />
            Epson Connect V2 Printer Connection
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          {/* Status Card */}
          <div className="rounded border border-slate-300 bg-white p-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#18579b]">
                Common API Session Status
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => onRefreshState()}
                className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-0.5 hover:bg-slate-50"
              >
                <RefreshCw className={`h-3 w-3 ${busy ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
            <div className="mt-2 space-y-1 font-mono text-[11px] text-slate-600">
              <div>
                Device Auth:{' '}
                <strong
                  className={
                    authStatus?.deviceAuth.authenticated
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }
                >
                  {authStatus?.deviceAuth.authenticated
                    ? `Authenticated (${authStatus.deviceAuth.expiresInSeconds}s left)`
                    : 'Not Authenticated'}
                </strong>
              </div>
              <div>
                Printer:{' '}
                <strong className="text-slate-900">
                  {deviceInfo
                    ? `${deviceInfo.productName} (${deviceInfo.serialNumber})`
                    : 'Unavailable until device token is active'}
                </strong>
              </div>
              <div>Redirect URI: {authStatus?.redirectUri || 'http://localhost:3000/api/auth/callback'}</div>
            </div>
          </div>

          {/* Primary OAuth Flow */}
          <div className="rounded border border-slate-300 bg-white p-3">
            <div className="font-semibold text-slate-900">
              Option 1: OAuth 2.0 Printer Authorization
            </div>
            <p className="mt-1 text-[11px] text-slate-600">
              Opens Epson Connect login so you can grant this app access to your registered Epson printer.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleOpenOAuth}
                className="inline-flex items-center gap-1.5 rounded bg-[#18579b] px-3 py-1.5 font-semibold text-white hover:bg-[#103e70]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Authorize via Epson Connect
              </button>
              {authStatus?.deviceAuth.hasRefreshToken && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRefreshToken}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-medium hover:bg-slate-100"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh Token
                </button>
              )}
              {(authStatus?.deviceAuth.hasAccessToken ||
                authStatus?.applicationAuth.hasAccessToken) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRevoke}
                  className="inline-flex items-center gap-1 rounded border border-rose-300 bg-rose-50 px-2.5 py-1.5 font-medium text-rose-700 hover:bg-rose-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Revoke
                </button>
              )}
            </div>
          </div>

          {/* Code Exchange / Manual Token */}
          <div className="space-y-2 rounded border border-slate-300 bg-white p-3">
            <div className="font-semibold text-slate-900">
              Option 2: Exchange OAuth Code or Inject Device Token
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Paste OAuth ?code=..."
                value={authCode}
                onChange={(e) => setAuthCode(e.target.value)}
                className="flex-1 rounded border border-slate-300 px-2 py-1 font-mono"
              />
              <button
                type="button"
                disabled={busy || !authCode.trim()}
                onClick={handleExchangeCode}
                className="rounded border border-slate-300 bg-slate-100 px-3 py-1 font-semibold hover:bg-slate-200 disabled:opacity-50"
              >
                Exchange
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Manual Device Token"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                className="rounded border border-slate-300 px-2 py-1 font-mono"
              />
              <input
                type="text"
                placeholder="Optional Refresh Token"
                value={manualRefreshToken}
                onChange={(e) => setManualRefreshToken(e.target.value)}
                className="rounded border border-slate-300 px-2 py-1 font-mono"
              />
            </div>
            <button
              type="button"
              disabled={busy || !manualToken.trim()}
              onClick={handleManualToken}
              className="w-full rounded border border-slate-300 bg-slate-50 py-1 font-semibold hover:bg-slate-100 disabled:opacity-50"
            >
              Save Manual Token
            </button>
          </div>

          {feedback && (
            <div className="flex items-start gap-2 rounded border border-sky-200 bg-sky-50 p-2.5 text-[11px] text-sky-900">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-700" />
              <span>{feedback}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
