
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Lock, Mail, ArrowRight, Store, AlertCircle, Loader2 } from 'lucide-react';
import { APP_CONFIG } from '../constants';

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [logoError, setLogoError] = useState(false);
  
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef<HTMLInputElement>(null);

  // Get the redirect path from state, or default to home
  const from = (location.state as any)?.from?.pathname || "/";

  useEffect(() => {
    if (isAuthenticated) {
      // If we have a saved last path in localStorage, prioritize it over home
      const lastPath = localStorage.getItem('nexus_last_path');
      const targetPath = from !== "/" ? from : (lastPath || "/");
      
      navigate(targetPath, { replace: true });
    }
    inputRef.current?.focus();
  }, [isAuthenticated, navigate, from]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(false);
    
    const success = await login(email, password);
    
    if (success) {
       // Navigation happens in useEffect due to auth state change
    } else {
       setError(true);
       setIsLoading(false);
       setTimeout(() => setError(false), 3000);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6 lg:p-8 relative overflow-hidden">
        {/* Decorative Background Elements */}
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-pos-accent/5 rounded-full blur-[100px] animate-pulse"></div>
        <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-pos-accent/5 rounded-full blur-[100px] animate-pulse delay-700"></div>

       <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl shadow-slate-200/50 overflow-hidden flex flex-col z-10 animate-in fade-in slide-in-from-bottom-8 duration-700">
           
           <div className="p-8 md:p-10 text-center border-b border-slate-50 bg-slate-50/30">
               {!logoError ? (
                    <img 
                        src="/logo.png" 
                        alt="Logo"
                        className="h-24 md:h-28 w-auto mx-auto mb-6 object-contain drop-shadow-xl hover:scale-105 transition-transform duration-300"
                        onError={() => setLogoError(true)}
                    />
               ) : (
                    <div className="w-20 h-20 bg-pos-accent rounded-3xl flex items-center justify-center mx-auto mb-6 text-white shadow-xl shadow-pos-accent/20">
                            <Store size={40} />
                    </div>
               )}
               <h1 className="text-3xl font-black text-slate-900 tracking-tight mb-2">{APP_CONFIG.storeName}</h1>
               <p className="text-slate-500 font-medium">Panel de Control & POS</p>
           </div>

           <div className="p-8 md:p-10">
                <form onSubmit={handleSubmit} className="space-y-6">
                    {error && (
                        <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex items-center gap-3 text-red-600 text-sm animate-in fade-in zoom-in-95">
                            <AlertCircle size={20} />
                            <span className="font-medium">Credenciales incorrectas. Intente de nuevo.</span>
                        </div>
                    )}

                    <div className="space-y-2">
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Correo Electrónico</label>
                        <div className="relative group">
                            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-pos-accent transition-colors" size={20} />
                            <input 
                                ref={inputRef}
                                type="email" 
                                value={email}
                                onChange={e => { setEmail(e.target.value); setError(false); }}
                                className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 pl-12 pr-4 text-slate-900 focus:border-pos-accent focus:ring-4 focus:ring-pos-accent/10 outline-none transition-all placeholder-slate-400 font-medium"
                                placeholder="usuario@correo.com"
                                required
                                disabled={isLoading}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Contraseña</label>
                        <div className="relative group">
                            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-pos-accent transition-colors" size={20} />
                            <input 
                                type="password" 
                                value={password}
                                onChange={e => { setPassword(e.target.value); setError(false); }}
                                className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 pl-12 pr-4 text-slate-900 focus:border-pos-accent focus:ring-4 focus:ring-pos-accent/10 outline-none transition-all placeholder-slate-400 font-medium"
                                placeholder="••••••••"
                                required
                                disabled={isLoading}
                            />
                        </div>
                    </div>
                    
                    <button 
                        type="submit" 
                        disabled={isLoading}
                        className="w-full bg-pos-accent hover:bg-teal-500 text-white rounded-2xl py-4 font-bold text-lg shadow-xl shadow-pos-accent/20 transition-all active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 flex items-center justify-center gap-2 group"
                    >
                        {isLoading ? (
                            <Loader2 className="animate-spin" size={24} />
                        ) : (
                            <>
                                Ingresar al Sistema
                                <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                            </>
                        )}
                    </button>
                </form>
           </div>

           <div className="p-6 bg-slate-50/50 text-center text-slate-400 text-xs font-medium border-t border-slate-100">
                &copy; 2024 {APP_CONFIG.storeName} • Todos los derechos reservados
           </div>
       </div>
    </div>
  );
};

export default Login;
