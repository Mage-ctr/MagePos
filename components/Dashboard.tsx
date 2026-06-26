
import React from 'react';
import { ShoppingCart, Package, BarChart3, Settings, Users, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { APP_CONFIG } from '../constants';

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const menuItems = [
    { label: 'Ir al POS', icon: ShoppingCart, path: '/pos', color: 'bg-emerald-500', role: ['admin', 'cashier'] },
    { label: 'Productos', icon: Package, path: '/products', color: 'bg-blue-500', role: ['admin', ...(APP_CONFIG.allowCashierInventory ? ['cashier'] : [])] },
    { label: 'Ventas', icon: BarChart3, path: '/sales', color: 'bg-purple-500', role: ['admin'] },
    { label: 'Configuración', icon: Settings, path: '/settings', color: 'bg-slate-500', role: ['admin'] },
  ];

  return (
    <div className="p-4 md:p-8 h-full flex flex-col items-center justify-center relative overflow-y-auto md:overflow-hidden bg-transparent">
        {/* Background Decoration */}
        <div className="absolute inset-0 z-0 opacity-5 pointer-events-none">
            <div className="absolute top-10 left-10 w-40 md:w-64 h-40 md:h-64 bg-pos-accent rounded-full blur-3xl"></div>
            <div className="absolute bottom-10 right-10 w-60 md:w-96 h-60 md:h-96 bg-teal-600 rounded-full blur-3xl"></div>
        </div>

        <div className="relative z-10 w-full max-w-5xl text-center flex flex-col justify-center min-h-[85vh] md:min-h-0 py-8 md:py-0">
            <div className="mb-6 md:mb-12 animate-in slide-in-from-top-4 fade-in duration-500">
                <h1 className="text-2xl md:text-5xl font-bold text-pos-text mb-2 tracking-tight px-4">
                    Bienvenido, {user?.name?.split(' ')[0]}
                </h1>
                <p className="text-slate-500 text-xs md:text-lg font-medium">
                    Sistema de Gestión - {APP_CONFIG.storeName}
                </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6 px-4 md:px-0 max-w-4xl mx-auto w-full">
                {menuItems.filter(item => item.role.includes(user?.role || '')).map((item, idx) => (
                    <button
                        key={item.path}
                        onClick={() => navigate(item.path)}
                        className="group bg-white/80 backdrop-blur-sm border border-slate-200 hover:border-pos-accent p-3 md:p-6 rounded-2xl flex flex-col items-center justify-center gap-2 md:gap-4 transition-all hover:-translate-y-1 hover:shadow-xl active:scale-95 animate-in zoom-in-50 duration-300"
                        style={{ animationDelay: `${idx * 100}ms` }}
                    >
                        <div className={`p-2 md:p-4 rounded-full ${item.color} text-white shadow-lg group-hover:scale-110 transition-transform`}>
                            <item.icon className="w-5 h-5 md:w-8 md:h-8" />
                        </div>
                        <span className="font-bold text-xs md:text-lg text-pos-text">{item.label}</span>
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 text-[10px] md:text-sm flex items-center gap-1 hidden md:flex">
                            Acceder <ArrowRight size={14} />
                        </div>
                    </button>
                ))}
            </div>

            <div className="mt-8 md:mt-16 text-slate-400 text-[10px] md:text-sm animate-in fade-in duration-700 delay-300">
                 <p>Seleccione una opción para comenzar.</p>
            </div>
        </div>
    </div>
  );
};

export default Dashboard;
