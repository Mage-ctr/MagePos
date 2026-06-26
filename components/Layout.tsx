
import React, { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LayoutGrid, ShoppingCart, BarChart3, Settings, MonitorCheck, PieChart, LogOut, History, Home, Menu, X } from 'lucide-react';
import { APP_CONFIG } from '../constants';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const notification = useNotification();
  // State to force re-render when configuration updates
  const [configVersion, setConfigVersion] = useState(0);
  const [logo, setLogo] = useState(APP_CONFIG.logo);

  useEffect(() => {
      const handleSettingsUpdate = () => {
          setLogo(APP_CONFIG.logo);
          setConfigVersion(v => v + 1);
      };
      // Listen for custom event from App.tsx or Settings.tsx
      window.addEventListener('settings-updated', handleSettingsUpdate);
      return () => window.removeEventListener('settings-updated', handleSettingsUpdate);
  }, []);

  const navItems = [
    { path: '/', icon: <Home size={24} />, label: 'Inicio', roles: ['admin', 'cashier'] },
    { path: '/pos', icon: <ShoppingCart size={24} />, label: 'POS', roles: ['admin', 'cashier'] },
    { path: '/products', icon: <LayoutGrid size={24} />, label: 'Items', roles: ['admin', ...(APP_CONFIG.allowCashierInventory ? ['cashier'] : [])] },
    { path: '/sales', icon: <BarChart3 size={24} />, label: 'Ventas', roles: ['admin'] },
    { path: '/shifts', icon: <History size={24} />, label: 'Cierres', roles: ['admin'] }, 
    { path: '/reports', icon: <PieChart size={24} />, label: 'Informes', roles: ['admin'] },
    { path: '/settings', icon: <Settings size={24} />, label: 'Config', roles: ['admin'] },
  ];

  // Filter items based on user role
  const visibleItems = navItems.filter(item => user && item.roles.includes(user.role));

  const handleLogout = async () => {
      const confirmed = await notification.confirm({
          title: '¿Cerrar Sesión?',
          message: 'Confirma que deseas salir del sistema.',
          type: 'warning'
      });
      if (confirmed) {
          logout();
      }
  };

  const bgStyle = APP_CONFIG.bgType === 'image' && APP_CONFIG.bgImage
    ? { backgroundImage: `url(${APP_CONFIG.bgImage})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' }
    : { backgroundColor: APP_CONFIG.bgColor || '#f1f5f9' };

  return (
    <div className="flex h-screen w-full text-pos-text overflow-hidden" style={bgStyle}>
      
      {/* Mobile Header with Hamburger */}
      <div className={`md:hidden fixed top-0 left-0 right-0 h-16 ${APP_CONFIG.bgType === 'image' ? 'bg-white/80 backdrop-blur-md' : 'bg-white'} border-b border-slate-200/50 z-40 flex items-center px-4 justify-between shadow-sm`}>
          <div className="flex items-center gap-3">
              <button 
                onClick={() => setSidebarOpen(true)} 
                className="p-2 text-slate-600 hover:bg-slate-100 rounded-xl active:scale-95 transition-all"
              >
                  <Menu size={24} />
              </button>
              <div className="flex flex-col">
                  <span className="font-black text-slate-900 leading-none truncate max-w-[150px]">{APP_CONFIG.storeName}</span>
                  <span className="text-[10px] text-pos-accent font-bold uppercase tracking-widest mt-0.5">{user?.role === 'admin' ? 'Administrador' : 'Cajero'}</span>
              </div>
          </div>
          {logo && (
              <img src={logo} alt="Logo" className="h-9 w-auto max-w-[100px] object-contain rounded-lg shadow-sm" />
          )}
      </div>

      {/* Mobile Backdrop */}
      {isSidebarOpen && (
          <div 
            className="fixed inset-0 bg-slate-900/60 z-40 md:hidden backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setSidebarOpen(false)}
          />
      )}

      {/* Sidebar Navigation */}
      <aside 
        className={`
            fixed md:static inset-y-0 left-0 z-50 
            w-[280px] md:w-20 lg:w-72 
            ${APP_CONFIG.bgType === 'image' ? 'bg-white/80 backdrop-blur-md' : 'bg-white'} border-r border-slate-200/50 
            flex flex-col justify-between 
            transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]
            ${isSidebarOpen ? 'translate-x-0 overflow-y-auto' : '-translate-x-full md:translate-x-0'}
            shadow-2xl md:shadow-none
        `}
      >
        <div className="flex flex-col h-full min-h-0">
          {/* Header del Sidebar */}
          <div className="flex flex-col items-center justify-center py-6 border-b border-slate-50 gap-4 relative shrink-0 bg-slate-50/30">
            {/* Mobile Close Button */}
            <button 
                onClick={() => setSidebarOpen(false)} 
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 md:hidden transition-colors"
            >
                <X size={24} />
            </button>

            {logo ? (
                <div className="relative group px-4">
                    <div className="absolute inset-0 bg-pos-accent/10 rounded-2xl blur-xl group-hover:bg-pos-accent/20 transition-all"></div>
                    <img 
                        src={logo} 
                        alt="Logo" 
                        className="relative h-auto w-auto max-h-24 max-w-[140px] md:max-w-[40px] lg:max-w-[180px] object-contain rounded-xl drop-shadow-sm hover:scale-105 transition-transform duration-300" 
                    />
                </div>
            ) : (
                <div className="p-3 bg-white rounded-2xl border border-slate-100 shadow-xl shadow-pos-accent/10">
                    <MonitorCheck className="text-pos-accent" size={32} />
                </div>
            )}
            
            <div className="text-center px-6">
                <span className="block md:hidden lg:block font-black text-lg tracking-tight leading-tight text-slate-900 line-clamp-2" title={APP_CONFIG.storeName}>
                    {APP_CONFIG.storeName}
                </span>
                {user && (
                    <div className="block md:hidden lg:flex items-center justify-center gap-1.5 mt-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                        <span className="text-[10px] text-slate-500 uppercase font-bold tracking-widest truncate max-w-[150px]">
                            {user.name}
                        </span>
                    </div>
                )}
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1 custom-scrollbar min-h-0">
            {visibleItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center p-3 rounded-2xl transition-all duration-300 group relative ${
                    isActive
                      ? 'bg-pos-accent text-white shadow-xl shadow-pos-accent/30 scale-[1.02]'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <div className="flex-shrink-0 relative z-10 transition-transform group-hover:scale-110 duration-300">{item.icon}</div>
                <div className="hidden md:hidden lg:block ml-4 font-bold whitespace-nowrap relative z-10 tracking-tight">{item.label}</div>
                <div className="block md:block lg:hidden ml-4 font-bold md:hidden">{item.label}</div>
                
                {/* Tooltip for Tablet Mode (collapsed) */}
                <div className="hidden md:block lg:hidden absolute left-full top-1/2 -translate-y-1/2 ml-4 px-3 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-all translate-x-[-10px] group-hover:translate-x-0 whitespace-nowrap z-50 shadow-2xl">
                    {item.label}
                    <div className="absolute right-full top-1/2 -translate-y-1/2 border-8 border-transparent border-r-slate-900"></div>
                </div>
              </NavLink>
            ))}
          </nav>

          <div className={`p-3 pb-2 border-t border-slate-100 ${APP_CONFIG.bgType === 'image' ? 'bg-transparent' : 'bg-white'} shrink-0`}>
             <button 
                  onClick={handleLogout}
                  className="flex items-center p-3 rounded-2xl text-red-500 hover:bg-red-50 hover:text-red-600 w-full transition-all duration-300 group font-bold"
             >
                 <LogOut size={20} className="group-hover:scale-110 group-hover:-translate-x-1 transition-all" />
                 <span className="block md:hidden lg:block ml-4 text-sm">Salir</span>
             </button>
             
             <div className="hidden md:hidden lg:flex items-center gap-2 text-[9px] text-slate-300 justify-center py-2 uppercase font-black tracking-[0.2em] opacity-40">
                MISTER SOLUTIONS v1.0
             </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-transparent pt-16 md:pt-0 h-full relative overflow-hidden">
        <div className="flex-1 w-full h-full relative overflow-hidden">
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
