import React from 'react';
import { Box, X } from 'lucide-react';
import { Armory3DViewer, ArmoryModelId } from './Armory3DViewer';

interface ArmoryModalProps {
  initialModel?: ArmoryModelId;
  onClose: () => void;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  initialModel = 't64bv',
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 md:p-6 font-sans text-zinc-100 select-none">
      <div className="w-full max-w-6xl h-[90vh] bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-zinc-900">
          <div className="flex items-center gap-2.5">
            <Box className="w-4 h-4 text-amber-400" />
            <div>
              <h2 className="text-sm font-tactical font-bold tracking-wider uppercase text-zinc-100">
                360° ARMORY & BALLISTIC SHOWROOM
              </h2>
              <p className="text-[10px] text-zinc-400 font-mono">
                Drag to Orbit · Scroll to Zoom · Click Hull/Turret for Protection Shot · [R] Toggle Spin · [H] Hide HUD
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-bold text-zinc-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" /> CLOSE
          </button>
        </div>

        <div className="flex-1 min-h-0 p-3 md:p-4">
          <Armory3DViewer initialModel={initialModel} />
        </div>
      </div>
    </div>
  );
};
