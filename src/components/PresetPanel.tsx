import { useState } from 'react';
import type { Preset } from '../presets';

interface PresetPanelProps {
  presets: Preset[];
  onInsert: (preset: Preset) => void;
}

export function PresetPanel({ presets, onInsert }: PresetPanelProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="flex flex-wrap gap-0.5 sm:gap-1 items-center">
      <button
        onClick={() => setExpanded(!expanded)}
        className="sm:hidden px-2 py-1 rounded font-mono text-xs bg-[#111] text-[#888] hover:text-white hover:bg-[#222] transition-colors border border-[#333]"
      >
        Insert {expanded ? '▼' : '▶'}
      </button>
      <span className="font-mono text-xs text-[#555] mr-1 sm:mr-2 hidden sm:inline">Insert:</span>
      <div className={`flex flex-wrap gap-0.5 sm:gap-1 items-center ${expanded ? 'flex' : 'hidden sm:flex'}`}>
        {presets.map((preset) => (
          <button
            key={preset.name}
            onClick={() => {
              onInsert(preset);
              setExpanded(false);
            }}
            className="px-1.5 sm:px-2 py-1 sm:py-1.5 min-h-[28px] sm:min-h-[32px] rounded font-mono text-xs bg-[#111] text-[#888] hover:text-white hover:bg-[#222] transition-colors border border-[#333]"
            title={preset.description}
          >
            {preset.name}
          </button>
        ))}
      </div>
    </div>
  );
}
