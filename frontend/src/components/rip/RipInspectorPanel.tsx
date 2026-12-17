'use client';

import type { ReactNode } from 'react';

export type InspectorTabId = 'layout' | 'printer' | 'color' | 'white';

interface RipInspectorPanelProps {
  activeTab: InspectorTabId;
  onTabChange: (tab: InspectorTabId) => void;
  children: ReactNode;
}

const TABS: ReadonlyArray<{ id: InspectorTabId; label: string }> = [
  { id: 'layout', label: 'Layout' },
  { id: 'printer', label: 'Printer' },
  { id: 'color', label: 'Color' },
  { id: 'white', label: 'White' }
];

export function RipInspectorPanel({
  activeTab,
  onTabChange,
  children
}: RipInspectorPanelProps) {
  return (
    <aside className="flex w-[328px] shrink-0 flex-col border-l border-[#b9c4d4] bg-[#eef2f6]">
      <div className="grid grid-cols-4 border-b border-[#b9c4d4] bg-[#dce3ec]">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`border-r border-[#c5cedb] py-2 text-xs font-semibold transition-colors last:border-r-0 ${
                isActive
                  ? 'border-b-2 border-b-[#18579b] bg-[#eef2f6] text-[#18579b]'
                  : 'text-slate-600 hover:bg-[#e5ebf2] hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-2.5">{children}</div>
    </aside>
  );
}
