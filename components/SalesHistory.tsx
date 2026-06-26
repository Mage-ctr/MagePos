
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { StorageService } from '../services/storage';
import { Sale, CartItem, PaymentMethodType } from '../types';
import { Calendar, Receipt, ChevronRight, Download, Search, X, RotateCcw, Lock, Trash2, Package, AlertCircle, ArrowLeft, Eye, AlertTriangle, CheckCircle, RefreshCw, Printer, TrendingUp, ShoppingBag, Clock, User, Loader2 } from 'lucide-react';
import RefundPanel from './RefundPanel';
import { APP_CONFIG } from '../constants';
import { formatCurrency } from '../utils/format';
import { generateReceiptPDF } from '../services/pdfGenerator';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';

const SalesHistory: React.FC = () => {
  const { user } = useAuth();
  const notification = useNotification();
  const [sales, setSales] = useState<Sale[]>([]);
  const [searchTerm, setSearchTerm] = useState(() => localStorage.getItem('sh_search_term') || '');
  const [isLoading, setIsLoading] = useState(false);
  
  const getTodayColombia = () => {
     return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  };
  const [selectedDate, setSelectedDate] = useState<string>(() => localStorage.getItem('sh_selected_date') || getTodayColombia());

  const [authSaleId, setAuthSaleId] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authPassword, setAuthPassword] = useState('');
  
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null); 
  const [refundQtyInput, setRefundQtyInput] = useState<Record<string, number>>({}); 

  // --- NEW REFUND METHOD STATES ---
  const [pendingRefund, setPendingRefund] = useState<{ item: CartItem, type: 'restock' | 'waste' } | null>(null);
  const [showMethodSelect, setShowMethodSelect] = useState(false);

  const [viewingSale, setViewingSale] = useState<Sale | null>(null);
  const [showDailySummary, setShowDailySummary] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- SUMMARY METRICS ---
  const summary = useMemo(() => {
    const validSales = sales.filter(s => s.status !== 'fully_refunded');
    const total = validSales.reduce((acc, s) => acc + s.total, 0);
    const count = validSales.length;
    const refunds = sales.filter(s => s.status === 'fully_refunded' || s.status === 'partial_refund').length;
    return { total, count, refunds };
  }, [sales]);

  const authInputRef = useRef<HTMLInputElement>(null);

  // Formateador de horas Colombiano
  const timeFormatter = new Intl.DateTimeFormat('es-CO', {
      hour: '2-digit', minute: '2-digit',
      timeZone: 'America/Bogota'
  });

  // Formateador de fecha/hora completo
  const dateTimeFormatter = new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'short', timeStyle: 'short',
      timeZone: 'America/Bogota'
  });

  const dateFormatter = new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'long',
      timeZone: 'America/Bogota'
  });

  useEffect(() => {
    localStorage.setItem('sh_search_term', searchTerm);
  }, [searchTerm]);

  useEffect(() => {
    localStorage.setItem('sh_selected_date', selectedDate);
    loadSales(selectedDate);

    // --- REALTIME ---
    const sub = StorageService.subscribe('sales', () => {
        loadSales(selectedDate);
    });

    return () => StorageService.unsubscribe(sub);
  }, [selectedDate]);

  useEffect(() => {
      if(showAuthModal) setTimeout(() => authInputRef.current?.focus(), 100);
  }, [showAuthModal]);

  const loadSales = async (date: string) => {
      setIsLoading(true);
      try {
          const data = await StorageService.getSales(date);
          setSales(data);
      } finally {
          setIsLoading(false);
      }
  };

  // BUSCADOR RESTRINGIDO SOLO A # DE TICKET (dailyId)
  const filteredSales = useMemo(() => {
    return sales.filter(sale => {
      if (!searchTerm) return true;
      // Solo buscamos coincidencia en el número de ticket diario
      const dailyIdStr = sale.dailyId?.toString() || '';
      return dailyIdStr.includes(searchTerm);
    });
  }, [sales, searchTerm]);

  // --- SUMMARY METRICS ---

  const handleInitiateRefundAuth = (saleId: string) => {
      setAuthSaleId(saleId);
      setShowAuthModal(true);
  };

  const handleAuthSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (authPassword === APP_CONFIG.refundPassword) {
          setShowAuthModal(false);
          setAuthPassword('');
          
          const saleToEdit = sales.find(s => s.id === authSaleId);
          if (saleToEdit) {
              setSelectedSale(saleToEdit);
              const inputs: Record<string, number> = {};
              saleToEdit.items.forEach(item => {
                  inputs[item.cartId] = 0;
              });
              setRefundQtyInput(inputs);
          }
          setAuthSaleId(null);
      } else {
          notification.alert({ title: 'Acceso Denegado', message: 'La contraseña de devolución es incorrecta.', type: 'error' });
          setAuthPassword('');
          authInputRef.current?.focus();
      }
  };

  const handleRefundItem = async (item: CartItem, type: 'restock' | 'waste') => {
      const qty = refundQtyInput[item.cartId];
      if (!qty || qty <= 0) {
          notification.alert({ title: 'Cantidad Inválida', message: 'Por favor, ingrese un número mayor a cero.', type: 'error' });
          return;
      }
      
      const available = item.quantity - (item.refundedQty || 0);
      if (qty > available) {
          notification.alert({ title: 'Límite Superado', message: `La cantidad máxima a devolver de este producto es ${available}.`, type: 'warning' });
          return;
      }

      if (!selectedSale || !user || isSubmitting) return;

      // En lugar de procesar directo, preguntamos el método
      setPendingRefund({ item, type });
      setShowMethodSelect(true);
  };

  const confirmRefund = async (details: Record<PaymentMethodType, number>) => {
    if (!pendingRefund || !selectedSale || !user || isSubmitting) return;
    
    const { item, type } = pendingRefund;
    const qty = refundQtyInput[item.cartId];

    setIsSubmitting(true);
    
    try {
        const refundAmount = await StorageService.processItemRefund(selectedSale.id, item.cartId, qty, type, user.id, details);
        
        if (refundAmount !== null) {
            notification.alert({ 
              title: 'Devolución Exitosa', 
              message: `La devolución se procesó correctamente. Se ha restado del inventario y ajustado el flujo de caja.`, 
              type: 'success' 
            });

            const updatedSales = await StorageService.getSales(selectedDate);
            setSales(updatedSales);
            const updatedSale = updatedSales.find(s => s.id === selectedSale.id);
            setSelectedSale(updatedSale || null);
            
            setRefundQtyInput(prev => ({...prev, [item.cartId]: 0}));
            setPendingRefund(null);
            setShowMethodSelect(false);
        } else {
            notification.alert({ title: 'Error', message: 'Ocurrió un error al procesar la devolución.', type: 'error' });
        }
    } catch (error) {
        notification.alert({ title: 'Error', message: 'No se pudo procesar la devolución.', type: 'error' });
    } finally {
        setIsSubmitting(false);
    }
  };

  const handlePrintReceipt = (sale: Sale) => {
    generateReceiptPDF(sale);
  };
  
  const handleDeleteSale = async (sale: Sale) => {
      // Pedimos confirmación antes de eliminar
      const confirmed = await notification.confirm({
          title: '¿Eliminar registros de venta?',
          message: `Esta acción eliminará permanentemente la venta #${sale.dailyId || sale.id.slice(-6)} de la base de datos. Solo debe hacerse para corregir errores graves de duplicidad o pruebas.`,
          type: 'warning'
      });

      if (confirmed) {
          setIsSubmitting(true);
          try {
              await StorageService.deleteSale(sale.id);
              notification.alert({ title: 'Venta Eliminada', message: 'El registro ha sido removido.', type: 'success' });
              loadSales(selectedDate);
          } catch (e) {
              notification.alert({ title: 'Error', message: 'No se pudo eliminar la venta.', type: 'error' });
          } finally {
              setIsSubmitting(false);
          }
      }
  };

  return (
    <div className="p-4 h-full flex flex-col overflow-hidden bg-transparent">
      {/* Header Section */}
      <div className="flex justify-between items-center mb-4 shrink-0 px-1">
          <div>
              <h2 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                  <Receipt className="text-pos-accent" size={22} />
                  Historial de Ventas
              </h2>
          </div>
          <button 
              onClick={() => loadSales(selectedDate)} 
              disabled={isLoading}
              className={`p-2 rounded-xl transition-all ${isLoading ? 'bg-slate-100 text-slate-400 rotate-180' : 'bg-white text-pos-accent hover:bg-pos-accent hover:text-white shadow-sm border border-slate-100 hover:scale-110 active:scale-90'}`}
          >
              <RefreshCw size={18} className={isLoading ? 'animate-spin' : ''} />
          </button>
      </div>

      {/* Filters Section */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 shrink-0 px-1">
          <div className="relative group">
              <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-pos-accent transition-colors" size={16} />
              <input 
                  type="date" 
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-pos-accent/20 focus:border-pos-accent transition-all shadow-sm cursor-pointer"
              />
          </div>
          <div className="relative group">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-pos-accent transition-colors" size={16} />
              <input 
                  type="text" 
                  placeholder="Buscar ticket..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-pos-accent/20 focus:border-pos-accent transition-all shadow-sm"
              />
              {searchTerm && (
                  <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500">
                      <X size={14} />
                  </button>
              )}
          </div>
      </div>

      {/* Daily Summary Button */}
      <div className="mb-4 flex justify-center shrink-0">
          <button 
              onClick={() => setShowDailySummary(true)}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-slate-600 hover:border-pos-accent hover:text-pos-accent transition-all font-black text-[10px] uppercase tracking-widest shadow-sm active:scale-95 group"
          >
              <TrendingUp size={14} className="text-pos-accent" />
              Resumen del Día
              <ChevronRight size={12} className="text-slate-400 group-hover:text-pos-accent" />
          </button>
      </div>

      {/* Main List Area */}
      <div className="bg-white rounded-[2rem] border border-slate-200 flex flex-col flex-1 overflow-hidden shadow-sm">
        <div className="flex-1 overflow-auto bg-slate-50/20">
          
          {/* DESKTOP TABLE VIEW */}
          <table className="w-full text-left border-collapse hidden lg:table">
            <thead className="bg-slate-100 sticky top-0 z-10 text-slate-500 text-sm uppercase font-semibold tracking-wider">
              <tr>
                <th className="p-5 border-b border-slate-200">Ticket #</th>
                <th className="p-5 border-b border-slate-200">Vendedor</th>
                <th className="p-5 border-b border-slate-200">Estado</th>
                <th className="p-5 border-b border-slate-200">Hora</th>
                <th className="p-5 border-b border-slate-200">Métodos</th>
                <th className="p-5 border-b border-slate-200">Items</th>
                <th className="p-5 border-b border-slate-200 text-right">Total</th>
                <th className="p-5 border-b border-slate-200 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
               {filteredSales.length === 0 ? (
                 <tr>
                     <td colSpan={8} className="p-16 text-center text-slate-300">
                        <div className="flex flex-col items-center justify-center gap-3">
                           <div className="w-16 h-16 bg-slate-100 rounded-3xl flex items-center justify-center">
                               <Receipt size={32} className="opacity-20" />
                           </div>
                           <span className="text-[10px] font-black uppercase tracking-widest">No se encontraron ventas</span>
                        </div>
                     </td>
                 </tr>
               ) : (
                 filteredSales.map(sale => {
                     const isFullyRefunded = sale.status === 'fully_refunded';
                     const originalTotal = sale.items.reduce((acc, item) => acc + item.total, 0);
                     const refundedAmount = sale.items.reduce((acc, item) => acc + ((item.refundedQty || 0) * (item.total / item.quantity)), 0);
                     const itemsCount = sale.items.length;
                     const isPartial = sale.status === 'partial_refund';

                     return (
                    <tr key={sale.id} className={`transition-colors ${isFullyRefunded ? 'bg-red-50/50 hover:bg-red-100/50' : (isPartial ? 'bg-amber-50 hover:bg-amber-100' : 'hover:bg-slate-50')}`}>
                       <td className="p-5">
                           <div className="flex flex-col">
                               <span className="font-bold text-pos-accent text-xl tracking-tighter">#{sale.dailyId || '---'}</span>
                               <span className="text-[9px] text-slate-400 font-bold mt-1 uppercase tracking-wider">ID: {sale.id.slice(-6)}</span>
                           </div>
                       </td>
                       <td className="p-5">
                           <div className="flex items-center gap-2">
                               <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center text-[10px] font-black border border-slate-200">
                                   {sale.userName ? sale.userName.charAt(0).toUpperCase() : 'U'}
                               </div>
                               <span className="text-sm font-bold text-slate-600 truncate max-w-[100px]" title={sale.userName}>
                                   {sale.userName?.split(' ')[0] || 'Usuario'}
                               </span>
                           </div>
                       </td>
                       <td className="p-5">
                           {isFullyRefunded ? (
                               <span className="px-3 py-1 rounded-lg bg-red-100 text-red-600 text-[10px] font-black uppercase tracking-wider border border-red-200">ANULADA</span>
                           ) : isPartial ? (
                               <span className="px-3 py-1 rounded-lg bg-amber-100 text-amber-600 text-[10px] font-black uppercase tracking-wider border border-amber-200">PARCIAL</span>
                           ) : (
                               <span className="px-3 py-1 rounded-lg bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-wider border border-emerald-100">COMPLETA</span>
                           )}
                       </td>
                       <td className="p-5">
                           <span className="text-sm font-bold text-slate-700">{timeFormatter.format(sale.timestamp)}</span>
                       </td>
                       <td className="p-5">
                          <div className="flex gap-1.5 flex-wrap">
                             {sale.paymentDetails && (Object.entries(sale.paymentDetails) as [string, number][]).map(([method, amount]) => {
                                 if (amount > 0) return (
                                     <span key={method} className="bg-slate-50 px-2 py-1 rounded-lg text-[9px] text-slate-500 font-bold border border-slate-200 uppercase tracking-tight">
                                         {method}
                                     </span>
                                 )
                                 return null;
                             })}
                          </div>
                       </td>
                       <td className="p-5">
                            <span className="text-sm font-bold text-slate-500">{itemsCount}</span>
                       </td>
                       <td className="p-5 text-right">
                        <div className="flex flex-col items-end">
                            {refundedAmount > 0 && (
                                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-tight mb-1">
                                    Venta: {formatCurrency(originalTotal)}
                                </span>
                            )}
                            <div className="flex flex-col items-end">
                                <span className={`font-black text-xl tracking-tighter ${isFullyRefunded ? 'text-slate-300' : 'text-slate-900'}`}>
                                    {formatCurrency(originalTotal - refundedAmount)}
                                </span>
                                {refundedAmount > 0 && !isFullyRefunded && (
                                    <span className="text-[9px] text-red-500 font-black mt-0.5">-{formatCurrency(refundedAmount)} DEV</span>
                                )}
                            </div>
                        </div>
                       </td>
                       <td className="p-5">
                           <div className="flex justify-end gap-3">
                               <button onClick={() => setViewingSale(sale)} className="text-blue-500 hover:scale-110 active:scale-95 transition-all" title="Detalle"><Eye size={20} /></button>
                               <button onClick={() => handlePrintReceipt(sale)} className="text-emerald-500 hover:scale-110 active:scale-95 transition-all" title="Ticket"><Printer size={20} /></button>
                               {!isFullyRefunded ? (
                                   <button onClick={() => handleInitiateRefundAuth(sale.id)} className="text-red-500 hover:scale-110 active:scale-95 transition-all" title="Devolución"><RotateCcw size={20} /></button>
                               ) : (
                                   <button onClick={() => handleDeleteSale(sale)} className="text-red-700 hover:scale-110 active:scale-95 transition-all" title="Eliminar definitivamente"><Trash2 size={20} /></button>
                               )}
                           </div>
                       </td>
                    </tr>
                 )})
               )}
            </tbody>
          </table>

          {/* MOBILE CARD VIEW */}
          <div className="lg:hidden flex flex-col gap-3 p-3 pb-24">
              {filteredSales.length === 0 ? (
                  <div className="p-16 text-center text-slate-300 bg-white rounded-3xl border border-slate-100">
                      <Receipt size={40} className="mx-auto mb-2 opacity-10" />
                      <p className="text-[10px] font-black uppercase tracking-widest">Sin registros</p>
                  </div>
              ) : (
                  filteredSales.map(sale => {
                      const isFullyRefunded = sale.status === 'fully_refunded';
                      const originalTotal = sale.items.reduce((acc, item) => acc + item.total, 0);
                      const refundedAmount = sale.items.reduce((acc, item) => acc + ((item.refundedQty || 0) * (item.total / item.quantity)), 0);

                      return (
                          <div key={sale.id} className={`bg-white rounded-[2rem] p-5 border shadow-sm relative transition-all active:scale-[0.98] ${isFullyRefunded ? 'opacity-60 bg-red-50/10 border-red-200 border-l-4 border-l-red-500' : 'border-slate-100'}`}>
                              <div className="flex justify-between items-start mb-4">
                                  <div>
                                      <div className="flex items-center gap-2">
                                          <span className="font-black text-pos-accent text-3xl tracking-tighter leading-none">#{sale.dailyId || '---'}</span>
                                          {isFullyRefunded && <span className="text-[7px] bg-red-600 text-white px-2 py-0.5 rounded-full font-black tracking-widest uppercase">Anulada</span>}
                                      </div>
                                  <div className="flex items-center gap-3 text-[10px] font-bold text-slate-400 mt-2 uppercase tracking-tight">
                                          <span className="flex items-center gap-1"><Clock size={10} className="text-slate-300" /> {timeFormatter.format(sale.timestamp)}</span>
                                          <span className="flex items-center gap-1"><User size={10} className="text-slate-300" /> {sale.userName?.split(' ')[0] || 'Cajero'}</span>
                                      </div>
                                      <div className="flex flex-wrap gap-1 mt-2">
                                          {Object.entries(sale.paymentDetails || {}).filter(([_, amount]) => amount > 0).map(([method]) => (
                                              <span key={method} className="bg-slate-100 text-[8px] font-black text-slate-500 px-2 py-0.5 rounded-full uppercase tracking-widest border border-slate-200">
                                                  {method}
                                              </span>
                                          ))}
                                      </div>
                                  </div>
                                  <div className="text-right flex flex-col items-end">
                                      {refundedAmount > 0 && (
                                          <span className="text-[8px] text-slate-400 font-black uppercase tracking-widest mb-1">VENTA {formatCurrency(originalTotal)}</span>
                                      )}
                                      <div className={`font-black text-2xl tracking-tighter leading-none ${isFullyRefunded ? 'text-slate-300 line-through' : 'text-slate-900'}`}>
                                          {formatCurrency(originalTotal - refundedAmount)}
                                      </div>
                                      {refundedAmount > 0 && !isFullyRefunded && (
                                          <span className="text-[9px] text-red-500 font-black mt-1">-{formatCurrency(refundedAmount)} DEV</span>
                                      )}
                                  </div>
                              </div>

                              <div className="bg-slate-50/50 rounded-2xl p-4 mb-5 border border-slate-100">
                                  <div className="text-[11px] text-slate-500 font-bold line-clamp-2 italic leading-relaxed">
                                      {sale.items.map(i => `${i.quantity}x ${i.name}`).join(', ')}
                                  </div>
                              </div>

                              <div className="flex gap-2">
                                  <button onClick={() => setViewingSale(sale)} className="flex-1 flex items-center justify-center gap-2 py-3 bg-blue-50 text-blue-600 rounded-2xl hover:bg-blue-100 transition-all text-[10px] font-black uppercase tracking-widest shadow-sm shadow-blue-50">
                                      <Eye size={16} /> Ver
                                  </button>
                                  <button onClick={() => handlePrintReceipt(sale)} className="flex-1 flex items-center justify-center gap-2 py-3 bg-emerald-50 text-emerald-600 rounded-2xl hover:bg-emerald-100 transition-all text-[10px] font-black uppercase tracking-widest shadow-sm shadow-emerald-50">
                                      <Printer size={16} /> Ticket
                                  </button>
                                  {!isFullyRefunded ? (
                                      <button onClick={() => handleInitiateRefundAuth(sale.id)} className="p-3 bg-red-50 text-red-600 rounded-2xl hover:bg-red-100 border border-red-100 transition-all shadow-sm shadow-red-50">
                                          <RotateCcw size={20} />
                                      </button>
                                  ) : (
                                      <button onClick={() => handleDeleteSale(sale)} className="p-3 bg-red-100 text-red-700 rounded-2xl hover:bg-red-200 border border-red-200 transition-all shadow-sm">
                                          <Trash2 size={20} />
                                      </button>
                                  )}
                              </div>
                          </div>
                      );
                  })
              )}
          </div>
        </div>
      </div>

      {/* Daily Summary Modal */}
      {showDailySummary && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-200">
              <div className="bg-white w-full max-w-sm rounded-[2.5rem] shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95">
                  <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                      <div>
                          <h3 className="text-lg font-black text-slate-900 tracking-tight leading-none">Resumen Diario</h3>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-2">{dateFormatter.format(new Date(selectedDate + 'T00:00:00'))}</p>
                      </div>
                      <button onClick={() => setShowDailySummary(false)} className="p-2 text-slate-400 hover:bg-slate-200 rounded-xl transition-all">
                          <X size={20} />
                      </button>
                  </div>
                  <div className="p-6 space-y-4">
                      <div className="bg-emerald-50/50 p-5 rounded-3xl flex items-center gap-5 border border-emerald-100">
                          <div className="w-12 h-12 bg-emerald-500 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-100">
                              <TrendingUp size={24} />
                          </div>
                          <div>
                              <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1">Total Ventas</p>
                              <p className="text-2xl font-black text-slate-900 tracking-tighter">{formatCurrency(summary.total)}</p>
                          </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                          <div className="bg-blue-50/50 p-5 rounded-3xl flex flex-col items-center text-center border border-blue-100">
                              <ShoppingBag size={20} className="text-blue-500 mb-2" />
                              <p className="text-[9px] font-black text-blue-600 uppercase tracking-widest mb-1">Tickets</p>
                              <p className="text-2xl font-black text-slate-900 tracking-tighter">{summary.count}</p>
                          </div>
                          <div className="bg-red-50/50 p-5 rounded-3xl flex flex-col items-center text-center border border-red-100">
                              <RotateCcw size={20} className="text-red-500 mb-2" />
                              <p className="text-[9px] font-black text-red-600 uppercase tracking-widest mb-1">Anulados</p>
                              <p className="text-2xl font-black text-slate-900 tracking-tighter">{summary.refunds}</p>
                          </div>
                      </div>
                  </div>
                  <div className="p-6 bg-slate-50 border-t border-slate-100">
                      <button onClick={() => setShowDailySummary(false)} className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl active:scale-[0.98] transition-all">
                          Entendido
                      </button>
                  </div>
              </div>
          </div>
      )}

      {viewingSale && (
          <div className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[90vh] animate-in zoom-in-95">
                  <div className="p-6 border-b border-slate-100 bg-slate-50 rounded-t-2xl flex justify-between items-center">
                      <div>
                          <h3 className="text-xl font-bold text-pos-text flex items-center gap-2">
                              <Receipt size={24} className="text-pos-accent"/>
                              Detalle de Venta
                          </h3>
                          <div className="flex items-center gap-2 mt-1">
                              <span className="bg-pos-accent text-white px-2 rounded font-mono font-bold">#{viewingSale.dailyId || '---'}</span>
                              <span className="text-slate-300">•</span>
                              <span className="text-sm text-slate-500">{dateTimeFormatter.format(viewingSale.timestamp)}</span>
                          </div>
                      </div>
                      <button onClick={() => setViewingSale(null)} className="p-2 hover:bg-slate-200 rounded-full text-slate-400 hover:text-pos-text transition-colors">
                          <X size={24} />
                      </button>
                  </div>

                  <div className="p-6 overflow-y-auto flex-1">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                          <div>
                              <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3">Productos</h4>
                              <table className="w-full text-left text-sm mb-6">
                                  <thead className="bg-slate-100 text-slate-500 font-bold uppercase">
                                      <tr>
                                          <th className="p-3 rounded-l-lg">Producto</th>
                                          <th className="p-3 text-center">Cant.</th>
                                          <th className="p-3 text-right rounded-r-lg">Total</th>
                                      </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                      {viewingSale.items.map((item, idx) => (
                                          <tr key={idx}>
                                              <td className="p-3 text-pos-text">{item.name}</td>
                                              <td className="p-3 text-center text-slate-600">{item.quantity}</td>
                                              <td className="p-3 text-right text-emerald-600 font-mono font-bold">{formatCurrency(item.total)}</td>
                                          </tr>
                                      ))}
                                  </tbody>
                              </table>
                          </div>
                          <div>
                              <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3">Formas de Pago</h4>
                              <div className="space-y-3">
                                  {Object.entries(viewingSale.paymentDetails).filter(([_, amount]) => amount > 0).map(([method, amount]) => {
                                      const code = viewingSale.transactionCodes?.[method];
                                      return (
                                          <div key={method} className="bg-slate-50 border border-slate-200 p-4 rounded-xl flex justify-between items-center">
                                              <div className="flex flex-col">
                                                  <span className="font-bold text-slate-700">{method}</span>
                                                  {code && <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-black mt-1">REF: {code}</span>}
                                              </div>
                                              <span className="font-black text-pos-text">{formatCurrency(amount)}</span>
                                          </div>
                                      );
                                  })}
                                  <div className="mt-6 pt-4 border-t-2 border-dashed border-slate-200 flex justify-between items-center text-xl font-black">
                                      <span className="text-slate-500">TOTAL</span>
                                      <span className="text-pos-accent">{formatCurrency(viewingSale.total)}</span>
                                  </div>
                              </div>
                          </div>
                      </div>
                  </div>
                  
                  <div className="p-4 bg-slate-50 border-t border-slate-100 rounded-b-2xl flex flex-col sm:flex-row gap-3">
                      <button 
                        onClick={() => handlePrintReceipt(viewingSale)}
                        className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-white border border-slate-200 text-slate-700 rounded-xl font-black text-sm hover:bg-slate-100 transition-all shadow-sm"
                      >
                        <Printer size={18} />
                        RE-IMPRIMIR TICKET
                      </button>
                      <button 
                        onClick={() => setViewingSale(null)} 
                        className="flex-1 px-6 py-3 bg-pos-accent text-white rounded-xl font-black text-sm hover:bg-blue-600 transition-all shadow-lg shadow-pos-accent/20"
                      >
                        CERRAR
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* Auth Modal for Refunds */}
      {showAuthModal && (
          <div className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4">
              <div className="bg-white rounded-[2.5rem] shadow-2xl p-8 w-full max-w-sm animate-in zoom-in-95 border border-slate-100">
                  <div className="flex flex-col items-center text-center mb-6">
                      <div className="w-16 h-16 bg-red-50 text-red-600 rounded-3xl flex items-center justify-center mb-4 border border-red-100">
                          <Lock size={32} />
                      </div>
                      <h3 className="font-black text-xl text-slate-900 tracking-tight">Autorizar Devolución</h3>
                      <p className="text-xs text-slate-400 mt-2 font-medium">Se requiere contraseña administrativa para proceder.</p>
                  </div>
                  <form onSubmit={handleAuthSubmit}>
                      <input 
                          ref={authInputRef}
                          type="password" 
                          className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 text-center text-2xl font-black mb-6 focus:border-red-500 focus:ring-0 outline-none transition-all placeholder:text-slate-200"
                          placeholder="••••••"
                          value={authPassword}
                          onChange={e => setAuthPassword(e.target.value)}
                      />
                      <div className="flex gap-3">
                          <button type="button" onClick={() => { setShowAuthModal(false); setAuthPassword(''); }} className="flex-1 py-4 text-slate-500 font-black text-[10px] uppercase tracking-widest hover:bg-slate-100 rounded-2xl transition-all">Cancelar</button>
                          <button type="submit" className="flex-[1.5] py-4 bg-red-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-red-200 hover:bg-red-700 transition-all active:scale-95">Verificar</button>
                      </div>
                  </form>
              </div>
          </div>
      )}

      {/* Detailed Refund Modal */}
      {selectedSale && (
          <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 rounded-[2.5rem] w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95">
                  <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
                      <div>
                          <h3 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                              <RotateCcw size={24} className="text-red-500" />
                              Gestionar Devoluciones
                          </h3>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-2">
                              Ticket #{selectedSale.dailyId} • {dateTimeFormatter.format(selectedSale.timestamp)}
                          </p>
                      </div>
                      <button onClick={() => setSelectedSale(null)} className="p-2 text-slate-400 hover:bg-slate-200 rounded-xl transition-all">
                          <X size={24} />
                      </button>
                  </div>
                  
                  <div className="p-6 overflow-y-auto flex-1 space-y-4">
                      {selectedSale.items.map(item => {
                          const maxRefundable = item.quantity - (item.refundedQty || 0);
                          const inputValue = refundQtyInput[item.cartId] ?? 0;

                          if (maxRefundable <= 0 && (item.refundedQty || 0) === 0) return null;

                          return (
                              <div key={item.cartId} className={`bg-white border border-slate-100 rounded-[2rem] p-6 flex flex-col md:flex-row items-center gap-6 transition-all ${maxRefundable <= 0 ? 'opacity-40 grayscale pointer-events-none' : 'hover:border-red-200'}`}>
                                  <div className="flex-1 w-full text-left">
                                      <div className="font-black text-lg text-slate-800 tracking-tight mb-2">{item.name}</div>
                                      <div className="flex flex-wrap gap-4">
                                          <div className="flex flex-col">
                                              <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Precio</span>
                                              <span className="text-sm font-bold text-emerald-600">{formatCurrency(item.appliedPrice)}</span>
                                          </div>
                                          <div className="flex flex-col">
                                              <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Comprado</span>
                                              <span className="text-sm font-bold text-slate-600">{item.quantity}</span>
                                          </div>
                                          <div className="flex flex-col">
                                              <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Devuelto</span>
                                              <span className="text-sm font-bold text-amber-500">{item.refundedQty || 0}</span>
                                          </div>
                                      </div>
                                  </div>

                                  {maxRefundable > 0 ? (
                                      <div className="flex items-center gap-4 bg-slate-50 p-2.5 rounded-2xl border border-slate-200 w-full md:w-auto">
                                          <div className="flex items-center gap-3 px-3">
                                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Cant:</span>
                                              <input 
                                                  type="number"
                                                  min="0"
                                                  max={maxRefundable}
                                                  step={item.isWeighable ? "0.001" : "1"}
                                                  value={inputValue || ''}
                                                  onChange={e => {
                                                      const val = parseFloat(e.target.value);
                                                      setRefundQtyInput(prev => ({...prev, [item.cartId]: isNaN(val) ? 0 : val}));
                                                  }}
                                                  className="w-20 bg-white border border-slate-200 rounded-xl py-2 px-1 text-center text-lg font-black text-slate-900 outline-none focus:border-red-500 shadow-sm"
                                                  onWheel={(e) => e.currentTarget.blur()}
                                              />
                                              <span className="text-slate-400 font-bold text-xs">/ {maxRefundable}</span>
                                          </div>
                                          
                                          <div className="flex gap-2 border-l border-slate-200 pl-4 py-1">
                                              <button 
                                                  onClick={() => handleRefundItem(item, 'restock')}
                                                  className="p-3 bg-white text-emerald-600 hover:bg-emerald-600 hover:text-white rounded-xl transition-all border border-emerald-100 shadow-sm flex items-center gap-2 group"
                                                  title="Devolver al Inventario"
                                              >
                                                  {isSubmitting ? <Loader2 size={20} className="animate-spin" /> : <Package size={20} />}
                                                  <span className="text-[8px] font-black uppercase tracking-wider hidden group-hover:block">Stock</span>
                                              </button>
                                              <button 
                                                  onClick={() => handleRefundItem(item, 'waste')}
                                                  className="p-3 bg-white text-red-600 hover:bg-red-600 hover:text-white rounded-xl transition-all border border-red-100 shadow-sm flex items-center gap-2 group"
                                                  title="Registrar como Merma"
                                              >
                                                  <Trash2 size={20} />
                                                  <span className="text-[8px] font-black uppercase tracking-wider hidden group-hover:block">Merma</span>
                                              </button>
                                          </div>
                                      </div>
                                  ) : (
                                      <div className="bg-emerald-50 px-6 py-3 rounded-2xl border border-emerald-100 text-emerald-600 font-black text-[10px] uppercase tracking-[0.2em] flex items-center gap-2">
                                          <CheckCircle size={16} /> Devuelto
                                      </div>
                                  )}
                              </div>
                          );
                      })}
                      
                      {selectedSale.items.every(i => (i.quantity - (i.refundedQty||0)) <= 0) && (
                          <div className="bg-slate-50/50 rounded-[2.5rem] border-2 border-dashed border-slate-200 p-12 text-center text-slate-400">
                              <CheckCircle size={48} className="mx-auto mb-4 text-emerald-500/30" />
                              <p className="font-black uppercase tracking-widest text-xs">Venta completamente devuelta</p>
                          </div>
                      )}
                  </div>

                  <div className="p-6 bg-red-50/50 border-t border-slate-100 text-center shrink-0">
                      <div className="flex items-center justify-center gap-3 text-red-600 max-w-md mx-auto">
                          <AlertCircle size={18} className="shrink-0" />
                          <p className="text-[10px] font-bold uppercase leading-relaxed tracking-wider">
                              Las devoluciones afectan el flujo de caja y actualizan el inventario según el tipo seleccionado.
                          </p>
                      </div>
                  </div>
              </div>
          </div>
      )}

      {/* Panel de Devolución Detallado */}
      {showMethodSelect && pendingRefund && (
          <RefundPanel 
            total={refundQtyInput[pendingRefund.item.cartId] * (pendingRefund.item.total / pendingRefund.item.quantity)}
            onClose={() => { setShowMethodSelect(false); setPendingRefund(null); }}
            onConfirm={confirmRefund}
            isSubmitting={isSubmitting}
          />
      )}
    </div>
  );
};

export default SalesHistory;
