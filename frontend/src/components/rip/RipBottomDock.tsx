'use client';

import {
  ArrowDown,
  ArrowUp,
  Bell,
  Copy,
  Eye,
  EyeOff,
  FileImage,
  ListChecks,
  Lock,
  RefreshCw,
  Trash2,
  Unlock,
  XCircle
} from 'lucide-react';
import { useState } from 'react';
import { formatUnitValue } from '@/lib/rip/paperSizes';
import type {
  ArtworkItem,
  EpsonWebhookEvent,
  PrintQueueJob,
  UnitSystem
} from '@/lib/rip/types';

interface RipBottomDockProps {
  artworks: ArtworkItem[];
  selectedIds: string[];
  unit: UnitSystem;
  jobs: PrintQueueJob[];
  logs: string[];
  webhookEvents: EpsonWebhookEvent[];
  onSelectArtwork: (id: string, additive?: boolean) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  onMoveLayer: (id: string, direction: 'forward' | 'backward') => void;
  onRemoveArtwork: (id: string) => void;
  onRefreshJob: (jobId: string) => void;
  onReprintJob: (jobId: string) => void;
  onCancelJob: (jobId: string) => void;
  onFetchWebhooks: () => void;
}

export function RipBottomDock({
  artworks,
  selectedIds,
  unit,
  jobs,
  logs,
  webhookEvents,
  onSelectArtwork,
  onToggleVisibility,
  onToggleLock,
  onMoveLayer,
  onRemoveArtwork,
  onRefreshJob,
  onReprintJob,
  onCancelJob,
  onFetchWebhooks
}: RipBottomDockProps) {
  const [activeTab, setActiveTab] = useState<'artworks' | 'queue' | 'logs'>(
    'artworks'
  );

  return (
    <section className="flex h-44 shrink-0 flex-col border-t border-[#b9c4d4] bg-[#eef2f6]">
      <div className="flex items-center justify-between border-b border-[#c5cedb] bg-[#dce3ec] px-3 text-xs">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('artworks')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-1.5 font-semibold ${
              activeTab === 'artworks'
                ? 'border-[#18579b] bg-[#eef2f6] text-[#18579b]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileImage className="h-3.5 w-3.5" />
            Artworks ({artworks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-1.5 font-semibold ${
              activeTab === 'queue'
                ? 'border-[#18579b] bg-[#eef2f6] text-[#18579b]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            Epson Print Queue ({jobs.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-1.5 font-semibold ${
              activeTab === 'logs'
                ? 'border-[#18579b] bg-[#eef2f6] text-[#18579b]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            RIP & Webhook Log ({logs.length + webhookEvents.length})
          </button>
        </div>

        {activeTab === 'logs' && (
          <button
            type="button"
            onClick={onFetchWebhooks}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium hover:bg-slate-50"
          >
            <RefreshCw className="h-3 w-3" />
            Sync Webhooks
          </button>
        )}
      </div>

      <div className="flex-1 overflow-auto p-2 text-xs">
        {activeTab === 'artworks' && (
          <div className="flex gap-2">
            {artworks.length === 0 ? (
              <div className="flex h-28 w-full items-center justify-center text-slate-500">
                No artworks loaded yet. Click &quot;Open Image(s)&quot; or &quot;Load Sample Art&quot;.
              </div>
            ) : (
              artworks.map((art) => {
                const isSelected = selectedIds.includes(art.id);
                return (
                  <div
                    key={art.id}
                    onClick={(e) => onSelectArtwork(art.id, e.shiftKey)}
                    className={`flex w-48 shrink-0 cursor-pointer flex-col justify-between rounded border bg-white p-1.5 transition-shadow ${
                      isSelected
                        ? art.groupId
                          ? 'border-violet-600 ring-2 ring-violet-500/30'
                          : 'border-[#18579b] ring-2 ring-[#18579b]/30'
                        : 'border-slate-300 hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {art.isPlaceholder || !art.src ? (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-dashed border-sky-400 bg-sky-50 text-[10px] font-bold text-sky-700">
                          SLOT
                        </div>
                      ) : (
                        <img
                          src={art.src}
                          alt={art.name}
                          className="h-12 w-12 shrink-0 rounded border border-slate-200 bg-slate-100 object-contain"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="truncate font-semibold text-slate-800">
                            {art.name}
                          </span>
                          {art.groupId && (
                            <span className="rounded bg-violet-100 px-1 text-[9px] font-bold text-violet-700">
                              GRP
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {formatUnitValue(art.widthMm, unit)}×
                          {formatUnitValue(art.heightMm, unit)} {unit}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {art.mirrorX ? 'Mirrored' : 'Normal'} • {art.rotationDeg}°
                        </div>
                      </div>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-1 border-t border-slate-100 pt-1">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          title="Bring Forward"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveLayer(art.id, 'forward');
                          }}
                          className="rounded p-1 text-slate-600 hover:bg-slate-100"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          title="Send Backward"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveLayer(art.id, 'backward');
                          }}
                          className="rounded p-1 text-slate-600 hover:bg-slate-100"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          title={art.locked ? 'Unlock layer' : 'Lock layer'}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleLock(art.id);
                          }}
                          className="rounded p-1 text-slate-600 hover:bg-slate-100"
                        >
                          {art.locked ? (
                            <Lock className="h-3.5 w-3.5 text-amber-600" />
                          ) : (
                            <Unlock className="h-3.5 w-3.5 text-slate-400" />
                          )}
                        </button>
                        <button
                          type="button"
                          title={art.visible ? 'Hide layer' : 'Show layer'}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleVisibility(art.id);
                          }}
                          className="rounded p-1 text-slate-600 hover:bg-slate-100"
                        >
                          {art.visible ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="Remove artwork"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveArtwork(art.id);
                          }}
                          className="rounded p-1 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'queue' && (
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-200/70 text-slate-700">
                <th className="px-2 py-1">Job ID</th>
                <th className="px-2 py-1">Job Name</th>
                <th className="px-2 py-1">Pass</th>
                <th className="px-2 py-1">Mode</th>
                <th className="px-2 py-1">Status</th>
                <th className="px-2 py-1">Updated</th>
                <th className="px-2 py-1 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    No print jobs submitted in this session yet.
                  </td>
                </tr>
              ) : (
                jobs.map((job) => (
                  <tr
                    key={job.jobId}
                    className="border-b border-slate-200 bg-white hover:bg-slate-50"
                  >
                    <td className="px-2 py-1 font-mono text-slate-700">
                      {job.jobId}
                    </td>
                    <td className="px-2 py-1 font-medium text-slate-900">
                      {job.jobName}
                    </td>
                    <td className="px-2 py-1 text-slate-600">{job.passLabel}</td>
                    <td className="px-2 py-1 font-mono">{job.printMode}</td>
                    <td className="px-2 py-1">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono font-semibold ${
                          job.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : job.status === 'canceled' ||
                                job.status === 'error_occurred'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="px-2 py-1 font-mono text-slate-500">
                      {job.updateDate || job.createdAt}
                    </td>
                    <td className="px-2 py-1 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onRefreshJob(job.jobId)}
                          title="Refresh status via GET /api/printing/jobs/:jobId"
                          className="rounded border border-slate-300 px-1.5 py-0.5 hover:bg-slate-100"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onReprintJob(job.jobId)}
                          title="Duplicate & Print via POST /api/printing/jobs (fromJobId)"
                          className="rounded border border-slate-300 px-1.5 py-0.5 hover:bg-slate-100"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onCancelJob(job.jobId)}
                          title="Cancel job via POST /api/printing/jobs/:jobId/action"
                          className="rounded border border-rose-300 px-1.5 py-0.5 text-rose-700 hover:bg-rose-50"
                        >
                          <XCircle className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {activeTab === 'logs' && (
          <div className="space-y-1 font-mono text-[11px]">
            {webhookEvents.map((ev, i) => (
              <div
                key={`wh-${i}`}
                className="rounded border border-sky-200 bg-sky-50 px-2 py-1 text-sky-900"
              >
                [WEBHOOK {ev.receivedAt}] Job {ev.jobId} ({ev.type}) →{' '}
                <strong>{ev.jobStatus}</strong> ({ev.updateDate})
              </div>
            ))}
            {logs.length === 0 && webhookEvents.length === 0 ? (
              <div className="py-6 text-center font-sans text-slate-500">
                RIP activity and Epson webhook logs appear here.
              </div>
            ) : (
              logs.map((entry, idx) => (
                <div
                  key={idx}
                  className="rounded border border-slate-200 bg-white px-2 py-1 text-slate-700"
                >
                  {entry}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}
