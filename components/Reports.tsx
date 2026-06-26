
import React, { useState, useEffect, useMemo } from 'react';
import { StorageService } from '../services/storage';
import { Sale, Product, CashMovement } from '../types';
import { formatCurrency } from '../utils/format';
import { 
    TrendingUp, 
    CreditCard, 
    ShoppingBag, 
    DollarSign, 
    Wallet,
    AlertTriangle,
    Calendar,
    BarChart3,
    PieChart,
    Award,
    RefreshCw,
    History,
    ArrowDownLeft,
    ArrowUpRight,
    User,
    Clock,
    ChevronDown,
    ChevronUp
} from 'lucide-react';
import SearchableSelect from './SearchableSelect';

// --- COLORES DEL SISTEMA PARA GRÁFICOS ---
const COLORS = [
    '#3b82f6', // blue-500
    '#8b5cf6', // violet-500
    '#10b981', // emerald-500
    '#f59e0b', // amber-500
    '#ef4444', // red-500
    '#6366f1', // indigo-500
];

const Reports: React.FC = () => {
    // --- ESTADO ---
    const [sales, setSales] = useState<Sale[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [movements, setMovements] = useState<CashMovement[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [showAllLowStock, setShowAllLowStock] = useState(false);
    
    // Fecha por defecto: Hoy en Colombia
    const getToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
    const [selectedDate, setSelectedDate] = useState<string>(() => localStorage.getItem('rep_selected_date') || getToday());
    const [rangeType, setRangeType] = useState<'day' | 'week' | 'month'>(() => (localStorage.getItem('rep_range_type') as any) || 'day');
    const [selectedUserId, setSelectedUserId] = useState<string>(() => localStorage.getItem('rep_selected_user') || 'all');

    useEffect(() => {
        localStorage.setItem('rep_selected_date', selectedDate);
        localStorage.setItem('rep_range_type', rangeType);
        localStorage.setItem('rep_selected_user', selectedUserId);
        loadData();

        // --- REALTIME ---
        const subSales = StorageService.subscribe('sales', () => {
            loadData();
        });
        
        const subMovements = StorageService.subscribe('cash_movements', () => {
            loadData();
        });

        return () => {
            StorageService.unsubscribe(subSales);
            StorageService.unsubscribe(subMovements);
        };
    }, [selectedDate, rangeType]);

    const loadData = async () => {
        setIsLoading(true);
        try {
            // Utilizamos Promise.allSettled para que si falla una consulta, las demás sigan funcionando y se muestre lo que sí cargó.
            const [salesRes, productsRes, movementsRes] = await Promise.allSettled([
                StorageService.getSales(selectedDate, rangeType),
                StorageService.getProducts(),
                StorageService.getMovements(selectedDate, rangeType)
            ]);

            if (salesRes.status === 'fulfilled') setSales(salesRes.value);
            if (productsRes.status === 'fulfilled') setProducts(productsRes.value);
            if (movementsRes.status === 'fulfilled') setMovements(movementsRes.value);

            if (salesRes.status === 'rejected') console.error("Error loading sales:", salesRes.reason);
            if (productsRes.status === 'rejected') console.error("Error loading products:", productsRes.reason);
            if (movementsRes.status === 'rejected') console.error("Error loading movements:", movementsRes.reason);
            
        } catch (error) {
            console.error("Error loading report data:", error);
        } finally {
            setIsLoading(false);
        }
    };

    // --- CÁLCULOS Y MÉTRICAS ---
    const metrics = useMemo(() => {
        // 0. Usuarios Disponibles para filtrar (basado en la actividad del periodo)
        const availableUsers = new Map<string, string>();
        sales.forEach(s => {
            if (s.userId && s.userName) availableUsers.set(s.userId, s.userName);
        });
        movements.forEach(m => {
            if (m.userId && m.userName) availableUsers.set(m.userId, m.userName);
        });

        // 1. Filtrar por Usuario si aplica
        const filteredSales = selectedUserId === 'all' ? sales : sales.filter(s => s.userId === selectedUserId);
        const filteredMovements = selectedUserId === 'all' ? movements : movements.filter(m => m.userId === selectedUserId);

        const validSales = filteredSales; // We include all sales and account for refunds via movements
        const refundedSales = filteredSales.filter(s => s.status === 'fully_refunded' || s.status === 'partial_refund');

        // Total de devoluciones desde movimientos
        const totalRefundAmount = filteredMovements
            .filter(m => m.type === 'out' && m.reason.includes('Devolución'))
            .reduce((sum, m) => sum + m.amount, 0);

        // 1. Totales Generales (NETO: Ventas - Devoluciones)
        const totalRevenue = Math.max(0, validSales.reduce((sum, s) => sum + s.total, 0) - totalRefundAmount);
        const totalTx = validSales.length;
        const avgTicket = totalTx > 0 ? totalRevenue / totalTx : 0;
        
        // 2. Costos y Ganancias
        let totalCost = 0;
        const prodStats: Record<string, {name: string, qty: number, revenue: number, profit: number}> = {};

        validSales.forEach(sale => {
            sale.items.forEach(item => {
                const product = products.find(p => p.id === item.id);
                let unitCost = item.calculatedCost || product?.cost || 0;

                // Lógica especial para costos de Combos
                if (product?.type === 'combo' && product.comboItems) {
                    const comboCost = product.comboItems.reduce((acc, comp) => {
                            const subP = products.find(p => p.id === comp.productId);
                            return acc + ((subP?.cost || 0) * comp.quantity);
                    }, 0);
                    unitCost = comboCost;
                }

                const netQty = Math.max(0, item.quantity - (item.refundedQty || 0));
                const itemCostTotal = unitCost * netQty;
                totalCost += itemCostTotal;

                // Valor neto de venta para este item
                const itemNetRevenue = (item.total / item.quantity) * netQty;

                // Acumular estadísticas por producto
                if (!prodStats[item.id]) {
                    prodStats[item.id] = { name: item.name, qty: 0, revenue: 0, profit: 0 };
                }
                prodStats[item.id].qty += netQty;
                prodStats[item.id].revenue += itemNetRevenue;
                prodStats[item.id].profit += (itemNetRevenue - itemCostTotal);
            });
        });

        // Merma
        let wasteCost = 0;
        validSales.forEach(sale => {
             sale.items.forEach(item => {
                if (item.wasteQty && item.wasteQty > 0) {
                     const unitCost = item.calculatedCost || products.find(p => p.id === item.id)?.cost || 0;
                     wasteCost += unitCost * item.wasteQty;
                }
             });
        });

        const grossProfit = totalRevenue - totalCost - wasteCost;
        const margin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

        // 3. Métodos de Pago
        const grossPayments: Record<string, number> = {};
        const netPayments: Record<string, number> = {};
        
        // Sumar ingresos de ventas (TODAS, incluso las devueltas, para el flujo de caja inicial)
        filteredSales.forEach(s => {
            const totalPaid = Object.values(s.paymentDetails).reduce((a, b) => a + Number(b), 0);
            const isGrossStored = totalPaid > (s.total + 10); 

            (Object.entries(s.paymentDetails) as [string, any][]).forEach(([method, amount]) => {
                const val = Number(amount);
                if (val > 0) {
                    const netSaleAmount = (method === 'Efectivo' && isGrossStored) 
                        ? Math.max(0, val - (s.change || 0)) 
                        : val;
                    
                    grossPayments[method] = (grossPayments[method] || 0) + netSaleAmount;
                    netPayments[method] = (netPayments[method] || 0) + netSaleAmount;
                }
            });
        });

        // Solo los movimientos afectan el NETO
        filteredMovements.forEach(m => {
            // El fallback 'Efectivo' maneja registros anteriores (sin paymentMethod definido)
            const method = m.paymentMethod || 'Efectivo';
            if (m.type === 'out') {
                netPayments[method] = (netPayments[method] || 0) - m.amount;
            } else {
                netPayments[method] = (netPayments[method] || 0) + m.amount;
                grossPayments[method] = (grossPayments[method] || 0) + m.amount;
            }
        });

        const cashNet = netPayments['Efectivo'] || 0;

        // 4. Actividad por Hora (Corregido con TimeZone Colombia)
        const activityByHour = new Array(24).fill(0);
        const hourFormatter = new Intl.DateTimeFormat('en-US', {
            hour: 'numeric',
            hour12: false,
            timeZone: 'America/Bogota' // Forzar hora Colombia
        });

        validSales.forEach(s => {
            try {
                const hourStr = hourFormatter.format(new Date(s.timestamp));
                let hour = parseInt(hourStr);
                
                // Edge case: a veces devuelve 24 en lugar de 0
                if (hour === 24) hour = 0;
                
                if (!isNaN(hour) && hour >= 0 && hour < 24) {
                    activityByHour[hour] += s.total;
                }
            } catch (e) {
                console.error("Error calculando hora", e);
            }
        });

        // 5. Tops
        const allProducts = Object.values(prodStats);
        const topSelling = [...allProducts].sort((a, b) => b.qty - a.qty).slice(0, 5);
        const topProfit = [...allProducts].sort((a, b) => b.profit - a.profit).slice(0, 5);

        // 6. Resumen de Movimientos
        let totalMovementsIn = 0;
        let totalMovementsOut = 0;
        filteredMovements.forEach(m => {
            if (m.type === 'in') totalMovementsIn += m.amount;
            else if (m.type === 'out') totalMovementsOut += m.amount;
        });

        return {
            totalRevenue,
            totalTx,
            avgTicket,
            grossProfit,
            margin,
            wasteCost,
            grossPayments,
            netPayments,
            cashNet,
            activityByHour,
            topSelling,
            topProfit,
            totalMovementsIn,
            totalMovementsOut,
            filteredMovements,
            availableUsers: Array.from(availableUsers.entries()).map(([id, name]) => ({ id, name })),
            refundCount: refundedSales.length,
            lowStockCount: products.filter(p => p.type !== 'combo' && p.stock <= (p.min_stock ?? 0)).length,
            lowStockItems: products.filter(p => p.type !== 'combo' && p.stock <= (p.min_stock ?? 0)).sort((a,b) => a.stock - b.stock),
            inventoryValue: products.reduce((sum, p) => sum + ((p.stock || 0) * (p.cost || 0)), 0)
        };
    }, [sales, products, movements, selectedUserId]);

    // --- COMPONENTES VISUALES ---

    const StatCard = ({ title, value, sub, icon: Icon, color, trend }: any) => (
        <div className="bg-white border border-slate-200 p-5 sm:p-7 rounded-2xl shadow-sm relative overflow-hidden group hover:border-pos-accent/30 transition-colors">
            <div className="relative z-10">
                <p className="text-slate-600 text-xs sm:text-base font-bold mb-1 sm:mb-2 uppercase tracking-widest">{title}</p>
                <h3 className="text-2xl sm:text-4xl font-black text-pos-text tracking-tight">{value}</h3>
                <div className={`flex items-center gap-1 sm:gap-2 text-[10px] sm:text-sm mt-2 sm:mt-3 font-black ${trend === 'down' ? 'text-red-500' : 'text-emerald-700'}`}>
                    {trend === 'up' ? <TrendingUp size={14} /> : (trend === 'down' ? <AlertTriangle size={14} /> : null)}
                    {sub}
                </div>
            </div>
            <div className={`p-2.5 sm:p-4 rounded-xl ${color} bg-opacity-10 absolute top-4 right-4`}>
                <Icon size={18} sm:size={24} className={color.replace('bg-', 'text-')} />
            </div>
            {/* Background Decoration */}
            <Icon size={60} sm:size={100} className="absolute -bottom-4 sm:-bottom-6 -right-4 sm:-right-6 opacity-5 text-slate-900 group-hover:scale-110 transition-transform duration-500" />
        </div>
    );

    // Gráfico de Barras SVG (Actividad por Hora)
    const HourlyChart = ({ data }: { data: number[] }) => {
        const maxVal = Math.max(...data, 1);
        return (
            <div className="flex items-end justify-between h-40 gap-0.5 sm:gap-1 mt-4 px-2 select-none">
                {data.map((val, h) => {
                    const height = (val / maxVal) * 100;
                    // Solo mostrar horas con actividad o horas clave (cada 3 horas en desktop, cada 6 en mobile)
                    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 640;
                    const hStep = isDesktop ? 3 : 6;
                    const showLabel = h % hStep === 0;
                    
                    return (
                        <div key={h} className="flex-1 flex flex-col items-center group relative h-full justify-end">
                            {/* Tooltip */}
                            <div className="absolute bottom-full mb-2 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-800 text-white text-[10px] sm:text-xs p-2 rounded border border-slate-600 z-10 whitespace-nowrap pointer-events-none shadow-xl font-bold">
                                {h}:00 - {formatCurrency(val)}
                            </div>
                            
                            <div 
                                className={`w-full min-w-[2px] sm:min-w-[4px] rounded-t-sm transition-all duration-500 relative ${val > 0 ? 'bg-pos-accent hover:bg-blue-400' : 'bg-slate-200'}`}
                                style={{ height: `${Math.max(height, 4)}%` }}
                            >
                            </div>
                            {showLabel && (
                                <span className={`text-[8px] sm:text-[10px] mt-1 ${val > 0 ? 'text-pos-text font-bold' : 'text-slate-400'}`}>{h}</span>
                            )}
                        </div>
                    );
                })}
            </div>
        );
    };

    // Gráfico Donut SVG (Métodos de Pago)
    const DonutChart = ({ data, total }: { data: Record<string, number>, total: number }) => {
        let accumulatedPercent = 0;
        const radius = 40;
        const circumference = 2 * Math.PI * radius; // ~251.32

        if (total === 0) return (
            <div className="h-48 flex items-center justify-center text-slate-400">
                <PieChart size={48} className="opacity-20"/>
            </div>
        );

        return (
            <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
                {/* SVG Chart */}
                <div className="relative w-40 h-40 sm:w-48 sm:h-48 shrink-0">
                    <svg viewBox="0 0 100 100" className="transform -rotate-90 w-full h-full">
                        {Object.entries(data).map(([method, amount], i) => {
                            const percent = amount / total;
                            const strokeDasharray = `${percent * circumference} ${circumference}`;
                            const strokeDashoffset = -accumulatedPercent * circumference;
                            accumulatedPercent += percent;
                            
                            return (
                                <circle
                                    key={method}
                                    cx="50"
                                    cy="50"
                                    r={radius}
                                    fill="transparent"
                                    stroke={COLORS[i % COLORS.length]}
                                    strokeWidth="12"
                                    strokeDasharray={strokeDasharray}
                                    strokeDashoffset={strokeDashoffset}
                                    className="transition-all duration-500 hover:opacity-80"
                                >
                                    <title>{method}: {formatCurrency(amount)}</title>
                                </circle>
                            );
                        })}
                    </svg>
                    {/* Center Text */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Total</span>
                        <span className="text-sm sm:text-base font-black text-pos-text">{formatCurrency(total)}</span>
                    </div>
                </div>

                {/* Legend */}
                <div className="flex-1 w-full space-y-3 sm:space-y-4">
                    {Object.entries(data).sort((a,b) => b[1] - a[1]).map(([method, amount], i) => (
                        <div key={method} className="flex justify-between items-center text-sm sm:text-base p-2.5 sm:p-0 bg-slate-50 sm:bg-transparent rounded-xl">
                            <div className="flex items-center gap-2 sm:gap-3">
                                <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }}></div>
                                <span className="text-slate-600 font-bold uppercase tracking-widest text-[10px] sm:text-xs">{method}</span>
                            </div>
                            <span className="font-black text-pos-text text-lg sm:text-xl">{formatCurrency(amount)}</span>
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    return (
        <div className="p-8 h-full flex flex-col overflow-y-auto overflow-x-hidden relative bg-transparent">
            
            {/* Header y Filtros */}
            <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-10 gap-6">
                <div className="flex-1">
                    <h1 className="text-4xl font-black text-pos-text tracking-tight flex items-center gap-4">
                        Reportes de Gestión
                        <button 
                            onClick={() => loadData()}
                            className="p-2.5 bg-white text-slate-400 hover:text-pos-accent rounded-xl transition-all hover:rotate-180 border border-slate-200 shadow-sm"
                            title="Recargar Datos"
                        >
                            <RefreshCw size={24} className={isLoading ? "animate-spin" : ""} />
                        </button>
                    </h1>
                    <p className="text-slate-500 text-lg mt-2 font-medium">
                        {rangeType === 'day' ? `Balance detallado: ${selectedDate}` : 
                         rangeType === 'month' ? `Analítica mensual: ${selectedDate}` : 
                         `Periodo semanal: ${selectedDate}`}
                    </p>
                </div>
                
                <div className="flex flex-col lg:flex-row gap-4 w-full xl:w-auto items-stretch lg:items-center">
                    {/* Filtro por Usuario */}
                    <div className="min-w-[240px]">
                        <SearchableSelect 
                            options={[
                                { label: 'TODOS LOS VENDEDORES', value: 'all' },
                                ...metrics.availableUsers.map(u => ({ label: u.name.toUpperCase(), value: u.id }))
                            ]}
                            value={selectedUserId}
                            onChange={(val) => setSelectedUserId(val)}
                            icon={<User size={20} className="text-indigo-500" />}
                            className="h-[58px] !rounded-2xl shadow-sm font-black text-sm uppercase tracking-widest"
                            containerClassName="w-full"
                        />
                    </div>

                    {/* Selector de Rango */}
                    <div className="bg-slate-200/50 p-1.5 rounded-2xl flex border border-slate-200">
                        {(['day', 'week', 'month'] as const).map((r) => (
                            <button
                                key={r}
                                onClick={() => {
                                    setRangeType(r);
                                    if (r === 'month' && selectedDate.split('-').length > 2) {
                                        setSelectedDate(selectedDate.substring(0, 7));
                                    } else if (r !== 'month' && selectedDate.split('-').length === 2) {
                                        setSelectedDate(selectedDate + "-01");
                                    }
                                }}
                                className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
                                    rangeType === r 
                                    ? 'bg-white text-pos-accent shadow-md' 
                                    : 'text-slate-500 hover:text-pos-text'
                                }`}
                            >
                                {r === 'day' ? 'Hoy' : r === 'week' ? 'Semana' : 'Mes'}
                            </button>
                        ))}
                    </div>

                    <div className="relative w-full lg:w-auto">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                            <Calendar size={22} />
                        </div>
                        <input 
                            type={rangeType === 'month' ? 'month' : 'date'}
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="w-full bg-white border border-slate-200 rounded-2xl py-3.5 pl-12 pr-6 text-pos-text focus:border-pos-accent focus:ring-2 focus:ring-pos-accent/10 focus:outline-none transition-all cursor-pointer shadow-sm font-black text-sm"
                        />
                    </div>
                </div>
            </div>

            {/* Tarjetas de Resumen (KPIs) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <StatCard 
                    title="Ingresos Totales" 
                    value={formatCurrency(metrics.totalRevenue)} 
                    sub={`${metrics.totalTx} ventas cerradas`}
                    icon={DollarSign}
                    color="text-emerald-400 bg-emerald-500"
                    trend="up"
                />
                <StatCard 
                    title="Saldo en Caja (Efectivo)" 
                    value={formatCurrency(metrics.cashNet)} 
                    sub="Dinero físico disponible"
                    icon={Wallet}
                    color="text-indigo-400 bg-indigo-500"
                    trend={metrics.cashNet >= 0 ? 'up' : 'down'}
                />
                 <StatCard 
                    title="Ganancia Neta" 
                    value={formatCurrency(metrics.grossProfit)} 
                    sub={`Margen: ${metrics.margin.toFixed(1)}%`}
                    icon={TrendingUp}
                    color="text-amber-400 bg-amber-500"
                    trend={metrics.margin > 30 ? 'up' : 'normal'}
                />
                <StatCard 
                    title="Valor de Inventario" 
                    value={formatCurrency(metrics.inventoryValue)} 
                    sub="Costo total de mercancía"
                    icon={ShoppingBag}
                    color="text-indigo-400 bg-indigo-500"
                />
                <StatCard 
                    title="Pérdidas (Merma)" 
                    value={formatCurrency(metrics.wasteCost)} 
                    sub={`${metrics.refundCount} devoluciones`}
                    icon={AlertTriangle}
                    color="text-red-400 bg-red-500"
                    trend={metrics.wasteCost > 0 ? 'down' : 'normal'}
                />
                <StatCard 
                    title="Ticket Promedio" 
                    value={formatCurrency(metrics.avgTicket)} 
                    sub="Promedio por cliente"
                    icon={ShoppingBag}
                    color="text-blue-400 bg-blue-500"
                />
                <StatCard 
                    title="Stock Bajo" 
                    value={metrics.lowStockCount} 
                    sub="Productos por reponer"
                    icon={AlertTriangle}
                    color="text-orange-400 bg-orange-500"
                    trend={metrics.lowStockCount > 0 ? 'down' : 'normal'}
                />
            </div>

            {/* 6. Movimientos de Efectivo (Movido arriba para mayor visibilidad) */}
            <div className="w-full mb-8">
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                        <h2 className="text-lg font-bold text-pos-text flex items-center gap-2">
                            <History size={20} className="text-pos-accent" />
                            Movimientos de Efectivo (Entradas y Salidas)
                        </h2>
                        <div className="flex items-center gap-4">
                             <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest hidden sm:block">
                                Periodo: {selectedDate}
                            </div>
                            <div className="bg-slate-100 px-3 py-1 rounded-lg text-xs font-bold text-slate-600">
                                {metrics.filteredMovements.length} movimientos
                            </div>
                        </div>
                    </div>
                    <div className="hidden sm:block overflow-x-auto">
                        <table className="w-full text-left min-w-[600px]">
                            <thead className="bg-slate-50 text-[10px] uppercase font-bold tracking-widest text-slate-500 border-b border-slate-200">
                                <tr>
                                    <th className="px-6 py-4">Tipo</th>
                                    <th className="px-6 py-4">Motivo / Descripción</th>
                                    <th className="px-6 py-4 text-right">Monto</th>
                                    <th className="px-6 py-4">Hora</th>
                                    <th className="px-6 py-4">Usuario</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {metrics.filteredMovements.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-16 text-center text-slate-400">
                                            <div className="flex flex-col items-center gap-3">
                                                <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center text-slate-200 mb-2">
                                                    <History size={40} />
                                                </div>
                                                <p className="font-bold text-slate-500">No se encontraron movimientos registrados</p>
                                                <p className="text-xs">Usa este filtro para ver entradas y salidas de efectivo</p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    metrics.filteredMovements.map((m) => {
                                        const isOut = m.type === 'out';
                                        const date = new Date(m.timestamp);
                                        const timeStr = date.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true });
                                        
                                        return (
                                            <tr key={m.id} className="hover:bg-slate-50/50 transition-colors">
                                                <td className="px-6 py-4">
                                                    <div className={`flex items-center gap-2 w-fit px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-tight ${
                                                        isOut ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                                    }`}>
                                                        {isOut ? <ArrowUpRight size={12} /> : <ArrowDownLeft size={12} />}
                                                        {isOut ? 'Salida' : 'Entrada'}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="text-sm font-semibold text-slate-700" title={m.reason}>
                                                        {m.reason}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <span className={`text-sm font-black ${isOut ? 'text-red-500' : 'text-emerald-600'}`}>
                                                        {isOut ? '-' : '+'}{formatCurrency(m.amount)}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-slate-500">
                                                    <div className="flex items-center gap-2">
                                                        <Clock size={14} className="opacity-40" />
                                                        <span className="text-xs font-bold font-mono">{timeStr}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-6 h-6 rounded-full bg-indigo-50 text-indigo-500 flex items-center justify-center text-[10px] font-bold border border-indigo-100">
                                                            {m.userName ? m.userName.charAt(0).toUpperCase() : 'S'}
                                                        </div>
                                                        <span className="text-xs font-medium text-slate-600">{m.userName || 'Sistema'}</span>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                            {metrics.filteredMovements.length > 0 && (
                                <tfoot className="bg-slate-50/50 border-t-2 border-slate-200">
                                    <tr className="font-black text-sm">
                                        <td colSpan={2} className="px-6 py-4 text-right text-slate-500 uppercase tracking-widest text-[10px]">Totales del Periodo</td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex flex-col items-end gap-1">
                                                <div className="flex items-center gap-2 text-emerald-600">
                                                    <span className="text-[10px] opacity-60">∑ ENTRADAS:</span>
                                                    <span>+{formatCurrency(metrics.totalMovementsIn)}</span>
                                                </div>
                                                <div className="flex items-center gap-2 text-red-500">
                                                    <span className="text-[10px] opacity-60">∑ SALIDAS:</span>
                                                    <span>-{formatCurrency(metrics.totalMovementsOut)}</span>
                                                </div>
                                                <div className="h-px w-24 bg-slate-200 my-1"></div>
                                                <div className={`flex items-center gap-2 ${metrics.totalMovementsIn - metrics.totalMovementsOut >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                                                    <span className="text-[10px] opacity-60">NETO:</span>
                                                    <span>{formatCurrency(metrics.totalMovementsIn - metrics.totalMovementsOut)}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td colSpan={2}></td>
                                    </tr>
                                </tfoot>
                            )}
                        </table>
                    </div>

                    {/* MOBILE CARD VIEW FOR MOVEMENTS */}
                    <div className="sm:hidden flex flex-col gap-4 bg-slate-50/50 p-4">
                        {metrics.filteredMovements.length === 0 ? (
                            <div className="bg-white rounded-2xl px-6 py-12 text-center text-slate-400 border border-slate-100">
                                <History size={40} className="mx-auto mb-2 opacity-20" />
                                <p className="text-sm font-bold">Sin movimientos registrados</p>
                            </div>
                        ) : (
                            <>
                                {metrics.filteredMovements.map((m) => {
                                    const isOut = m.type === 'out';
                                    const date = new Date(m.timestamp);
                                    const timeStr = date.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true });
 
                                    return (
                                        <div key={m.id} className="bg-white rounded-2xl p-4 flex flex-col gap-3 shadow-sm border border-slate-100 active:scale-[0.98] transition-all">
                                            <div className="flex justify-between items-start">
                                                <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider ${
                                                    isOut ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                                }`}>
                                                    {isOut ? <ArrowUpRight size={10} /> : <ArrowDownLeft size={10} />}
                                                    {isOut ? 'Salida de Efectivo' : 'Entrada de Efectivo'}
                                                </div>
                                                <span className="bg-slate-50 px-2 py-1 rounded-md text-[10px] font-mono font-bold text-slate-400 flex items-center gap-1 border border-slate-100">
                                                    <Clock size={10} /> {timeStr}
                                                </span>
                                            </div>
                                            <div className="py-1">
                                                <p className="text-sm font-bold text-slate-800 leading-tight">{m.reason}</p>
                                            </div>
                                            <div className="flex justify-between items-center mt-1 pt-3 border-t border-slate-50">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-6 h-6 rounded-full bg-indigo-50 text-indigo-500 flex items-center justify-center text-[10px] font-black border border-indigo-100">
                                                        {m.userName ? m.userName.charAt(0).toUpperCase() : 'S'}
                                                    </div>
                                                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{m.userName?.split(' ')[0] || 'Sistema'}</span>
                                                </div>
                                                <span className={`text-lg font-black tracking-tight ${isOut ? 'text-red-500' : 'text-emerald-600'}`}>
                                                    {isOut ? '-' : '+'}{formatCurrency(m.amount)}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                                {/* Mobile Summary Card */}
                                <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl flex flex-col gap-4">
                                    <div className="flex flex-col">
                                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-1">Resumen de Movimientos</span>
                                        <div className="h-1 w-12 bg-pos-accent rounded-full mb-4"></div>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs font-bold text-slate-400">Total Entradas:</span>
                                        <span className="text-emerald-400 font-black">+{formatCurrency(metrics.totalMovementsIn)}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs font-bold text-slate-400">Total Salidas:</span>
                                        <span className="text-red-400 font-black">-{formatCurrency(metrics.totalMovementsOut)}</span>
                                    </div>
                                    <div className="h-px bg-slate-800 my-1"></div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-sm font-black text-white">Balance Neto:</span>
                                        <span className={`text-lg font-black ${metrics.totalMovementsIn - metrics.totalMovementsOut >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                                            {formatCurrency(metrics.totalMovementsIn - metrics.totalMovementsOut)}
                                        </span>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {/* Fila de Gráficos Principales */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                
                {/* 1. Ingresos por Método de Pago (Donut) */}
                <div className="bg-white border border-slate-200 p-8 rounded-2xl shadow-sm flex flex-col">
                    <h3 className="text-xl font-bold text-pos-text mb-8 flex items-center gap-3">
                        <CreditCard size={24} className="text-purple-500" />
                        Ingresos por Método de Pago (Bruto)
                    </h3>
                    <div className="flex-1">
                        <DonutChart 
                            data={metrics.grossPayments} 
                            total={Object.values(metrics.grossPayments).reduce((a, b) => a + b, 0)} 
                        />
                    </div>

                    {/* Mini Arqueo / Conciliación */}
                    <div className="mt-12 pt-10 border-t-2 border-dashed border-slate-200">
                        <div className="flex items-center gap-4 mb-8">
                            <History size={24} className="text-slate-400" />
                            <h4 className="text-sm font-black text-slate-500 uppercase tracking-[0.25em]">Resumen de Ventas Netas</h4>
                        </div>
                        
                        <div className="space-y-5">
                            {(Object.entries(metrics.netPayments) as [string, number][]).sort((a,b) => b[1] - a[1]).map(([method, netAmount]) => {
                                const gross = metrics.grossPayments[method] || 0;
                                const difference = netAmount - gross;
                                
                                return (
                                    <div key={method} className="flex flex-col gap-2.5 sm:gap-3 p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-slate-300 transition-all shadow-sm">
                                        <div className="flex justify-between items-center capitalize">
                                            <span className="text-sm sm:text-base font-black text-slate-800">{method}</span>
                                            <span className="text-xl sm:text-2xl font-black text-pos-text tracking-tight">{formatCurrency(netAmount)}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-[10px] sm:text-xs font-bold font-mono">
                                            <div className="flex items-center gap-3 sm:gap-4 text-slate-500">
                                                <span>Entró por Ventas: {formatCurrency(gross)}</span>
                                                {difference !== 0 && (
                                                    <div className={`flex items-center gap-1 sm:gap-1.5 font-black uppercase text-[8px] sm:text-[10px] ${difference > 0 ? 'text-emerald-600 bg-emerald-50 px-1.5 sm:px-2 py-0.5 rounded' : 'text-red-500 bg-red-50 px-1.5 sm:px-2 py-0.5 rounded'}`}>
                                                        {difference > 0 ? 'Extra' : 'Salida'}: {formatCurrency(Math.abs(difference))}
                                                    </div>
                                                )}
                                            </div>
                                            <span className="text-slate-400 font-black uppercase tracking-widest text-[9px] sm:text-[10px]">Saldo Disponible</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        
                        <div className="mt-8 p-8 bg-slate-900 rounded-[2rem] shadow-2xl border border-slate-800 relative overflow-hidden">
                             <div className="absolute top-0 right-0 p-4 opacity-10">
                                <Wallet size={80} className="text-white" />
                             </div>
                             <div className="flex flex-col gap-1 relative z-10">
                                <span className="text-[10px] sm:text-xs font-black text-slate-400 uppercase tracking-[0.3em] mb-1 sm:mb-2">TOTAL NETO DE VENTAS</span>
                                <span className={`text-2xl sm:text-4xl font-black tracking-tighter ${Object.values(metrics.netPayments).reduce((a, b) => a + b, 0) >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                                    {formatCurrency(Object.values(metrics.netPayments).reduce((a, b) => a + b, 0))}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 2. Actividad por Hora (Barras) */}
                <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm flex flex-col">
                    <h3 className="text-lg font-bold text-pos-text mb-2 flex items-center gap-2">
                        <BarChart3 size={20} className="text-blue-500" />
                        Actividad por Hora
                    </h3>
                    <p className="text-xs text-slate-500 mb-4">Volumen de ventas según la hora del día (Zona Horaria Colombia)</p>
                    <div className="flex-1 flex flex-col justify-end">
                        <HourlyChart data={metrics.activityByHour} />
                    </div>
                </div>
            </div>

            {/* 4. Top Productos por Ganancia */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                
                {/* 3. Top Productos Más Vendidos */}
                <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm">
                    <h3 className="text-lg font-bold text-pos-text mb-6 flex items-center gap-2">
                        <ShoppingBag size={20} className="text-emerald-500" />
                        Productos Más Vendidos (Cantidad)
                    </h3>
                    <div className="space-y-4">
                        {metrics.topSelling.map((p, index) => (
                            <div key={index} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100 hover:border-slate-200 transition-colors">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center font-bold text-slate-500 text-sm">
                                        #{index + 1}
                                    </div>
                                    <div>
                                        <div className="text-pos-text font-medium text-sm line-clamp-1">{p.name}</div>
                                        <div className="text-slate-500 text-xs">Gen: {formatCurrency(p.revenue)}</div>
                                    </div>
                                </div>
                                <div className="text-right">
                                     <div className="text-pos-text font-bold">{p.qty % 1 !== 0 ? p.qty.toFixed(2) : p.qty}</div>
                                     <div className="text-[10px] text-slate-500">Unidades</div>
                                </div>
                            </div>
                        ))}
                        {metrics.topSelling.length === 0 && (
                            <div className="text-center text-slate-500 py-6">Sin datos aún</div>
                        )}
                    </div>
                </div>

                {/* 4. Top Productos por Ganancia */}
                <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm">
                    <h3 className="text-lg font-bold text-pos-text mb-6 flex items-center gap-2">
                        <Award size={20} className="text-amber-500" />
                        Top Productos por Ganancia Real
                    </h3>
                    <div className="space-y-4">
                        {metrics.topProfit.map((p, index) => (
                            <div key={index} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100 hover:border-amber-500/30 transition-colors relative overflow-hidden">
                                {/* Barra de progreso de fondo sutil */}
                                <div className="absolute left-0 top-0 bottom-0 bg-amber-500/5 z-0" style={{ width: `${(p.profit / (metrics.grossProfit || 1)) * 100}%` }}></div>
                                
                                <div className="flex items-center gap-3 z-10">
                                    <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-sm border border-amber-100">
                                        #{index + 1}
                                    </div>
                                    <div>
                                        <div className="text-pos-text font-medium text-sm line-clamp-1">{p.name}</div>
                                        <div className="text-slate-500 text-xs">{p.qty} vendidos</div>
                                    </div>
                                </div>
                                <div className="text-right z-10">
                                     <div className="text-amber-600 font-bold">{formatCurrency(p.profit)}</div>
                                     <div className="text-[10px] text-slate-500">Ganancia Neta</div>
                                </div>
                            </div>
                        ))}
                         {metrics.topProfit.length === 0 && (
                            <div className="text-center text-slate-500 py-6">Sin datos aún</div>
                        )}
                    </div>
                </div>
            </div>

            {/* 5. Alertas de Stock Bajo */}
            {metrics.lowStockCount > 0 && (
                <div className="bg-white border border-red-200 p-6 rounded-2xl shadow-sm mb-8">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-lg font-bold text-red-600 flex items-center gap-2">
                            <AlertTriangle size={20} />
                            Alertas de Stock Bajo (Reposición Urgente)
                        </h3>
                        {metrics.lowStockItems.length > 6 && (
                            <button 
                                onClick={() => setShowAllLowStock(!showAllLowStock)}
                                className="text-sm font-bold text-red-600 hover:text-red-700 flex items-center gap-1 bg-red-50 px-3 py-1.5 rounded-lg transition-colors"
                            >
                                {showAllLowStock ? (
                                    <>Ver Menos <ChevronUp size={16} /></>
                                ) : (
                                    <>Ver Todos ({metrics.lowStockCount}) <ChevronDown size={16} /></>
                                )}
                            </button>
                        )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {(showAllLowStock ? metrics.lowStockItems : metrics.lowStockItems.slice(0, 6)).map((p, index) => (
                            <div key={index} className="flex items-center justify-between p-4 bg-red-50/30 rounded-xl border border-red-100">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center text-red-600">
                                        <ShoppingBag size={20} />
                                    </div>
                                    <div>
                                        <div className="text-slate-900 font-bold text-sm line-clamp-1">{p.name}</div>
                                        <div className="text-red-500 text-xs font-black uppercase tracking-widest">
                                            Mínimo: {p.min_stock ?? 0} {p.unit}
                                        </div>
                                    </div>
                                </div>
                                <div className="text-right">
                                     <div className="text-red-600 font-black text-lg">{p.stock}</div>
                                     <div className="text-[10px] text-slate-400 font-bold uppercase">{p.unit}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default Reports;
