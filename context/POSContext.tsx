
import React, { createContext, useContext, useState, useEffect } from 'react';
import { CartItem, CashShift } from '../types';
import { StorageService } from '../services/storage';
import { useAuth } from './AuthContext';

interface POSContextType {
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
  activeShift: CashShift | null;
  setActiveShift: React.Dispatch<React.SetStateAction<CashShift | null>>;
  clearCart: () => void;
}

const POSContext = createContext<POSContextType | undefined>(undefined);

export const POSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [cart, setCart] = useState<CartItem[]>(() => {
    const saved = localStorage.getItem('pos_cart');
    return saved ? JSON.parse(saved) : [];
  });
  const [activeShift, setActiveShift] = useState<CashShift | null>(() => {
    const saved = localStorage.getItem('pos_active_shift');
    return saved ? JSON.parse(saved) : null;
  });

  // Persist active shift to localStorage
  useEffect(() => {
    if (activeShift) {
      localStorage.setItem('pos_active_shift', JSON.stringify(activeShift));
    } else {
      localStorage.removeItem('pos_active_shift');
    }
  }, [activeShift]);

  // Persist cart to localStorage
  useEffect(() => {
    localStorage.setItem('pos_cart', JSON.stringify(cart));
  }, [cart]);

  // Load active shift on mount/user change
  useEffect(() => {
    const loadShift = async () => {
      if (user) {
        const shift = await StorageService.getActiveShift(user.id);
        setActiveShift(shift);
      } else {
        setActiveShift(null);
      }
    };
    loadShift();
  }, [user]);

  const clearCart = () => {
    setCart([]);
    localStorage.removeItem('pos_cart');
  };

  return (
    <POSContext.Provider value={{ 
      cart, 
      setCart, 
      activeShift, 
      setActiveShift,
      clearCart
    }}>
      {children}
    </POSContext.Provider>
  );
};

export const usePOS = () => {
  const context = useContext(POSContext);
  if (context === undefined) {
    throw new Error('usePOS must be used within a POSProvider');
  }
  return context;
};
