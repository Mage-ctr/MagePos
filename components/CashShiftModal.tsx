
import React, { useState, useEffect, useRef } from 'react';
import { StorageService } from '../services/storage';
import { CashShift } from '../types';
import { formatCurrency, formatInputNumber, parseInputNumber } from '../utils/format';
import { Lock, Unlock, AlertTriangle, ArrowRight, DollarSign, Calculator, Save, LogOut, X, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { generateShiftReportPDF } from '../services/pdfGenerator';
import { APP_CONFIG } from '../constants';
import { useNotification } from '../context/NotificationContext';

interface CashShiftModalProps {
  mode: 'open' | 'close';
  onClose: () => void;
  onSuccess: () => void;
}

const CashShiftModal: React.FC<CashShiftModalProps> = ({ mode, onClose, onSuccess }) => {
  const { user } = useAuth();
  const notification = useNotification();
  const [lastShift, setLastShift] = useState<CashShift | null>(null);
  const [activeShift, setActiveShift] = useState<CashShift | null>(null);
  
  const [initialBase, setInitialBase] = useState<string>('');
  const [actualCountedCash, setActualCountedCash] = useState<string>('');
  const [nextShiftBase, setNextShiftBase] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [calculatedTotals, setCalculatedTotals] = useState<{ 
      total: number; 
      cash: number; 
      totalIn: number; 
      totalOut: number; 
      cashIn: number; 
      cashOut: number; 
      totalRefunds: number; 
      totalExpenses: number; 
      breakdown: Record<string, number>;
      refundBreakdown: Record<string, number>;
  }>({ 
      total: 0, 
      cash: 0, 
      totalIn: 0,
      totalOut: 0,
      cashIn: 0,
      cashOut: 0,
      totalRefunds: 0,
      totalExpenses: 0,
      breakdown: {},
      refundBreakdown: {} 
  });

  const inputRef = useRef<HTMLInputElement>(null);



  useEffect(() => {
    const init = async () => {
        if (!user) return;

        if (mode === 'open') {
            const last = await StorageService.getLastClosedShift(user.id);
            setLastShift(last);

            if (last && last.nextShiftBase) {
                setInitialBase(last.nextShiftBase.toString());
            } else {
                setInitialBase('');
            }
        } else {
            const current = await StorageService.getActiveShift(user.id);
            setActiveShift(current);
            
            const totals = await StorageService.getCurrentShiftTotals(user.id);
            setCalculatedTotals(totals);
            
            if (current?.initialBase) {
                setNextShiftBase(current.initialBase.toString());
            }
        }
        
        setTimeout(() => inputRef.current?.focus(), 100);
    };
    init();
  }, [mode, user]);

  const handleOpenShift = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!user || isSubmitting) return;

      const base = parseInputNumber(initialBase);
      if (isNaN(base)) {
          notification.alert({ title: 'Monto Inválido', message: 'Por favor, ingrese un monto inicial válido.', type: 'error' });
          return;
      }
      
      setIsSubmitting(true);
      try {
          await StorageService.openShift(base, user.id, user.name);
          onSuccess();
      } catch (error) {
          notification.alert({ title: 'Error', message: 'No se pudo abrir el turno.', type: 'error' });
          setIsSubmitting(false);
      }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!activeShift || isSubmitting) return;
      
      const counted = parseInputNumber(actualCountedCash);
      const nextBase = parseInputNumber(nextShiftBase);
      
      if (isNaN(counted) || isNaN(nextBase)) {
          notification.alert({ title: 'Faltan Datos', message: 'Por favor, complete todos los campos de efectivo.', type: 'error' });
          return;
      }
      
      if (nextBase > counted) {
          const confirmed = await notification.confirm({
              title: 'Base Mayor al Efectivo',
              message: '¡Cuidado! La base para el próximo turno es mayor al efectivo físico que hay en caja. ¿Deseas continuar?',
              type: 'warning'
          });
          if (!confirmed) return;
      }

      setIsSubmitting(true);
      try {
          const closedShift = await StorageService.closeShift(activeShift.id, counted, nextBase);
          
          if (closedShift) {
              const extraStats = { 
                  refunds: calculatedTotals.totalRefunds, 
                  refundBreakdown: calculatedTotals.refundBreakdown,
                  expenses: calculatedTotals.totalExpenses 
              };
              generateShiftReportPDF(closedShift, calculatedTotals.breakdown, false, extraStats);
              notification.alert({ title: 'Cierre Exitoso', message: 'La caja se ha cerrado correctamente y se generó el reporte.', type: 'success' });
          }

          onSuccess();
      } catch (error) {
          notification.alert({ title: 'Error', message: 'No se pudo cerrar el turno.', type: 'error' });
          setIsSubmitting(false);
      }
  };

  if (mode === 'open') {
      return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 animate-in fade-in">
        <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden relative max-h-[95vh] flex flex-col">
            
            <div className="bg-teal-600 p-4 sm:p-6 text-white text-center relative shrink-0">
                <button 
                    onClick={onClose} 
                    className="absolute top-3 right-3 sm:top-4 sm:right-4 text-teal-200 hover:text-white transition-colors bg-teal-700/50 p-1.5 rounded-full"
                    type="button"
                >
                    <X size={18} />
                </button>
                <Unlock size={40} className="mx-auto mb-2 opacity-80 sm:w-12 sm:h-12" />
                <h2 className="text-xl sm:text-2xl font-bold">Apertura de Caja</h2>
                <p className="text-sm sm:text-base opacity-90">
                     {user?.name}<br/>
                     Inicia un nuevo turno de ventas
                </p>
            </div>
            
            <form onSubmit={handleOpenShift} className="p-5 sm:p-8 space-y-5 sm:space-y-6 overflow-y-auto">
                {lastShift && lastShift.nextShiftBase !== undefined && (
                    <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 sm:p-4 flex gap-3 items-start">
                         <AlertTriangle className="text-teal-600 shrink-0 mt-1" size={18} />
                         <div>
                             <p className="text-teal-600 font-bold text-[10px] sm:text-xs uppercase tracking-wider">Verificación Requerida</p>
                             <p className="text-slate-600 text-xs sm:text-sm mt-0.5">
                                 Tu turno anterior indicó que se dejó una base de:
                             </p>
                             <p className="text-xl sm:text-2xl font-bold text-pos-text mt-1">{formatCurrency(lastShift.nextShiftBase)}</p>
                         </div>
                    </div>
                )}

                <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-400 mb-1.5 sm:mb-2">Base de Efectivo Inicial</label>
                    <div className="relative">
                        <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                        <input 
                            ref={inputRef}
                            type="text"
                            inputMode="numeric"
                            value={formatInputNumber(initialBase)}
                            onChange={e => setInitialBase(e.target.value.replace(/\D/g, ''))}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 sm:py-4 pl-12 pr-4 text-xl sm:text-2xl font-bold text-pos-text focus:border-pos-accent outline-none transition-all"
                            placeholder="0"
                        />
                    </div>
                    <p className="text-[10px] sm:text-xs text-slate-400 mt-2">Confirma que este dinero esté físicamente en el cajón.</p>
                </div>

                <div className="flex gap-3 pt-2">
                    <button 
                        type="button" 
                        onClick={onClose}
                        className="flex-1 py-3 sm:py-4 rounded-xl font-bold text-slate-400 hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors text-sm sm:text-base"
                    >
                        Cancelar
                    </button>
                    <button 
                        type="submit" 
                        disabled={isSubmitting}
                        className={`flex-[2] py-3 sm:py-4 rounded-xl font-bold text-base sm:text-lg shadow-lg flex justify-center items-center gap-2 transition-colors ${isSubmitting ? 'bg-slate-400 cursor-not-allowed' : 'bg-teal-600 hover:bg-teal-500 text-white'}`}
                    >
                        {isSubmitting ? (
                            <>
                                <Loader2 className="animate-spin" size={18} />
                                <span>Abriendo...</span>
                            </>
                        ) : (
                            <>
                                <span>Iniciar Turno</span>
                                <ArrowRight size={18} />
                            </>
                        )}
                    </button>
                </div>
            </form>
        </div>
    </div>
      );
  }

  const expectedCash = (activeShift?.initialBase || 0) + calculatedTotals.cash + calculatedTotals.cashIn - calculatedTotals.cashOut;
  const currentCounted = parseInputNumber(actualCountedCash) || 0;
  const currentNextBase = parseInputNumber(nextShiftBase) || 0;
  const difference = currentCounted - expectedCash;
  const toWithdraw = currentCounted - currentNextBase;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4 animate-in fade-in">
        <div className="bg-white border-none sm:border sm:border-slate-200 w-full max-w-2xl h-full sm:h-auto sm:max-h-[90vh] shadow-2xl overflow-hidden flex flex-col rounded-none sm:rounded-2xl">
            <div className="bg-slate-50 p-4 sm:p-6 border-b border-slate-200 flex justify-between items-center shrink-0">
                <div className="flex items-center gap-3 text-pos-text">
                    <div className="bg-red-50 p-2 rounded-lg text-red-500">
                        <Lock size={20} className="sm:w-6 sm:h-6" />
                    </div>
                    <div>
                        <h2 className="text-lg sm:text-xl font-bold">Cierre de Caja</h2>
                        <p className="text-xs sm:text-sm text-slate-500">Finalizar turno y arquear</p>
                    </div>
                </div>
                <button onClick={onClose} className="text-slate-400 hover:text-pos-text p-2 bg-slate-100 rounded-full sm:bg-transparent"><LogOut size={20} className="sm:w-6 sm:h-6"/></button>
            </div>

            <div className="p-4 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 overflow-y-auto flex-1">
                <div className="space-y-3 sm:space-y-4">
                    <h3 className="font-bold text-slate-500 border-b border-slate-100 pb-2 mb-2 sm:mb-4 text-xs sm:text-sm uppercase tracking-wider">Resumen del Sistema</h3>
                    
                    <div className="flex justify-between text-xs sm:text-sm">
                        <span className="text-slate-400">Base Inicial:</span>
                        <span className="text-pos-text font-mono font-bold">{formatCurrency(activeShift?.initialBase || 0)}</span>
                    </div>
                    <div className="flex justify-between text-xs sm:text-sm">
                        <span className="text-slate-400">+ Ventas en Efectivo:</span>
                        <span className="text-teal-600 font-mono font-bold">{formatCurrency(calculatedTotals.cash)}</span>
                    </div>
                    
                    {calculatedTotals.totalIn > 0 && (
                        <div className="flex justify-between text-xs sm:text-sm">
                            <span className="text-slate-400">+ Entradas Extras:</span>
                            <span className="text-teal-600 font-mono font-bold">{formatCurrency(calculatedTotals.totalIn)}</span>
                        </div>
                    )}
                    
                    {calculatedTotals.totalRefunds > 0 && (
                        <div className="space-y-1">
                            <div className="flex justify-between text-xs sm:text-sm">
                                <span className="text-slate-400 font-bold uppercase text-[9px] tracking-widest mt-1">Detalle de Devoluciones:</span>
                                <span className="text-amber-600 font-mono font-bold">-{formatCurrency(calculatedTotals.totalRefunds)}</span>
                            </div>
                            {Object.entries(calculatedTotals.refundBreakdown).map(([method, amount]) => (
                                <div key={method} className="flex justify-between text-[10px] sm:text-xs pl-4 italic">
                                    <span className="text-slate-400">∙ {method}:</span>
                                    <span className="text-slate-500 font-mono">-{formatCurrency(amount)}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    {calculatedTotals.totalExpenses > 0 && (
                        <div className="flex justify-between text-xs sm:text-sm">
                            <span className="text-slate-400">- Gastos Operativos:</span>
                            <span className="text-red-600 font-mono font-bold">-{formatCurrency(calculatedTotals.totalExpenses)}</span>
                        </div>
                    )}

                    <div className="border-t border-slate-100 pt-2 flex justify-between items-center bg-slate-50 p-3 rounded-lg mt-2">
                        <span className="font-bold text-slate-600 text-xs sm:text-sm">Debe haber en Caja:</span>
                        <span className="font-bold text-lg sm:text-xl text-pos-text font-mono">{formatCurrency(expectedCash)}</span>
                    </div>

                    <div className={`mt-2 sm:mt-4 p-3 sm:p-4 rounded-xl border ${difference < 0 ? 'bg-red-50 border-red-200' : (difference > 0 ? 'bg-blue-50 border-blue-200' : 'bg-teal-50 border-teal-200')}`}>
                        <div className="text-[10px] sm:text-xs font-bold uppercase mb-1 opacity-70">
                            {difference < 0 ? 'Faltante de Dinero' : (difference > 0 ? 'Sobrante de Dinero' : 'Cuadre Perfecto')}
                        </div>
                        <div className={`text-xl sm:text-2xl font-bold font-mono ${difference < 0 ? 'text-red-600' : (difference > 0 ? 'text-blue-600' : 'text-teal-600')}`}>
                            {difference > 0 ? '+' : ''}{formatCurrency(difference)}
                        </div>
                    </div>
                </div>

                <form id="closeForm" onSubmit={handleCloseShift} className="space-y-4 sm:space-y-6">
                    <div>
                        <label className="block text-xs sm:text-sm font-bold text-pos-text mb-1.5 sm:mb-2 flex items-center gap-2">
                            <Calculator size={14} className="text-pos-accent sm:w-4 sm:h-4" />
                            Total Efectivo Contado
                        </label>
                        <input 
                            ref={inputRef}
                            type="text"
                            inputMode="numeric"
                            value={formatInputNumber(actualCountedCash)}
                            onChange={e => setActualCountedCash(e.target.value.replace(/\D/g, ''))}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 sm:py-3 px-4 text-lg sm:text-xl font-bold text-pos-text focus:border-pos-accent outline-none transition-all"
                            placeholder="0"
                        />
                        <p className="text-[10px] sm:text-xs text-slate-400 mt-1">Suma todos los billetes y monedas.</p>
                    </div>

                    <div>
                        <label className="block text-xs sm:text-sm font-bold text-pos-text mb-1.5 sm:mb-2 flex items-center gap-2">
                            <Save size={14} className="text-teal-600 sm:w-4 sm:h-4" />
                            Base para Próximo Turno
                        </label>
                        <input 
                            type="text"
                            inputMode="numeric"
                            value={formatInputNumber(nextShiftBase)}
                            onChange={e => setNextShiftBase(e.target.value.replace(/\D/g, ''))}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 sm:py-3 px-4 text-lg sm:text-xl font-bold text-pos-text focus:border-teal-600 outline-none transition-all"
                            placeholder="0"
                        />
                        <p className="text-[10px] sm:text-xs text-slate-400 mt-1">Dinero que se queda en el cajón para TU próximo turno.</p>
                    </div>

                    <div className="border-t border-slate-100 pt-3 sm:pt-4">
                        <div className="flex justify-between items-center mb-1">
                            <span className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider">Dinero a Retirar (Ganancia):</span>
                        </div>
                        <div className="text-2xl sm:text-3xl font-bold text-pos-text font-mono bg-slate-50 p-2.5 sm:p-3 rounded-lg text-right">
                            {formatCurrency(toWithdraw)}
                        </div>
                    </div>
                </form>
            </div>

            <div className="p-4 sm:p-6 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row justify-end gap-3 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <button onClick={onClose} className="order-2 sm:order-1 px-6 py-3 rounded-xl font-bold text-slate-400 hover:bg-slate-100 text-sm sm:text-base">Cancelar</button>
                <button 
                    form="closeForm" 
                    type="submit"
                    disabled={isSubmitting}
                    className={`order-1 sm:order-2 px-6 py-3 rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg text-sm sm:text-base transition-all active:scale-[0.98] ${isSubmitting ? 'bg-slate-400 cursor-not-allowed' : 'bg-red-600 hover:bg-red-500 text-white'}`}
                >
                    {isSubmitting ? (
                        <>
                            <Loader2 className="animate-spin" size={18} />
                            <span>Cerrando...</span>
                        </>
                    ) : (
                        <span>Cerrar Caja e Imprimir</span>
                    )}
                </button>
            </div>
        </div>
    </div>
  );
};

export default CashShiftModal;
