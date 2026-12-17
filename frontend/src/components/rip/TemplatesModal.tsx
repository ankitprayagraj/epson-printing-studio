'use client';

import {
  BookmarkPlus,
  Check,
  Copy,
  FolderOpen,
  Pencil,
  Save,
  Trash2,
  X
} from 'lucide-react';
import { useState } from 'react';
import type { WorkTemplate } from '@/lib/rip/workTemplates';

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  templates: WorkTemplate[];
  activeTemplateId: string | null;
  onSaveNew: (name: string) => void;
  onUpdateActive: () => void;
  onLoad: (id: string) => void;
  onDuplicate: (id: string) => void;
  onRename: (id: string, nextName: string) => void;
  onDelete: (id: string) => void;
}

export function TemplatesModal({
  isOpen,
  onClose,
  templates,
  activeTemplateId,
  onSaveNew,
  onUpdateActive,
  onLoad,
  onDuplicate,
  onRename,
  onDelete
}: TemplatesModalProps) {
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  if (!isOpen) return null;

  const activeTemplate = templates.find((t) => t.id === activeTemplateId) ?? null;

  const handleSaveSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onSaveNew(trimmed);
    setNewName('');
  };

  const startRename = (tpl: WorkTemplate) => {
    setRenamingId(tpl.id);
    setRenameDraft(tpl.name);
  };

  const commitRename = (id: string) => {
    if (renameDraft.trim()) {
      onRename(id, renameDraft.trim());
    }
    setRenamingId(null);
    setRenameDraft('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-xl rounded-lg border border-slate-300 bg-[#f4f6f9] text-xs text-slate-800 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-300 bg-[#e6ebf1] px-4 py-2.5">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <BookmarkPlus className="h-4 w-4 text-[#18579b]" />
            Work Templates ({templates.length})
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
          {/* Save Current Work as Template */}
          <form
            onSubmit={handleSaveSubmit}
            className="space-y-2 rounded border border-slate-300 bg-white p-3"
          >
            <div className="font-semibold text-[#18579b]">
              Save Current Canvas & RIP Settings as Work Template
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="e.g. Ankit 2in Round Labels A4"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="flex-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs focus:border-[#18579b] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newName.trim()}
                className="inline-flex items-center gap-1.5 rounded bg-[#18579b] px-3 py-1.5 font-semibold text-white hover:bg-[#103e70] disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Save className="h-3.5 w-3.5" />
                Save Template
              </button>
            </div>
            {activeTemplate && (
              <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                <span className="text-[11px] text-slate-600">
                  Active template: <strong>{activeTemplate.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={onUpdateActive}
                  className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                >
                  Overwrite Active Template
                </button>
              </div>
            )}
          </form>

          {/* Saved Templates List */}
          <div className="max-h-80 space-y-2 overflow-y-auto rounded border border-slate-300 bg-white p-3">
            <div className="font-semibold text-slate-700">Saved Templates</div>
            {templates.length === 0 ? (
              <p className="py-6 text-center text-slate-500">
                No saved work templates yet. Save your current layout above.
              </p>
            ) : (
              templates.map((tpl) => {
                const isActive = tpl.id === activeTemplateId;
                const isRenaming = renamingId === tpl.id;
                return (
                  <div
                    key={tpl.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded border p-2.5 ${
                      isActive
                        ? 'border-[#18579b] bg-blue-50/50'
                        : 'border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      {isRenaming ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            autoFocus
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename(tpl.id);
                              if (e.key === 'Escape') setRenamingId(null);
                            }}
                            className="w-full rounded border border-[#18579b] bg-white px-2 py-1 text-xs font-semibold focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => commitRename(tpl.id)}
                            title="Save name"
                            className="rounded bg-[#18579b] p-1 text-white hover:bg-[#103e70]"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingId(null)}
                            title="Cancel rename"
                            className="rounded border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-100"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-bold text-slate-900">
                              {tpl.name}
                            </span>
                            {isActive && (
                              <span className="rounded bg-[#18579b] px-1.5 py-0.5 text-[9px] font-semibold text-white">
                                ACTIVE
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                            {tpl.artworks.length} layer(s) • {tpl.printer.paperSize} •{' '}
                            {new Date(tpl.updatedAt).toLocaleString()}
                          </div>
                        </>
                      )}
                    </div>

                    {!isRenaming && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onLoad(tpl.id);
                            onClose();
                          }}
                          title="Load template onto canvas"
                          className="inline-flex items-center gap-1 rounded bg-[#18579b] px-2.5 py-1 font-semibold text-white hover:bg-[#103e70]"
                        >
                          <FolderOpen className="h-3 w-3" />
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => startRename(tpl)}
                          title="Rename template"
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-3 w-3" />
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicate(tpl.id)}
                          title="Duplicate template"
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Copy className="h-3 w-3" />
                          Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(tpl.id)}
                          title="Delete template"
                          className="rounded border border-rose-200 bg-white p-1 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
