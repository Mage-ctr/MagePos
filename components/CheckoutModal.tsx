
import React, { useState, useEffect, useRef } from 'react';
import { 
  ArrowRight, 
  Banknote, 
  CreditCard, 
  Smartphone, 
  Wallet, 
  X, 
  Trash2, 
  CheckCircle, 
  Calculator,
  Delete,
  Loader2
} from 'lucide-react';
import { PaymentMethodType } from '../types';
import { formatCurrency, formatInputNumber, parseInputNumber } from '../utils/format';
import { APP_CONFIG } from '../constants';

interface CheckoutModalProps {
  total: number;
  onClose: () => void;
  onConfirm: (method: 'mixed', details: Record<PaymentMethodType, number>, transactionCodes?: Record<string, string>, change?: number) => void;
}

const METHODS_CONFIG: Record<PaymentMethodType, { label: string; color: string; icon: any; bg: string }> = {
  'Efectivo': { label: 'Efectivo', color: 'text-teal-600', bg: 'bg-teal-50 border-teal-100 hover:bg-teal-100 hover:border-teal-200', icon: Banknote },
  'Pago Móvil': { label: 'Pago Móvil', color: 'text-pink-600', bg: 'bg-pink-50 border-pink-100 hover:bg-pink-100 hover:border-pink-200', icon: Smartphone },
  'Tarjeta': { label: 'Tarjeta', color: 'text-blue-600', bg: 'bg-blue-50 border-blue-100 hover:bg-blue-100 hover:border-blue-200', icon: CreditCard },
};

