import { ReactNode } from 'react';

interface CanvasProps {
  children: ReactNode;
}

export function Canvas({ children }: CanvasProps) {
  return (
    <div className="flex-1 relative bg-[#0a0a0a] overflow-hidden">
      {children}
    </div>
  );
}
