
import React, { useState, useEffect } from 'react';
import { StorageService } from '../services/storage';
import { CashShift } from '../types';
import { formatCurrency } from '../utils/format';
import { Calendar, Search, Edit2, AlertTriangle, ArrowRight, Save, X, DollarSign, History, User, Printer, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_USERS } from '../constants';
import { generateShiftReportPDF } from '../services/pdfGenerator';
import { useNotification } from '../context/NotificationContext';

const ShiftHistory: React.FC = () => {
    const { user } = useAuth();
    const notification = useNotification();
    const [shifts, setShifts] = useState<CashShift[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [offset, setOffset] = useState(0);
    const LIMIT = 10;
    
    // Editing State
    const [editingShift, setEditingShift] = useState<CashShift | null>(null);
    const [editActualCash, setEditActualCash] = useState<string>('');
    const [editNextBase, setEditNextBase] = useState<string>('');

    // Formateador de fecha/hora completo
    const dateTimeFormatter = new Intl.DateTimeFormat('es-CO', {
        dateStyle: 'short', timeStyle: 'short',
        timeZone: 'America/Bogota'
    });

    useEffect(() => {
        loadShifts(true);

        // --- REALTIME ---
        const sub = StorageService.subscribe('shifts', () => {
            loadShifts(true);
        });

        return () => StorageService.unsubscribe(sub);
    }, []);

    const loadShifts = async (reset = false) => {
        setIsLoading(true);
        try {
            const newOffset = reset ? 0 : offset;
            const data = await StorageService.getShifts(LIMIT, newOffset);
            
            if (reset) {
                setShifts(data);
                setOffset(LIMIT);
            } else {
                setShifts(prev => [...prev, ...data]);
                setOffset(prev => prev + LIMIT);
            }
            
            setHasMore(data.length === LIMIT);
        } finally {
            setIsLoading(false);
        }
    };

    const handleEditClick = (shift: CashShift) => {
        setEditingShift(shift);
        setEditActualCash(shift.actualFinalCash?.toString() || '0');
        setEditNextBase(shift.nextShiftBase?.toString() || '0');
    };

    const handlePrintClick = async (shift: CashShift) => {
        const details = await StorageService.getShiftDetails(shift);
        if (details) {
            const extraStats = { 
                refunds: details.totalRefunds, 
                refundBreakdown: details.refundBreakdown,
                expenses: details.totalExpenses 
            };
            generateShiftReportPDF(shift, details.breakdown, false, extraStats);
        }
    };

    const handleSaveEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingShift || !user) return;

        const newCash = parseFloat(editActualCash);
        const newBase = parseFloat(editNextBase);

        if (isNaN(newCash) || isNaN(newBase)) {
            notification.alert({ title: 'Valores Inválidos', message: 'Por favor, ingrese números válidos para el efectivo y la base.', type: 'error' });
            return;
        }

        const success = await StorageService.updateShift(editingShift.id, newCash, newBase, user.name);
        if (success) {
            setEditingShift(null);
            loadShifts();
            notification.alert({ title: 'Turno Actualizado', message: 'Los datos del turno se han guardado correctamente.', type: 'success' });
        } else {
            notification.alert({ title: 'Error', message: 'No se pudo actualizar el turno. Intente nuevamente.', type: 'error' });
        }
    };

    const getUserName = (userId: string) => {
        const u = DEFAULT_USERS.find(u => u.id === userId);
        return u ? u.name : 'Usuario';
    };

    const filteredShifts = shifts.filter(s => {
        if (!searchTerm) return true;
        const term = searchTerm.toLowerCase();
        // Search in local string
        const dateStr = dateTimeFormatter.format(s.startTime).toLowerCase();
        const userName = (s.userName || getUserName(s.userId)).toLowerCase();
        return dateStr.includes(term) || s.id.toLowerCase().includes(term) || userName.includes(term);
    });

    return (
        <div className="p-6 h-full flex flex-col overflow-hidden relative bg-transparent">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 mb-2">Auditoría de Cierres</h1>
                    <p className="text-slate-500">Historial y corrección de arqueos de caja</p>
                </div>
                
                 <div className="relative w-full md:w-96">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Search size={20} />
                    </div>
                    <input 
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Buscar fecha o usuario..."
                        className="w-full bg-white border border-slate-200 rounded-xl py-3 pl-10 pr-4 text-slate-900 focus:border-pos-accent focus:ring-1 focus:ring-pos-accent outline-none transition-all shadow-sm"
                    />
                 </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 flex flex-col flex-1 overflow-hidden shadow-sm">
                <div className="flex-1 overflow-auto bg-white">
                    
                    {/* DESKTOP TABLE */}
                    <table className="w-full text-left border-collapse hidden md:table">
                        <thead className="bg-slate-50 sticky top-0 z-10 text-slate-500 text-xs uppercase font-bold tracking-wider border-b border-slate-200">
                            <tr>
                                <th className="p-4">Usuario</th>
                                <th className="p-4">Estado</th>
                                <th className="p-4">Apertura</th>
                                <th className="p-4 text-right">Base Ini.</th>
                                <th className="p-4 text-right">Ventas Efect.</th>
                                <th className="p-4 text-right">Diferencia</th>
                                <th className="p-4 text-center">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredShifts.map(shift => {
                                const isOpen = shift.status === 'open';
                                const diff = shift.difference || 0;
                                const cashSales = (shift.expectedFinalCash || 0) - shift.initialBase;
                                
                                return (
                                    <tr key={shift.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="p-4">
                                            <div className="flex items-center gap-2 text-slate-900 font-medium">
                                                <div className="p-1 bg-slate-100 rounded-full text-slate-500">
                                                    <User size={12} />
                                                </div>
                                                <span title={shift.userId}>{shift.userName || getUserName(shift.userId)}</span>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            {isOpen ? (
                                                <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded text-[10px] font-bold uppercase border border-emerald-200">Abierto</span>
                                            ) : (
                                                <div className="flex flex-col gap-1">
                                                    <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-[10px] font-bold uppercase w-fit border border-slate-200">Cerrado</span>
                                                    {shift.isEdited && (
                                                        <span className="text-[10px] text-amber-600 flex items-center gap-1">
                                                            <Edit2 size={10} /> Editado
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </td>
                                        <td className="p-4 text-slate-600">
                                            <div className="flex items-center gap-2 text-xs">
                                                <Calendar size={14} className="text-slate-400" />
                                                {dateTimeFormatter.format(shift.startTime)}
                                            </div>
                                        </td>
                                        <td className="p-4 text-right font-mono text-slate-500 text-sm">
                                            {formatCurrency(shift.initialBase)}
                                        </td>
                                        <td className="p-4 text-right font-mono text-emerald-600 font-medium text-sm">
                                            {isOpen ? 'En curso' : formatCurrency(cashSales)}
                                        </td>
                                        <td className="p-4 text-right">
                                            {!isOpen && (
                                                <span className={`font-bold font-mono text-sm px-2 py-1 rounded ${diff === 0 ? 'text-emerald-600 bg-emerald-50' : (diff < 0 ? 'text-red-600 bg-red-50' : 'text-blue-600 bg-blue-50')}`}>
                                                    {diff > 0 ? '+' : ''}{formatCurrency(diff)}
                                                </span>
                                            )}
                                        </td>
                                        <td className="p-4 text-center">
                                            <div className="flex items-center justify-center gap-2">
                                                {!isOpen && (
                                                    <>
                                                        <button 
                                                            onClick={() => handlePrintClick(shift)}
                                                            className="p-2 text-slate-400 hover:text-pos-accent hover:bg-pos-accent/10 rounded transition-colors"
                                                            title="Reimprimir Reporte"
                                                        >
                                                            <Printer size={18} />
                                                        </button>
                                                        <button 
                                                            onClick={() => handleEditClick(shift)}
                                                            className="p-2 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded transition-colors"
                                                            title="Corregir Arqueo"
                                                        >
                                                            <Edit2 size={18} />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    {/* LOAD MORE BUTTON */}
                    {hasMore && !searchTerm && (
                        <div className="p-4 flex justify-center border-t border-slate-100">
                            <button 
                                onClick={() => loadShifts()}
                                disabled={isLoading}
                                className="flex items-center gap-2 px-6 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold transition-all disabled:opacity-50"
                            >
                                {isLoading ? <RefreshCw size={18} className="animate-spin" /> : <History size={18} />}
                                Cargar más cierres
                            </button>
                        </div>
                    )}

                    {/* MOBILE CARD VIEW */}
                    <div className="md:hidden p-4 space-y-4">
                        {filteredShifts.length === 0 ? (
                             <div className="text-center py-10 text-slate-400">No se encontraron turnos.</div>
                        ) : (
                            filteredShifts.map(shift => {
                                const isOpen = shift.status === 'open';
                                const diff = shift.difference || 0;
                                const cashSales = (shift.expectedFinalCash || 0) - shift.initialBase;
                                
                                return (
                                    <div key={shift.id} className="bg-slate-50 rounded-xl p-4 border border-slate-200 shadow-sm">
                                        <div className="flex justify-between items-start mb-2">
                                            <div className="flex items-center gap-2">
                                                <div className="bg-slate-200 p-1.5 rounded-full text-slate-600"><User size={14} /></div>
                                                <span className="font-bold text-slate-900">{shift.userName || getUserName(shift.userId)}</span>
                                            </div>
                                            {isOpen ? (
                                                <span className="bg-emerald-100 text-emerald-700 text-[10px] px-2 py-1 rounded font-bold uppercase border border-emerald-200">Abierto</span>
                                            ) : (
                                                <span className="bg-slate-200 text-slate-600 text-[10px] px-2 py-1 rounded font-bold uppercase border border-slate-300">Cerrado</span>
                                            )}
                                        </div>
                                        
                                        <div className="text-xs text-slate-500 mb-3 flex items-center gap-1">
                                            <Calendar size={12} />
                                            {dateTimeFormatter.format(shift.startTime)}
                                        </div>

                                        <div className="grid grid-cols-2 gap-2 text-sm mb-3">
                                            <div className="bg-white p-2 rounded border border-slate-100 shadow-sm">
                                                <span className="text-[10px] text-slate-400 block uppercase font-bold">Base Ini.</span>
                                                <span className="font-mono text-slate-600">{formatCurrency(shift.initialBase)}</span>
                                            </div>
                                            <div className="bg-white p-2 rounded border border-slate-100 shadow-sm">
                                                <span className="text-[10px] text-slate-400 block uppercase font-bold">Ventas Efec.</span>
                                                <span className="font-mono text-emerald-600">{isOpen ? '-' : formatCurrency(cashSales)}</span>
                                            </div>
                                        </div>

                                        {!isOpen && (
                                            <div className="flex justify-between items-center border-t border-slate-200 pt-3">
                                                <div className={`text-sm font-bold flex items-center gap-1 ${diff === 0 ? 'text-emerald-600' : (diff < 0 ? 'text-red-600' : 'text-blue-600')}`}>
                                                    <span className="text-slate-400 font-normal text-[10px] uppercase mr-1">Dif:</span>
                                                    {diff > 0 ? '+' : ''}{formatCurrency(diff)}
                                                </div>
                                                <div className="flex gap-2">
                                                    <button onClick={() => handlePrintClick(shift)} className="p-2 bg-white border border-slate-200 text-pos-accent rounded-lg hover:bg-slate-50 transition-colors shadow-sm"><Printer size={18} /></button>
                                                    <button onClick={() => handleEditClick(shift)} className="p-2 bg-white border border-slate-200 text-slate-400 rounded-lg hover:bg-slate-50 transition-colors shadow-sm"><Edit2 size={18} /></button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )
                            })
                        )}
                    </div>
                </div>
            </div>

            {/* Modal de Edición */}
            {editingShift && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="bg-amber-50 p-6 border-b border-amber-100 flex justify-between items-center">
                            <h2 className="text-xl font-bold text-amber-600 flex items-center gap-2">
                                <AlertTriangle size={24} />
                                Corregir Cierre
                            </h2>
                            <button onClick={() => setEditingShift(null)} className="text-slate-400 hover:text-slate-600 transition-colors"><X size={24}/></button>
                        </div>
                        
                        <form onSubmit={handleSaveEdit} className="p-6 space-y-6">
                            <div className="bg-slate-50 p-4 rounded-2xl text-sm space-y-2 border border-slate-100">
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Usuario:</span>
                                    <span className="text-slate-900 font-bold">{editingShift.userName || getUserName(editingShift.userId)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Total Esperado:</span>
                                    <span className="text-emerald-600 font-bold">{formatCurrency(editingShift.expectedFinalCash || 0)}</span>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Efectivo Real en Caja (Corregido)</label>
                                <div className="relative">
                                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                                    <input 
                                        type="number" 
                                        value={editActualCash}
                                        onChange={e => setEditActualCash(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 pl-9 text-slate-900 focus:border-pos-accent outline-none font-bold text-lg shadow-sm"
                                        onWheel={(e) => e.currentTarget.blur()}
                                        onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }}
                                        autoFocus
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Base dejada para sig. turno</label>
                                <input 
                                    type="number" 
                                    value={editNextBase}
                                    onChange={e => setEditNextBase(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-900 focus:border-pos-accent outline-none shadow-sm"
                                    onWheel={(e) => e.currentTarget.blur()}
                                    onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }}
                                />
                            </div>
                            
                            <div className="pt-4 flex gap-3">
                                <button type="button" onClick={() => setEditingShift(null)} className="flex-1 py-3 text-slate-500 hover:bg-slate-100 rounded-xl font-bold transition-colors">Cancelar</button>
                                <button type="submit" className="flex-1 py-3 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-amber-600/20 transition-all active:scale-[0.98]">
                                    <Save size={18} /> Guardar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ShiftHistory;