const CheckoutModal: React.FC<CheckoutModalProps> = ({ total, onClose, onConfirm }) => {
  const [payments, setPayments] = useState<Record<PaymentMethodType, number>>({
    Efectivo: 0, 'Pago Móvil': 0, Tarjeta: 0
  });

  const [transactionCodes, setTransactionCodes] = useState<Record<string, string>>({});

  const [inputValue, setInputValue] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const paidTotal = (Object.values(payments) as number[]).reduce((a, b) => a + b, 0);
  const remaining = Math.max(0, Math.round((total - paidTotal) * 100) / 100);
  const change = Math.max(0, Math.round((paidTotal - total) * 100) / 100);

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 100);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Permitir dígitos y un solo punto o coma decimal
    let rawVal = e.target.value.replace(/,/g, '.').replace(/[^0-9.]/g, '');
    const parts = rawVal.split('.');
    if (parts.length > 2) {
      rawVal = parts[0] + '.' + parts.slice(1).join('');
    }
    setInputValue(rawVal);
  };

  const clearInput = () => {
    setInputValue('');
    inputRef.current?.focus();
  };

  const addPayment = (method: PaymentMethodType) => {
    if (isSubmitting) return;
    let amountToAdd = 0;

    if (inputValue === '') {
      if (remaining > 0) {
        amountToAdd = remaining;
      } else {
        return;
      }
    } else {
      amountToAdd = parseInputNumber(inputValue);
    }

    if (amountToAdd > 0) {
      setPayments(prev => ({
        ...prev,
        [method]: prev[method] + amountToAdd
      }));
      setInputValue('');
    }
    inputRef.current?.focus();
  };

  const removePayment = (method: PaymentMethodType) => {
    if (isSubmitting) return;
    setPayments(prev => ({ ...prev, [method]: 0 }));
    inputRef.current?.focus();
  };

  const cashSuggestions = [
    remaining,
    Math.ceil(remaining / 1000) * 1000,
    2000, 5000, 10000, 20000, 50000, 100000
  ].filter((val, index, self) => val >= remaining && self.indexOf(val) === index).sort((a,b) => a - b).slice(0, 4);

  const handleFinalConfirm = () => {
    if (paidTotal >= total && !isSubmitting) {
      setIsSubmitting(true);
      onConfirm('mixed', payments, transactionCodes, change);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (isSubmitting) return;
    
    if (e.key === 'Tab') {
        e.preventDefault();
        if (remaining > 0) {
            setInputValue(remaining.toString());
        }
        return;
    }

    if (e.key === 'Enter') {
       e.preventDefault();
       if (inputValue) {
           addPayment('Efectivo');
       } else if (paidTotal >= total) {
           handleFinalConfirm();
       }
    }
    if (e.key === 'Escape') {
        onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[100] p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white border-none sm:border sm:border-slate-200 w-full max-w-6xl h-full sm:h-auto sm:max-h-[90vh] flex flex-col md:flex-row rounded-none sm:rounded-2xl shadow-2xl overflow-hidden text-pos-text">
        
        {/* ================= IZQUIERDA: INPUT Y MÉTODOS ================= */}
        <div className="flex-[1.5] flex flex-col min-h-0 bg-slate-50 border-b border-slate-200 md:border-b-0 overflow-hidden">
           
           {/* Header */}
           <div className="flex justify-between items-center p-4 md:p-6 pb-2 md:pb-4 shrink-0">
              <h2 className="text-xl md:text-2xl font-bold flex items-center gap-2 text-pos-text">
                  <Calculator size={20} className="text-pos-accent md:w-6 md:h-6" />
                  Panel de Cobro
              </h2>
              <button 
                  onClick={onClose} 
                  disabled={isSubmitting}
                  className="p-2 rounded-full hover:bg-slate-200 text-slate-400 hover:text-pos-text transition-colors bg-slate-100 md:bg-transparent"
              >
                  <X size={24} />
              </button>
           </div>

           {/* Input Display */}
           <div className="px-4 md:px-6 mb-3 md:mb-4 shrink-0">
               <div className="relative group">
                   <div className="absolute top-1.5 left-3 text-[9px] md:text-[10px] text-slate-400 font-bold uppercase tracking-wider pointer-events-none z-20">Monto a ingresar (TAB para llenar)</div>
                   <span className="absolute left-3 top-1/2 pt-2 -translate-y-1/2 text-xl md:text-2xl text-slate-400 font-light pointer-events-none z-10">{APP_CONFIG.currencySymbol}</span>
                   <input 
                      ref={inputRef}
                      type="text" 
                      inputMode="decimal"
                      value={formatInputNumber(inputValue)}
                      onChange={handleInputChange}
                      onKeyDown={handleKeyDown}
                      disabled={isSubmitting}
                      placeholder={remaining > 0 ? remaining.toString() : '0'}
                      className="w-full bg-white border-2 border-slate-200 focus:border-pos-accent rounded-xl h-14 md:h-20 pl-8 pr-12 pt-4 text-2xl md:text-4xl font-mono font-bold text-pos-text outline-none transition-all placeholder-slate-200 shadow-sm disabled:opacity-50"
                      autoFocus
                      autoComplete="off"
                   />
                   {inputValue && !isSubmitting && (
                       <button onClick={clearInput} className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-pos-text bg-slate-100 rounded-lg z-20 mt-1">
                           <Delete size={18} />
                       </button>
                   )}
               </div>
           </div>

           {/* Sugerencias */}
           <div className="px-4 md:px-6 mb-3 md:mb-4 overflow-x-auto flex gap-2 pb-2 no-scrollbar shrink-0">
               {remaining > 0 && (
                   <button 
                       onClick={() => setInputValue(remaining.toString())}
                       disabled={isSubmitting}
                       className="px-3 py-1.5 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg text-teal-600 font-bold text-xs whitespace-nowrap transition-all"
                   >
                       Exacto (TAB)
                   </button>
               )}
               {cashSuggestions.map(val => (
                   <button
                       key={val}
                       onClick={() => setInputValue(val.toString())}
                       disabled={isSubmitting}
                       className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-500 font-mono text-xs font-bold whitespace-nowrap transition-all"
                   >
                       {formatCurrency(val)}
                   </button>
               ))}
           </div>

           {/* Grid de Métodos - Scrollable */}
           <div className="flex-1 overflow-y-auto px-4 md:px-6 pb-4 md:pb-6">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 md:gap-3">
                    {Object.entries(METHODS_CONFIG).map(([key, config]) => (
                        <button
                            key={key}
                            onClick={() => addPayment(key as PaymentMethodType)}
                            disabled={isSubmitting || (remaining <= 0 && !inputValue)}
                            className={`
                                relative p-2 md:p-4 rounded-xl border-2 flex flex-col items-center justify-center gap-1 md:gap-2 transition-all active:scale-[0.98] h-16 md:h-28
                                ${config.bg}
                                ${(isSubmitting || (remaining <= 0 && !inputValue)) ? 'opacity-40 cursor-not-allowed grayscale' : 'cursor-pointer shadow-sm hover:shadow-md'}
                            `}
                        >
                            <div className={`p-1 md:p-2 rounded-full bg-white/50 ${config.color}`}>
                                <config.icon size={16} className="md:w-6 md:h-6" />
                            </div>
                            <span className={`font-bold text-[10px] md:text-sm ${config.color}`}>{config.label}</span>
                            
                            {inputValue && !isSubmitting && (
                                <div className="absolute inset-0 bg-white/60 flex items-center justify-center rounded-xl opacity-0 hover:opacity-100 transition-opacity backdrop-blur-[1px]">
                                    <span className="text-pos-text font-bold text-xs md:text-lg">
                                        + {formatCurrency(parseFloat(inputValue))}
                                    </span>
                                </div>
                            )}
                        </button>
                    ))}
                </div>
           </div>
        </div>

        {/* ================= DERECHA: RESUMEN Y FINALIZAR ================= */}
        <div className="flex-1 flex flex-col bg-white border-t md:border-t-0 md:border-l border-slate-200 overflow-hidden shadow-2xl relative">
            
            {/* Totales */}
            <div className="p-4 md:p-6 bg-slate-50 border-b border-slate-200 shrink-0">
                <div className="flex justify-between items-center text-slate-500 text-[10px] md:text-sm mb-2 md:mb-4">
                    <span className="font-bold uppercase tracking-widest">Total de la Venta</span>
                    <span className="font-mono text-base md:text-lg text-pos-text font-bold">{formatCurrency(total)}</span>
                </div>
                
                {paidTotal >= total ? (
                    <div className="bg-teal-50 border border-teal-200 rounded-xl p-2.5 md:p-4 text-center">
                        <div className="text-teal-600 text-[8px] md:text-[10px] font-bold uppercase tracking-widest mb-1">Cambio / Vueltos</div>
                        <div className="text-xl md:text-4xl font-mono font-bold text-teal-600">{formatCurrency(change)}</div>
                    </div>
                ) : (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-2.5 md:p-4 text-center">
                        <div className="text-red-600 text-[8px] md:text-[10px] font-bold uppercase tracking-widest mb-1">Pendiente</div>
                        <div className="text-xl md:text-4xl font-mono font-bold text-red-600">{formatCurrency(remaining)}</div>
                    </div>
                )}
            </div>

            {/* Desglose scrollable - Ocupa el espacio restante */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2 min-h-[60px] md:min-h-[80px]">
                <div className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 pl-2">Desglose de Pagos</div>
                
                {(Object.entries(payments) as [PaymentMethodType, number][]).map(([method, amount]) => {
                    if (amount <= 0) return null;
                    const conf = METHODS_CONFIG[method];
                    return (
                        <div key={method} className="bg-slate-50 p-2 md:p-2.5 rounded-lg flex flex-col border border-slate-200 animate-in slide-in-from-right-4 group">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className={`w-1 h-5 md:w-1.5 md:h-6 rounded-full ${conf.color.replace('text-', 'bg-')}`}></div>
                                    <span className="font-bold text-slate-600 text-[10px] md:text-sm">{method}</span>
                                </div>
                                <div className="flex items-center gap-2 md:gap-3">
                                    <span className="font-mono font-bold text-pos-text text-[11px] md:text-base">{formatCurrency(amount)}</span>
                                    <button 
                                        onClick={() => removePayment(method)}
                                        disabled={isSubmitting}
                                        className="text-slate-300 hover:text-red-500 transition-colors p-1"
                                    >
                                        <X size={14} />
                                    </button>
                                </div>
                            </div>
                            {method === 'Pago Móvil' && (
                                <div className="mt-2 pt-2 border-t border-slate-200/60">
                                    <input 
                                        type="text"
                                        placeholder="Código de transferencia / Nota (Opcional)"
                                        className="w-full bg-white/50 border border-slate-200/50 rounded-lg py-1 px-2.5 text-[9px] md:text-xs font-medium outline-none focus:border-pos-accent transition-all text-slate-600 placeholder:text-slate-300"
                                        value={transactionCodes[method] || ''}
                                        onChange={(e) => setTransactionCodes(prev => ({...prev, [method]: e.target.value}))}
                                        disabled={isSubmitting}
                                    />
                                </div>
                            )}
                        </div>
                    );
                })}

                {paidTotal === 0 && (
                    <div className="text-center py-4 md:py-6 text-slate-300 text-[10px] md:text-xs italic">
                        Sin pagos registrados.
                    </div>
                )}
            </div>

            {/* Footer Fijo */}
            <div className="p-4 md:p-6 border-t border-slate-200 bg-slate-50 shrink-0 flex gap-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <button 
                    onClick={onClose}
                    disabled={isSubmitting}
                    className="px-4 py-3 rounded-xl font-bold text-slate-500 bg-white hover:bg-slate-100 border border-slate-200 transition-all text-[10px] md:text-sm uppercase tracking-widest"
                >
                    Atrás
                </button>
                
                <button 
                    onClick={handleFinalConfirm}
                    disabled={paidTotal < total || isSubmitting}
                    className={`
                        flex-1 py-3 md:py-4 rounded-xl font-bold text-sm md:text-lg flex items-center justify-center gap-2 transition-all shadow-lg uppercase tracking-widest
                        ${(paidTotal >= total && !isSubmitting)
                            ? 'bg-teal-600 hover:bg-teal-700 text-white shadow-teal-600/20 active:translate-y-1' 
                            : 'bg-slate-200 text-slate-400 cursor-not-allowed'}
                        ${isSubmitting ? 'opacity-80' : ''}
                    `}
                >
                    {isSubmitting ? (
                        <>
                            <Loader2 size={18} className="animate-spin md:w-6 md:h-6" />
                            <span>Procesando...</span>
                        </>
                    ) : (
                        <>
                            <span>Finalizar Venta</span>
                            {paidTotal >= total && <CheckCircle size={18} className="md:w-6 md:h-6" />}
                        </>
                    )}
                </button>
            </div>

        </div>
      </div>
    </div>
  );
};

export default CheckoutModal;
