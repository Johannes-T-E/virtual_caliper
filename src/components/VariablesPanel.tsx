import type { MeasurementVariable } from '../hooks/useVariables';

interface VariablesPanelProps {
  variables: MeasurementVariable[];
  onRemove: (id: string) => void;
}

export function VariablesPanel({ variables, onRemove }: VariablesPanelProps) {
  if (variables.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1 sm:gap-2 items-center p-1.5 sm:p-2 border-b border-[#333] bg-[#0d0d0d]">
      <span className="font-mono text-xs text-[#555] mr-1 sm:mr-2">Variables:</span>
      {variables.map((v) => (
        <div
          key={v.id}
          className="flex items-center gap-1 px-2 py-1 rounded bg-[#1a1a1a] border border-[#333] font-mono text-xs"
        >
          <span className="text-[#4a9eff]">{v.name}</span>
          <span className="text-[#888]">=</span>
          <span className="text-white">
            {v.type === 'angle' ? `${v.value.toFixed(1)}°` : `${v.value.toFixed(2)} mm`}
          </span>
          <button
            onClick={() => onRemove(v.id)}
            className="ml-1 text-[#555] hover:text-red-400 transition-colors"
            title="Remove variable"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
