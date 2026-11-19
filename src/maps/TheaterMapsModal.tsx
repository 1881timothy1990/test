import React from 'react';
import { Globe, X } from 'lucide-react';
import { TheaterMapsOverlay } from './TheaterMapsOverlay';

interface TheaterMapsModalProps {
  selectedScenarioId: string;
  onSelectScenario: (scenarioId: string) => void;
  onDeployScenario: (scenarioId: string) => void;
  onClose: () => void;
}

export const TheaterMapsModal: React.FC<TheaterMapsModalProps> = ({
  selectedScenarioId,
  onSelectScenario,
  onDeployScenario,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 md:p-6 select-none font-sans text-zinc-100"
      role="dialog"
      aria-modal="true"
      aria-label="Eastern Front Theater Maps"
    >
      <div className="bg-zinc-950 border border-zinc-800 rounded-xl w-full max-w-6xl h-[86vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-zinc-900/90">
          <div className="flex items-center gap-2.5">
            <Globe className="w-4 h-4 text-blue-400" />
            <h2 className="font-tactical text-sm font-bold tracking-wider uppercase text-zinc-100">
              Eastern Front Theater Operations Map
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Theater Maps"
            className="p-1.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 p-4 overflow-hidden">
          <TheaterMapsOverlay
            selectedScenarioId={selectedScenarioId}
            onSelectScenario={(id) => onSelectScenario(id)}
            onDeploySector={(id) => onDeployScenario(id)}
          />
        </div>
      </div>
    </div>
  );
};
