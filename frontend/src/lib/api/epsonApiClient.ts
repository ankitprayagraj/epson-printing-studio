import type {
  EpsonAuthStatus,
  EpsonCapabilitiesResponse,
  EpsonDeviceInfo,
  EpsonNotificationResponse,
  EpsonPrintSettingsPayload,
  PrintModeCode
} from '../rip/types';

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data?: T;
  error?: {
    code?: string;
    details?: unknown;
  };
}

const API_BASE = '/api/epson';

async function requestJson<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: 'no-store'
  });

  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok || !payload?.success) {
    const errorCode = payload?.error?.code ? ` (${payload.error.code})` : '';
    throw new Error(
      `${payload?.message || `Request failed with status ${response.status}`}${errorCode}`
    );
  }

  return payload.data as T;
}

export const epsonApiClient = {
  getHealth() {
    return requestJson<{
      status: string;
      activePhase: string;
      uptimeSeconds: number;
    }>('/health');
  },

  getAuthStatus() {
    return requestJson<EpsonAuthStatus>('/auth/status');
  },

  getAuthorizeUrl() {
    return requestJson<{
      authorizeUrl: string;
      redirectUri: string;
      scope: string;
      state: string;
    }>('/auth/authorize');
  },

  submitTokenOperation(body: Record<string, unknown>) {
    return requestJson<EpsonAuthStatus>('/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  },

  revokeTokens() {
    return requestJson<{ revokedTokens: number; status: EpsonAuthStatus }>(
      '/auth/revoke',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: 'all' })
      }
    );
  },

  getDeviceInfo() {
    return requestJson<EpsonDeviceInfo>('/printing/device');
  },

  getCapabilities(mode: PrintModeCode | 'default') {
    return requestJson<
      EpsonCapabilitiesResponse | { printSettings: EpsonPrintSettingsPayload }
    >(`/printing/capabilities?mode=${encodeURIComponent(mode)}`);
  },

  printSheet(params: {
    fileBlob: Blob;
    fileName: string;
    jobName: string;
    printMode: PrintModeCode;
    printSettings?: EpsonPrintSettingsPayload;
  }) {
    const formData = new FormData();
    formData.append('file', params.fileBlob, params.fileName);
    formData.append('jobName', params.jobName);
    formData.append('printMode', params.printMode);
    if (params.printSettings) {
      formData.append('printSettings', JSON.stringify(params.printSettings));
    }

    return requestJson<{
      jobId: string;
      jobName: string;
      printMode: PrintModeCode;
      originalName: string;
      epsonFileName: string;
      contentType: string;
      sizeBytes: number;
      status: string;
    }>('/printing/print', {
      method: 'POST',
      body: formData
    });
  },

  duplicateAndPrintJob(params: {
    fromJobId: string;
    jobName?: string;
    printSettings?: Partial<EpsonPrintSettingsPayload>;
  }) {
    return requestJson<{ jobId: string; duplicatedFrom: string }>(
      '/printing/jobs',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params)
      }
    );
  },

  executeJobAction(jobId: string, action: 'print' | 'cancel') {
    return requestJson<{
      jobId: string;
      action: 'print' | 'cancel';
      upstreamStatusCode: number;
      message: string;
    }>(`/printing/jobs/${encodeURIComponent(jobId)}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action })
    });
  },

  getJobStatus(jobId: string) {
    return requestJson<{
      status: string;
      jobName: string;
      totalPages: number;
      startDate?: string;
      updateDate?: string;
    }>(`/printing/jobs/${encodeURIComponent(jobId)}`);
  },

  getNotifications(includeEvents = true) {
    return requestJson<EpsonNotificationResponse>(
      `/printing/notifications?includeEvents=${includeEvents ? 'true' : 'false'}`
    );
  },

  updateNotifications(payload: { notification: boolean; callbackUri?: string }) {
    return requestJson<{ notification: boolean; callbackUri: string | null }>(
      '/printing/notifications',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }
    );
  }
};
