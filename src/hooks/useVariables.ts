import { useState, useCallback, useEffect } from 'react';

const STORAGE_KEY = 'measuring-app-variables';

export interface MeasurementVariable {
  id: string;
  name: string;
  value: number;
  unit: string;
  type: 'length' | 'angle';
}

function loadVariables(): MeasurementVariable[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (v: unknown) =>
            v &&
            typeof v === 'object' &&
            typeof (v as MeasurementVariable).name === 'string' &&
            typeof (v as MeasurementVariable).value === 'number'
        );
      }
    }
  } catch {
    // ignore
  }
  return [];
}

function saveVariables(vars: MeasurementVariable[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(vars));
  } catch {
    // ignore
  }
}

export function useVariables() {
  const [variables, setVariables] = useState<MeasurementVariable[]>(loadVariables);

  useEffect(() => {
    saveVariables(variables);
  }, [variables]);

  const addVariable = useCallback(
    (name: string, value: number, unit: string, type: 'length' | 'angle') => {
      const id = `var-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const sanitizedName = name.trim() || `m${variables.length + 1}`;
      setVariables((prev) => [...prev, { id, name: sanitizedName, value, unit, type }]);
      return sanitizedName;
    },
    [variables.length]
  );

  const removeVariable = useCallback((id: string) => {
    setVariables((prev) => prev.filter((v) => v.id !== id));
  }, []);

  const getVariable = useCallback(
    (name: string): number | undefined => {
      const v = variables.find((x) => x.name === name);
      return v?.value;
    },
    [variables]
  );

  return { variables, addVariable, removeVariable, getVariable };
}
