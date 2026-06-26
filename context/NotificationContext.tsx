
import React, { createContext, useContext, useState, ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, CheckCircle, Info, XCircle, X } from 'lucide-react';

type NotificationType = 'success' | 'error' | 'warning' | 'info';

interface NotificationOptions {
    title: string;
    message: string;
    type?: NotificationType;
    confirmText?: string;
    cancelText?: string;
}

interface NotificationContextType {
    alert: (options: NotificationOptions) => Promise<void>;
    confirm: (options: NotificationOptions) => Promise<boolean>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [modal, setModal] = useState<(NotificationOptions & { 
        id: string; 
        resolve: (val: any) => void;
        isConfirm: boolean;
    }) | null>(null);

    const alert = (options: NotificationOptions) => {
        return new Promise<void>((resolve) => {
            setModal({
                ...options,
                id: Math.random().toString(),
                resolve,
                isConfirm: false
            });
        });
    };

    const confirm = (options: NotificationOptions) => {
        return new Promise<boolean>((resolve) => {
            setModal({
                ...options,
                id: Math.random().toString(),
                resolve,
                isConfirm: true
            });
        });
    };

    const handleClose = (value: boolean) => {
        if (modal) {
            modal.resolve(value);
            setModal(null);
        }
    };

    const getIcon = () => {
        const type = modal?.type || 'info';
        switch (type) {
            case 'success': return <CheckCircle className="text-emerald-500" size={48} />;
            case 'error': return <XCircle className="text-red-500" size={48} />;
            case 'warning': return <AlertTriangle className="text-amber-500" size={48} />;
            default: return <Info className="text-blue-500" size={48} />;
        }
    };

    return (
        <NotificationContext.Provider value={{ alert, confirm }}>
            {children}
            <AnimatePresence>
                {modal && (
                    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 overflow-hidden">
                        <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                            onClick={() => !modal.isConfirm && handleClose(true)}
                        />
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            className="relative bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden flex flex-col items-center p-8 text-center"
                        >
                            <div className="mb-6 p-4 bg-slate-50 rounded-full">
                                {getIcon()}
                            </div>
                            
                            <h3 className="text-2xl font-black text-slate-900 mb-2 tracking-tight">
                                {modal.title}
                            </h3>
                            
                            <p className="text-slate-500 font-medium leading-relaxed mb-8">
                                {modal.message}
                            </p>
                            
                            <div className="flex gap-3 w-full">
                                {modal.isConfirm ? (
                                    <>
                                        <button 
                                            onClick={() => handleClose(false)}
                                            className="flex-1 py-4 bg-slate-100 hover:bg-slate-200 text-slate-600 font-black rounded-2xl transition-all uppercase tracking-widest text-xs"
                                        >
                                            {modal.cancelText || 'Cancelar'}
                                        </button>
                                        <button 
                                            onClick={() => handleClose(true)}
                                            className="flex-1 py-4 bg-pos-accent hover:bg-teal-600 text-white font-black rounded-2xl transition-all shadow-lg shadow-teal-500/20 uppercase tracking-widest text-xs"
                                        >
                                            {modal.confirmText || 'Confirmar'}
                                        </button>
                                    </>
                                ) : (
                                    <button 
                                        onClick={() => handleClose(true)}
                                        className="w-full py-4 bg-pos-accent hover:bg-teal-600 text-white font-black rounded-2xl transition-all shadow-lg shadow-teal-500/20 uppercase tracking-widest text-xs"
                                    >
                                        {modal.confirmText || 'Aceptar'}
                                    </button>
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </NotificationContext.Provider>
    );
};

export const useNotification = () => {
    const context = useContext(NotificationContext);
    if (!context) throw new Error('useNotification must be used within NotificationProvider');
    return context;
};
