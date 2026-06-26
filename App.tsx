
// Emerson Es El Mejor
import React, { useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Layout from './components/Layout';
import POS from './components/POS';
import Dashboard from './components/Dashboard'; 
import ProductList from './components/ProductList';
import SalesHistory from './components/SalesHistory';
import { Settings } from './components/Settings';
import Reports from './components/Reports';
import Login from './components/Login';
import ShiftHistory from './components/ShiftHistory';
import { AuthProvider, useAuth } from './context/AuthContext';
import { POSProvider } from './context/POSContext';
import { NotificationProvider } from './context/NotificationContext';
import { Loader2 } from 'lucide-react';
import { StorageService } from './services/storage';
import { APP_CONFIG } from './constants';

// Protected Route Component with Loading State
const ProtectedRoute: React.FC<{ children: React.ReactNode; roles?: string[] }> = ({ children, roles }) => {
    const { isAuthenticated, user, isLoading } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return (
            <div className="min-h-screen bg-pos-bg flex flex-col items-center justify-center text-pos-text">
                <Loader2 size={64} className="animate-spin mb-6 text-pos-accent" />
                <h2 className="text-xl font-bold mb-2">Iniciando Sistema</h2>
                <p className="text-pos-muted text-sm">Verificando credenciales...</p>
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (roles && user && !roles.includes(user.role)) {
        return <Navigate to="/" replace />;
    }

    return <>{children}</>;
};

// Inner App to use Hooks
const InnerApp = () => {
    const { isAuthenticated } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const [configVersion, setConfigVersion] = useState(0);
    
    // Load cloud settings on app mount AND whenever auth state changes (login)
    // This ensures that if public access was restricted, we fetch settings again after auth.
    useEffect(() => {
        const syncSettings = async () => {
            const remoteConfig = await StorageService.getSettings();
            if (remoteConfig) {
                Object.assign(APP_CONFIG, remoteConfig);
                window.dispatchEvent(new Event('settings-updated'));
            }
            // Ejecutar corrección de movimientos de devolución pasados
            StorageService.fixPastRefundMovements();
        };
        syncSettings();

        // Subscribe to settings changes for real-time synchronization
        const configSub = StorageService.subscribe('app_settings', () => {
            syncSettings();
        });

        const handleUpdate = () => setConfigVersion(v => (v as number) + 1);
        window.addEventListener('settings-updated', handleUpdate);

        return () => {
            StorageService.unsubscribe(configSub);
            window.removeEventListener('settings-updated', handleUpdate);
        };
    }, [isAuthenticated]);

    // Persist current route to localStorage (except login)
    useEffect(() => {
        if (isAuthenticated && location.pathname !== '/login' && location.pathname !== '/') {
            localStorage.setItem('nexus_last_path', location.pathname);
        }
    }, [location, isAuthenticated]);

    // Restore last path on mount if at root
    useEffect(() => {
        if (isAuthenticated && location.pathname === '/') {
            const lastPath = localStorage.getItem('nexus_last_path');
            if (lastPath && lastPath !== '/') {
                navigate(lastPath, { replace: true });
            }
        }
    }, [isAuthenticated]);

    return (
        <Routes>
          <Route path="/login" element={<Login />} />
          
          <Route path="/" element={
              <ProtectedRoute>
                  <Layout>
                      <Dashboard />
                  </Layout>
              </ProtectedRoute>
          } />

          <Route path="/pos" element={
              <ProtectedRoute>
                  <Layout>
                      <POS />
                  </Layout>
              </ProtectedRoute>
          } />
          
          <Route path="/products" element={
              <ProtectedRoute roles={['admin', ...(APP_CONFIG.allowCashierInventory ? ['cashier' as string] : [])]}>
                  <Layout>
                      <ProductList />
                  </Layout>
              </ProtectedRoute>
          } />
          
          <Route path="/sales" element={
              <ProtectedRoute roles={['admin']}>
                  <Layout>
                      <SalesHistory />
                  </Layout>
              </ProtectedRoute>
          } />

           <Route path="/shifts" element={
              <ProtectedRoute roles={['admin']}>
                  <Layout>
                      <ShiftHistory />
                  </Layout>
              </ProtectedRoute>
          } />
          
          <Route path="/reports" element={
              <ProtectedRoute roles={['admin']}>
                  <Layout>
                      <Reports />
                  </Layout>
              </ProtectedRoute>
          } />


          <Route path="/settings" element={
              <ProtectedRoute roles={['admin']}>
                  <Layout>
                      <Settings />
                  </Layout>
              </ProtectedRoute>
          } />
          
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}

function App() {
  return (
    <HashRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
      <NotificationProvider>
        <AuthProvider>
          <POSProvider>
            <InnerApp />
          </POSProvider>
        </AuthProvider>
      </NotificationProvider>
    </HashRouter>
  );
}

export default App;
