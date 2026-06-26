
import React, { useState, useEffect, useRef } from 'react';
import { Product } from '../types';

interface WeightModalProps {
  product: Product;
  onConfirm: (weight: number) => void;
  onCancel: () => void;
}

const WeightModal: React.FC<WeightModalProps> = ({ product, onConfirm, onCancel }) => {
  const [manualWeight, setManualWeight] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Focus manual input
    setTimeout(() => inputRef.current?.focus(), 100);
  }, []);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(manualWeight);
    if (val > 0) onConfirm(val);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault();
    if (e.key === 'Escape') onCancel();
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4 animate-in fade-in zoom-in-95 duration-200">
      <div className="bg-white border border-slate-200 w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden text-pos-text flex flex-col max-h-[95vh]">
        
        <div className="p-4 sm:p-6 text-center border-b border-slate-200 bg-slate-50 shrink-0">
             <h3 className="text-lg sm:text-xl font-black tracking-tight text-slate-800">INGRESO DE PESO</h3>
             <p className="text-xs sm:text-sm font-bold text-slate-400 uppercase tracking-widest">{product.name}</p>
        </div>

        <div className="p-8 flex flex-col gap-6 overflow-y-auto">
            {/* Manual Input */}
            <form onSubmit={handleManualSubmit} className="relative">
                <input
                    ref={inputRef}
                    type="number"
                    step="0.001"
                    inputMode="decimal"
                    value={manualWeight}
                    onChange={e => setManualWeight(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="0.000"
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-6 pr-16 text-4xl font-black text-pos-accent focus:border-pos-accent focus:bg-white outline-none text-center transition-all"
                />
                <span className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-400 font-black text-xl">kg</span>
            </form>
            
            <p className="text-center text-xs font-bold text-slate-400">Ingrese el peso en kilogramos para continuar</p>
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row justify-between gap-3 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
             <button onClick={onCancel} className="order-2 sm:order-1 flex-1 py-4 rounded-xl font-black text-slate-400 hover:bg-slate-100 transition-colors text-sm uppercase tracking-widest">
                 Cancelar
             </button>
             <button 
                onClick={(e) => handleManualSubmit(e as any)}
                className="order-1 sm:order-2 flex-1 py-4 rounded-xl font-black text-white bg-pos-accent hover:bg-blue-600 transition-colors text-sm uppercase tracking-widest shadow-xl shadow-pos-accent/20 active:scale-[0.98]"
             >
                 Confirmar
             </button>
        </div>
      </div>
    </div>
  );
};

export default WeightModal;
