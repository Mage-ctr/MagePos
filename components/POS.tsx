
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Trash2, Plus, Minus, CreditCard, RotateCcw, Box, Printer, Tag, Usb, ToggleLeft, ToggleRight, Lock, Layers, XCircle, Boxes, Percent, ScanBarcode, Eye, X, CheckCircle, Power, ArrowUpRight, ArrowDownRight, ArrowLeft, ShoppingBag, Receipt, Edit3, Info, Calendar, Barcode, Loader2 } from 'lucide-react';
import { Product, CartItem, Sale, PaymentMethodType, Promotion, CashShift, CashMovement } from '../types';
import { APP_CONFIG } from '../constants';
import { StorageService } from '../services/storage';
import { formatCurrency, formatInputNumber, parseInputNumber } from '../utils/format';
import { generateReceiptPDF } from '../services/pdfGenerator';
import CheckoutModal from './CheckoutModal';
import WeightModal from './WeightModal';
import CashShiftModal from './CashShiftModal';
import SearchableSelect from './SearchableSelect';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { useAuth } from '../context/AuthContext';
import { usePOS } from '../context/POSContext';
import { useNotification } from '../context/NotificationContext';

const POS: React.FC = () => {
  const { user } = useAuth();
  const { cart, setCart, activeShift, setActiveShift, clearCart: clearPOSCart } = usePOS();
  const notification = useNotification();
  
  // --- State ---
  const [products, setProducts] = useState<Product[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState(() => localStorage.getItem('pos_search_term') || '');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState(searchTerm);
  const [selectedCategory, setSelectedCategory] = useState<string>(() => localStorage.getItem('pos_selected_category') || 'Todos'); 

  // Debounce search term to improve performance
  useEffect(() => {
    const timer = setTimeout(() => {
        setDebouncedSearchTerm(searchTerm);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm]);
  
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(() => localStorage.getItem('pos_is_checkout_open') === 'true');
  
  // Mobile Tab State
  const [mobileTab, setMobileTab] = useState<'products' | 'ticket'>(() => (localStorage.getItem('pos_mobile_tab') as any) || 'products');

  // Modals State
  const [isPriceCheckerOpen, setIsPriceCheckerOpen] = useState(() => localStorage.getItem('pos_is_price_checker_open') === 'true');
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState(false);
  const [isPromoListOpen, setIsPromoListOpen] = useState(false);
  const [isMovementModalOpen, setIsMovementModalOpen] = useState(false);
  const [isSubmittingMovement, setIsSubmittingMovement] = useState(false);

  // Shift Management State
  const [showShiftModal, setShowShiftModal] = useState<'open' | 'close' | null>(null);

  // Config state to force re-render on settings update
  const [configVersion, setConfigVersion] = useState(0);
  useEffect(() => {
    const handleSettingsUpdate = () => {
      setConfigVersion(v => v + 1);
    };
    window.addEventListener('settings-updated', handleSettingsUpdate);
    return () => window.removeEventListener('settings-updated', handleSettingsUpdate);
  }, []);

  // Wholesale State
  
  // Weight Modal State
  const [pendingWeighableProduct, setPendingWeighableProduct] = useState<Product | null>(() => {
    const saved = localStorage.getItem('pos_pending_weighable');
    return saved ? JSON.parse(saved) : null;
  });
  const [pendingPriceSelect, setPendingPriceSelect] = useState<Product | null>(null);
  
  // Movement State
  const [movementType, setMovementType] = useState<'in' | 'out'>('out');
  const [movementAmount, setMovementAmount] = useState('');
  const [movementReason, setMovementReason] = useState('');

  // Choice State
  const [priceConflict, setPriceConflict] = useState<{
      product: Product,
      quantity: number,
      currentPrice: number,
      newPrice: number
  } | null>(null);

  const [editingItemPrice, setEditingItemPrice] = useState<{ item: CartItem; product: Product; } | null>(null);
  const [customPriceValue, setCustomPriceValue] = useState<string>('');

  // Refs
  const inputRef = useRef<HTMLInputElement>(null);
  const cartEndRef = useRef<HTMLDivElement>(null);
  const movementInputRef = useRef<HTMLInputElement>(null);
  
  // Price Checker Refs & State
  const quoteInputRef = useRef<HTMLInputElement>(null);
  const [quoteSearchTerm, setQuoteSearchTerm] = useState(() => localStorage.getItem('pos_quote_search_term') || '');
  const [debouncedQuoteSearchTerm, setDebouncedQuoteSearchTerm] = useState(quoteSearchTerm);

  // Debounce quote search
  useEffect(() => {
    const timer = setTimeout(() => {
        setDebouncedQuoteSearchTerm(quoteSearchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [quoteSearchTerm]);

  const quoteResults = useMemo(() => {
    if (!debouncedQuoteSearchTerm) return [];
    
    const tokens = debouncedQuoteSearchTerm.toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return [];

    return products.filter(p => {
        const searchableStr = `${p.name} ${p.barcode || ''}`.toLowerCase();
        if (p.barcode === debouncedQuoteSearchTerm) return true;
        return tokens.every(token => searchableStr.includes(token));
    });
  }, [products, debouncedQuoteSearchTerm]);

  const [selectedQuoteItem, setSelectedQuoteItem] = useState<Product | null>(null);

  // Auto-select if only one result
  useEffect(() => {
    if (quoteResults.length === 1) {
        setSelectedQuoteItem(quoteResults[0]);
    } else {
        setSelectedQuoteItem(null);
    }
  }, [quoteResults]);
  
  // Hover Info State
  const [hoveredProduct, setHoveredProduct] = useState<Product | null>(null);
  const hoverTimer = useRef<any>(null);

  const startHoverTimer = (product: Product) => {
    // Only in desktop (hover works better there)
    if (window.innerWidth < 1024) return;
    
    hoverTimer.current = setTimeout(() => {
        setHoveredProduct(product);
    }, 3000); // 3 seconds delay
  };

  const clearHoverTimer = () => {
    if (hoverTimer.current) {
        clearTimeout(hoverTimer.current);
        hoverTimer.current = null;
    }
    setHoveredProduct(null);
  };

  // --- Effects ---
  
  useEffect(() => {
    localStorage.setItem('pos_search_term', searchTerm);
  }, [searchTerm]);

  useEffect(() => {
    localStorage.setItem('pos_selected_category', selectedCategory);
  }, [selectedCategory]);

  useEffect(() => {
    localStorage.setItem('pos_mobile_tab', mobileTab);
  }, [mobileTab]);

  useEffect(() => {
    localStorage.setItem('pos_is_price_checker_open', String(isPriceCheckerOpen));
  }, [isPriceCheckerOpen]);

  useEffect(() => {
    localStorage.setItem('pos_quote_search_term', quoteSearchTerm);
  }, [quoteSearchTerm]);

  useEffect(() => {
    localStorage.setItem('pos_is_checkout_open', String(isCheckoutOpen));
  }, [isCheckoutOpen]);

  useEffect(() => {
    if (pendingWeighableProduct) {
      localStorage.setItem('pos_pending_weighable', JSON.stringify(pendingWeighableProduct));
    } else {
      localStorage.removeItem('pos_pending_weighable');
    }
  }, [pendingWeighableProduct]);
  
  useEffect(() => {
    refreshData();

    // --- REALTIME SUBSCRIPTIONS ---
    const prodSub = StorageService.subscribe('products', () => {
        // Force refresh true to bypass old cache
        refreshData(true);
    });
    
    const promoSub = StorageService.subscribe('promotions', () => {
        refreshData();
    });

    const shiftSub = StorageService.subscribe('shifts', () => {
        // Reload shift status if it changes externally
        if (user) {
            StorageService.getActiveShift(user.id).then(setActiveShift);
        }
    });

    return () => {
        StorageService.unsubscribe(prodSub);
        StorageService.unsubscribe(promoSub);
        StorageService.unsubscribe(shiftSub);
    };
  }, [user]);

  const refreshData = async (force = false) => {
    const [prods, promos, cats] = await Promise.all([
        StorageService.getProducts(force),
        StorageService.getPromotions(),
        StorageService.getAllCategoriesMerged()
    ]);
    
    setProducts(prods);
    setPromotions(promos);
    setCategories(cats);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isPriceCheckerOpen) {
            if (selectedQuoteItem) {
                setSelectedQuoteItem(null); 
                setTimeout(() => quoteInputRef.current?.focus(), 100);
            } else {
                setIsPriceCheckerOpen(false); 
                setQuoteSearchTerm('');
                inputRef.current?.focus();
            }
            return;
        }
        if (isMovementModalOpen) {
            setIsMovementModalOpen(false);
            inputRef.current?.focus();
            return;
        }
        if (isPromoListOpen) {
            setIsPromoListOpen(false);
            inputRef.current?.focus();
            return;
        }
        if (priceConflict) {
            setPriceConflict(null);
            inputRef.current?.focus();
            return;
        }
        if (showShiftModal === 'close') { 
            setShowShiftModal(null);
            inputRef.current?.focus();
            return;
        }
        if (showShiftModal === 'open') { 
             setShowShiftModal(null);
             return;
        }
        if (!isCheckoutOpen && !pendingWeighableProduct && !showShiftModal) {
            setIsCheckoutOpen(false);
            inputRef.current?.focus();
            return;
        }
      }

      if (e.key === 'F1') {
        e.preventDefault();
        if (cart.length > 0) setIsCheckoutOpen(true);
      }
      if (e.key === 'F2' && !pendingWeighableProduct && !isPriceCheckerOpen) {
        e.preventDefault();
        inputRef.current?.focus();
      }

      const isTyping = e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey;
      const activeTag = document.activeElement?.tagName;
      const isInputFocused = activeTag === 'INPUT' || activeTag === 'TEXTAREA';

      if (isTyping && !isInputFocused) {
          if (isPriceCheckerOpen) {
              quoteInputRef.current?.focus();
          } else if (!isCheckoutOpen && !isPromoListOpen && !pendingWeighableProduct && !showShiftModal && !isMovementModalOpen) {
              inputRef.current?.focus();
          }
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cart, isCheckoutOpen, pendingWeighableProduct, isPriceCheckerOpen, isPromoListOpen, showShiftModal, isMovementModalOpen, selectedQuoteItem]);

  useEffect(() => {
      if (isPriceCheckerOpen) setTimeout(() => quoteInputRef.current?.focus(), 100);
      if (isMovementModalOpen) setTimeout(() => movementInputRef.current?.focus(), 100);
  }, [isPriceCheckerOpen, isMovementModalOpen]);

  const focusInput = () => {
    if (!isCheckoutOpen && !pendingWeighableProduct && !isPriceCheckerOpen && !isPromoListOpen && !showShiftModal && !isMovementModalOpen && !priceConflict) {
        inputRef.current?.focus();
    }
  };

  const calculateTotals = (price: number, qty: number, taxRate: number) => {
    const subtotal = price * qty;
    const taxAmount = APP_CONFIG.enableTaxCalculation ? subtotal * taxRate : 0;
    const total = subtotal + taxAmount;
    return { subtotal, taxAmount, total };
  };

  const getProductStock = useCallback((product: Product, seenIds = new Set<string>()): number => {
      // Prevent infinite loops
      if (seenIds.has(product.id)) return 0;
      seenIds.add(product.id);

      if ((product.type === 'combo' || product.type === 'composite') && product.comboItems && product.comboItems.length > 0) {
          let minStock = Infinity;
          for (const item of product.comboItems) {
              const component = products.find(p => p.id === item.productId);
              if (component) {
                  // Use recursion for combos within combos
                  const componentStock = getProductStock(component, new Set(seenIds));
                  const possible = Math.floor(componentStock / item.quantity);
                  if (possible < minStock) minStock = possible;
              } else {
                  // If a component is missing, the combo is effectively out of stock
                  return 0;
              }
          }
          return minStock === Infinity ? 0 : minStock;
      }
      return product.stock;
  }, [products]);

  const initAddToCart = (product: Product) => {
      if (!activeShift) {
          setShowShiftModal('open');
          return;
      }

      const stock = getProductStock(product);

      if (stock <= 0) {
          notification.alert({ title: 'Agotado', message: 'Este producto no tiene stock disponible.', type: 'warning' });
          return;
      }

      const itemInCart = cart.find(i => i.id === product.id);

      // If product has wholesale price AND not in cart, show selection modal
      if (product.wholesalePrice && product.wholesalePrice > 0 && !itemInCart) {
          setPendingPriceSelect(product);
          return;
      }
      
      // If already in cart, use current price logic (determined by if it was wholesale before)
      const forcedWholesale = itemInCart ? (itemInCart.appliedPrice === itemInCart.wholesalePrice) : false;

      if (product.isWeighable) {
          setPendingWeighableProduct({ ...product, _forcedWholesale: forcedWholesale } as any);
      } else {
          finalizeAddToCart(product, 1, forcedWholesale);
      }
  };

  const handlePriceSelect = (product: Product, priceType: 'normal' | 'wholesale') => {
      setPendingPriceSelect(null);
      const forcedWholesale = priceType === 'wholesale';
      
      if (product.isWeighable) {
          setPendingWeighableProduct({ ...product, _forcedWholesale: forcedWholesale } as any);
      } else {
          finalizeAddToCart(product, 1, forcedWholesale);
      }
  };

  const getBestPromotion = (product: Product): Promotion | undefined => {
      const activePromos = promotions.filter(p => p.isActive);
      
      const applicable = activePromos.filter(promo => {
          if (promo.targetType === 'product') return promo.targetIds.includes(product.id);
          if (promo.targetType === 'category') return promo.targetIds.includes(product.category || '');
          return false;
      });

      return applicable.length > 0 ? applicable[0] : undefined;
  };

  const getProductPrice = (product: Product, wholesale: boolean) => {
      if (wholesale && product.wholesalePrice && product.wholesalePrice > 0) {
          return { price: product.wholesalePrice, original: product.price, promoId: undefined };
      }

      const promo = getBestPromotion(product);
      if (promo) {
          let discount = 0;
          if (promo.type === 'percentage') {
              discount = product.price * (promo.value / 100);
          } else {
              discount = promo.value;
          }
          const finalPrice = Math.max(0, product.price - discount);
          return { price: finalPrice, original: product.price, promoId: promo.id };
      }

      return { price: product.price, original: undefined, promoId: undefined };
  };

  const finalizeAddToCart = (product: Product, quantity: number, forceWholesale?: boolean) => {
    const stockAvailable = getProductStock(product);
    const itemInCart = cart.find(i => i.id === product.id);
    const currentQtyInCart = itemInCart ? itemInCart.quantity : 0;
    
    if ((currentQtyInCart + quantity) > stockAvailable) {
        const remaining = stockAvailable - currentQtyInCart;
        if (remaining > 0) {
             notification.alert({ title: 'Stock Insuficiente', message: `Solo puedes agregar ${remaining.toFixed(product.isWeighable ? 3 : 0)} más.`, type: 'warning' });
        } else {
             notification.alert({ title: 'Stock Insuficiente', message: 'Ya tienes todo el stock disponible en el carrito.', type: 'warning' });
        }
        setPendingWeighableProduct(null);
        return;
    }

    const useWholesale = !!forceWholesale;
    const { price: newPrice, original: originalPrice, promoId } = getProductPrice(product, useWholesale);

    // INTELLIGENT CHECK: Price conflict
    if (itemInCart && itemInCart.appliedPrice !== newPrice) {
        setPriceConflict({
            product,
            quantity,
            currentPrice: itemInCart.appliedPrice,
            newPrice: newPrice
        });
        return;
    }

    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      
      const { price, original, promoId } = getProductPrice(product, !!forceWholesale);

      if (existing) {
        const newQty = existing.quantity + quantity;
        const { subtotal, taxAmount, total } = calculateTotals(price, newQty, product.taxRate);
        return prev.map(item => item.id === product.id ? { 
            ...item, 
            quantity: newQty, 
            subtotal, 
            taxAmount, 
            total,
            appliedPrice: price,
            originalPrice: original,
            promotionId: promoId
        } : item);
      } else {
        const { subtotal, taxAmount, total } = calculateTotals(price, quantity, product.taxRate);
        const newItem: CartItem = {
          ...product,
          cartId: Date.now().toString(),
          quantity,
          subtotal,
          taxAmount,
          discountAmount: 0,
          total,
          appliedPrice: price,
          originalPrice: original,
          promotionId: promoId,
          calculatedCost: product.cost // Store current cost
        };
        return [newItem, ...prev];
      }
    });
    setSearchTerm('');
    setPendingWeighableProduct(null);
    focusInput();
    // On mobile, give feedback but don't force switch tab
  };

  const updateQuantity = (cartId: string, newQty: number) => {
    if (newQty < 0) return;

    const item = cart.find(i => i.cartId === cartId);
    if (!item) return;

    const product = products.find(p => p.id === item.id);
    if (!product) return;

    if (newQty > item.quantity) {
        const stockAvailable = getProductStock(product);
        if (newQty > stockAvailable) {
            notification.alert({ title: 'Stock Insuficiente', message: `El máximo disponible para este producto es ${stockAvailable}.`, type: 'warning' });
            return;
        }
    }

    setCart(prev => prev.map(item => {
      if (item.cartId === cartId) {
        const { subtotal, taxAmount, total } = calculateTotals(item.appliedPrice, newQty, item.taxRate);
        return { ...item, quantity: newQty, subtotal, taxAmount, total };
      }
      return item;
    }));
  };

  const recalculateCartPrices = (wholesale: boolean) => {
      setCart(prev => prev.map(item => {
          const original = products.find(p => p.id === item.id);
          if (!original) return item;

          const { price, original: origPrice, promoId } = getProductPrice(original, wholesale);
          const { subtotal, taxAmount, total } = calculateTotals(price, item.quantity, item.taxRate);
          
          return {
              ...item,
              appliedPrice: price,
              originalPrice: origPrice,
              promotionId: promoId,
              subtotal,
              taxAmount,
              total
          };
      }));
  };

  const removeFromCart = (cartId: string) => {
    setCart(prev => prev.filter(item => item.cartId !== cartId));
    focusInput();
  };

  const handlePriceChoice = (useNewPrice: boolean) => {
      if (!priceConflict) return;
      const { product, quantity, newPrice, currentPrice } = priceConflict;
      const selectedPrice = useNewPrice ? newPrice : currentPrice;
      
      setCart(prev => {
          return prev.map(item => {
              if (item.id === product.id) {
                  const totalQty = item.quantity + quantity;
                  const { subtotal, taxAmount, total } = calculateTotals(selectedPrice, totalQty, product.taxRate);
                  
                  // If using new price, we also update the metadata for original price / promos
                  const priceInfo = useNewPrice ? getProductPrice(product, false) : { original: item.originalPrice, promoId: item.promotionId };

                  return {
                      ...item,
                      quantity: totalQty,
                      appliedPrice: selectedPrice,
                      originalPrice: priceInfo.original,
                      promotionId: priceInfo.promoId,
                      subtotal,
                      taxAmount,
                      total
                  }
              }
              return item;
          });
      });
      
      setPriceConflict(null);
      setSearchTerm('');
      setPendingWeighableProduct(null);
      focusInput();
  };

  const clearCart = async () => {
    const confirmed = await notification.confirm({
        title: '¿Vaciar ticket?',
        message: 'Se perderán todos los productos agregados.',
        type: 'warning'
    });
    if (confirmed) {
      clearPOSCart();
      focusInput();
    }
  };

  const handleOpenMovementModal = () => {
      if(!activeShift) {
          notification.alert({ title: 'Caja Cerrada', message: 'Debe abrir turno primero.', type: 'error' });
          return;
      }
      setMovementAmount('');
      setMovementReason('');
      setIsMovementModalOpen(true);
  };

  const handleSaveMovement = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!user || !activeShift || isSubmittingMovement) return;

      const amount = parseInputNumber(movementAmount);
      if (isNaN(amount) || amount <= 0) {
          return notification.alert({ title: 'Monto Inválido', message: 'Ingrese un número mayor a cero.', type: 'error' });
      }
      if (!movementReason) {
          return notification.alert({ title: 'Motivo Requerido', message: 'Ingrese un motivo para el movimiento.', type: 'error' });
      }

      setIsSubmittingMovement(true);
      try {
          const movement: CashMovement = {
              id: Date.now().toString(),
              type: movementType,
              amount: amount,
              reason: movementReason,
              timestamp: Date.now(),
              userId: user.id,
              shiftId: activeShift.id
          };

          await StorageService.saveMovement(movement);
          setIsMovementModalOpen(false);
          notification.alert({
              title: 'Registro Exitoso',
              message: movementType === 'in' ? 'Ingreso registrado correctamente.' : 'Retiro registrado correctamente.',
              type: 'success'
          });
          focusInput();
      } catch (error) {
          notification.alert({ title: 'Error', message: 'No se pudo registrar el movimiento.', type: 'error' });
      } finally {
          setIsSubmittingMovement(false);
      }
  };

  const handleOpenPromoList = () => {
      setIsPromoListOpen(true);
  };

  const handleWholesaleClick = async () => {
    notification.alert({ 
        title: 'Modo Mayorista', 
        message: 'Ahora puedes elegir el precio al mayor directamente al agregar productos o tocando el precio en el carrito.', 
        type: 'info' 
    });
  };

  const handleApplyPrice = (cartId: string, newPrice: number) => {
    // Validar costo
    const item = cart.find(i => i.cartId === cartId);
    if (!item) return;
    
    const prod = products.find(p => p.id === item.id);
    if (!prod) return;

    // Calcular costo real (sumatoria si es combo)
    let totalCost = prod.cost;
    if (prod.type === 'combo' && prod.comboItems) {
        totalCost = prod.comboItems.reduce((sum, ci) => {
            const component = products.find(p => p.id === ci.productId);
            return sum + (component?.cost || 0) * ci.quantity;
        }, 0);
    }

    if (newPrice < totalCost) {
        notification.alert({
            title: 'Precio Inválido',
            message: `El precio no puede ser menor al costo de adquisición (${formatCurrency(totalCost)}). Solo se permite igual o mayor para evitar pérdidas.`,
            type: 'warning'
        });
        return;
    }

    setCart(prev => prev.map(i => {
        if (i.cartId === cartId) {
            const { subtotal, taxAmount, total } = calculateTotals(newPrice, i.quantity, i.taxRate);
            return {
                ...i,
                appliedPrice: newPrice,
                subtotal,
                taxAmount,
                total
            };
        }
        return i;
    }));
    setEditingItemPrice(null);
    notification.alert({ title: 'Precio actualizado', message: 'El precio del item ha sido modificado correctamente.', type: 'success' });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm) return;
    
    const match = products.find(p => p.barcode === searchTerm);
    if (match) {
      initAddToCart(match);
      setSearchTerm('');
    } 
  };

  const handleBarcodeScanned = (scannedBarcode: string) => {
    if (!scannedBarcode) return;
    const match = products.find(p => p.barcode === scannedBarcode);
    if (match) {
      initAddToCart(match);
      notification.alert({
        title: 'Producto Agregado',
        message: `${match.name} se agregó al ticket.`,
        type: 'success'
      });
    } else {
      notification.alert({
        title: 'Código no Registrado',
        message: `El código "${scannedBarcode}" no coincide con ningún producto de su inventario.`,
        type: 'warning'
      });
    }
  };

  const handleQuoteSubmit = (e: React.FormEvent) => {
      e.preventDefault();
  };

  const cartTotals = useMemo(() => {
    const raw = cart.reduce((acc, item) => ({
      subtotal: acc.subtotal + item.subtotal,
      tax: acc.tax + item.taxAmount,
      total: acc.total + item.total
    }), { subtotal: 0, tax: 0, total: 0 });

    const finalTotal = raw.total;

    return { ...raw, discountAmount: 0, finalTotal };
  }, [cart]);

  // Pre-calculate sellable indexed products for extreme fluidity
  const indexedProducts = useMemo(() => {
    return products
      .filter(p => p.is_sellable !== false)
      .map(p => ({
        ...p,
        searchStr: `${p.name} ${p.barcode || ''} ${p.category || 'General'}`.toLowerCase()
      }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    let filtered = indexedProducts;

    if (debouncedSearchTerm) {
        const tokens = debouncedSearchTerm.toLowerCase().split(/\s+/).filter(Boolean);
        if (tokens.length > 0) {
            filtered = filtered.filter(p => tokens.every(token => p.searchStr.includes(token)));
        }
    }

    if (selectedCategory !== 'Todos') {
        filtered = filtered.filter(p => (p.category || 'General') === selectedCategory);
    }

    return filtered;
  }, [indexedProducts, debouncedSearchTerm, selectedCategory]);

  const handleCategorySelect = (cat: string) => {
      setSelectedCategory(cat);
      inputRef.current?.focus();
  };


  const handleCheckoutComplete = async (method: 'mixed', details: Record<PaymentMethodType, number>, transactionCodes?: Record<string, string>, changeAmount: number = 0) => {
    if (!user) return; 

    // Ajustar los detalles de pago para que reflejen el monto real de la venta (Neto)
    // Se resta el cambio del total de efectivo recibido para que paymentDetails sume el total de la venta.
    const adjustedDetails = { ...details };
    if (changeAmount > 0 && (adjustedDetails['Efectivo'] || 0) > 0) {
        adjustedDetails['Efectivo'] = Math.max(0, (adjustedDetails['Efectivo'] || 0) - changeAmount);
    }

    const sale: Sale = {
      id: Date.now().toString(),
      userId: user.id, 
      userName: user.name,
      timestamp: Date.now(),
      items: [...cart],
      subtotal: cartTotals.subtotal,
      taxTotal: cartTotals.tax,
      discountTotal: cartTotals.discountAmount,
      total: cartTotals.finalTotal,
      paymentDetails: adjustedDetails,
      transactionCodes: transactionCodes || {},
      isWholesale: false,
      change: changeAmount
    };
    
    try {
        const savedSale = await StorageService.saveSale(sale);
        
        if (savedSale) {
            // Refresh cached stock locally
            refreshData(true);

            if (APP_CONFIG.printer.autoPrint) {
                generateReceiptPDF(savedSale);
            }

            clearPOSCart();
            setIsCheckoutOpen(false);
            focusInput();
        }
    } catch (error: any) {
        console.error("Checkout failed:", error);
        notification.alert({ title: 'Error en Venta', message: error.message || "No se pudo procesar la venta. Verifique el stock o la conexión.", type: 'error' });
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-full relative bg-transparent animate-in fade-in duration-500 overflow-hidden">
      
      {/* MOBILE TABS TOGGLE */}
      <div className={`lg:hidden flex border-b border-slate-200/50 ${APP_CONFIG.bgType === 'image' ? 'bg-white/80 backdrop-blur-md' : 'bg-white'} shrink-0 sticky top-0 z-30 shadow-sm overflow-hidden`}>
          <button 
              onClick={() => setMobileTab('products')}
              className={`flex-1 py-4 text-xs font-black flex flex-col items-center justify-center gap-1 transition-all ${mobileTab === 'products' ? 'text-pos-accent border-b-2 border-pos-accent bg-pos-accent/5' : 'text-slate-400 hover:bg-slate-50'}`}
          >
              <ShoppingBag size={20} className={mobileTab === 'products' ? 'scale-110' : ''} /> 
              PRODUCTOS
          </button>
          <button 
              onClick={() => setMobileTab('ticket')}
              className={`flex-1 py-4 text-xs font-black flex flex-col items-center justify-center gap-1 transition-all ${mobileTab === 'ticket' ? 'text-pos-accent border-b-2 border-pos-accent bg-pos-accent/5' : 'text-slate-400 hover:bg-slate-50'}`}
          >
              <div className="relative">
                <Receipt size={20} className={mobileTab === 'ticket' ? 'scale-110' : ''} />
                {cart.length > 0 && (
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center shadow-lg border-2 border-white font-black">
                    {cart.length}
                  </span>
                )}
              </div>
              TICKET
          </button>
      </div>

      {/* LEFT PANEL: PRODUCT LIST */}
      <div className={`flex-1 flex flex-col p-4 md:p-5 gap-3 md:gap-4 overflow-hidden ${mobileTab === 'ticket' ? 'hidden lg:flex' : 'flex'}`}>
        
        <div className="shrink-0 flex flex-col sm:flex-row gap-3">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-pos-accent transition-colors">
                    <Search size={18} />
                </div>
                <input
                    ref={inputRef}
                    type="text"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-2xl py-2.5 pl-10 pr-12 text-sm focus:outline-none focus:ring-4 focus:ring-pos-accent/10 focus:border-pos-accent text-slate-900 placeholder-slate-400 shadow-sm transition-all"
                    placeholder="Buscar por nombre o código..."
                    autoFocus
                    disabled={!!pendingWeighableProduct || isPriceCheckerOpen || !!showShiftModal}
                />
                {searchTerm ? (
                    <button 
                        type="button"
                        onClick={() => { setSearchTerm(''); inputRef.current?.focus(); }}
                        className="absolute inset-y-0 right-4 flex items-center text-slate-300 hover:text-red-500 transition-colors"
                        title="Limpiar búsqueda"
                    >
                        <XCircle size={18} />
                    </button>
                ) : (
                    <button 
                        type="button"
                        onClick={() => setIsCameraScannerOpen(true)}
                        className="absolute inset-y-0 right-4 flex items-center text-slate-400 hover:text-pos-accent transition-colors"
                        title="Escanear con Cámara de Celular"
                    >
                        <ScanBarcode size={20} />
                    </button>
                )}
            </form>

            <div className="flex gap-2">
                <button
                    type="button" 
                    onClick={() => setIsCameraScannerOpen(true)}
                    className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 transition-all bg-white border-slate-100 text-slate-600 hover:border-pos-accent hover:text-pos-accent hover:shadow-xl hover:shadow-pos-accent/10 active:scale-95 shrink-0 font-black tracking-tight text-xs animate-in fade-in zoom-in duration-300"
                >
                    <ScanBarcode size={18} className="text-pos-accent" />
                    <span>ESCÁNER CÁMARA</span>
                </button>
                <button
                    type="button" 
                    onClick={() => { setIsPriceCheckerOpen(true); setSelectedQuoteItem(null); }}
                    className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 transition-all bg-white border-slate-100 text-slate-600 hover:border-pos-accent hover:text-pos-accent hover:shadow-xl hover:shadow-pos-accent/10 active:scale-95 shrink-0 font-black tracking-tight text-xs"
                >
                    <Eye size={18} />
                    <span>COTIZAR</span>
                </button>
            </div>
        </div>

        <div className="shrink-0 z-20">
            <SearchableSelect
              options={["Todos", ...categories].map((c) => ({
                label: c === "Todos" ? "Todas las Categorías" : c,
                value: c,
              }))}
              value={selectedCategory}
              onChange={handleCategorySelect}
              className="w-full sm:w-64"
              icon={<Layers size={18} />}
            />
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5 content-start pr-2 custom-scrollbar pb-24 lg:pb-6">
          {filteredProducts.map((product, index) => {
            const currentStock = getProductStock(product);
            const isLowStock = currentStock <= (product.min_stock ?? 0);
            const isOutOfStock = currentStock <= 0;
            const isCombo = product.type === 'combo';
            
          const isWholesaleActive = product.wholesalePrice && product.wholesalePrice > 0;
            const { price: displayPrice, original: originalPrice } = getProductPrice(product, false);
            const hasPromo = !!originalPrice;

            return (
            <button
              key={product.id}
              onClick={() => initAddToCart(product)}
              onMouseEnter={() => startHoverTimer(product)}
              onMouseLeave={clearHoverTimer}
              disabled={isOutOfStock}
              style={{ animationDelay: `${index * 30}ms` }}
              className={`
                bg-white hover:bg-white border transition-all rounded-[1.5rem] p-4 md:p-6 flex flex-col items-start gap-2 group text-left min-h-[220px] md:min-h-[280px] relative overflow-hidden animate-in fade-in slide-in-from-bottom-4 select-none touch-callout-none
                ${isOutOfStock 
                  ? 'border-red-100 bg-red-50/5 cursor-not-allowed opacity-75' 
                  : 'border-slate-100 hover:border-pos-accent hover:shadow-xl hover:shadow-pos-accent/10 active:scale-[0.98] shadow-sm'}
              `}
            >
              {/* Top Row: Category & Badges */}
              <div className="w-full flex justify-between items-start gap-2 mb-1">
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest truncate flex-1 pt-1">
                   {product.category || 'General'}
                </div>
                <div className="flex flex-col gap-1 items-end shrink-0">
                  {!!isWholesaleActive && (
                      <div className="bg-blue-600/10 text-blue-700 text-[8px] md:text-[9px] px-2 py-0.5 rounded font-black tracking-widest uppercase border border-blue-100 shadow-sm">
                          MAYORISTA
                      </div>
                  )}
                  {!!hasPromo && (
                      <div className="bg-pink-500/10 text-pink-700 text-[8px] md:text-[9px] px-2 py-0.5 rounded font-black tracking-widest uppercase border border-pink-100 flex items-center gap-0.5 shadow-sm">
                          <Percent size={8} strokeWidth={3} /> PROMO
                      </div>
                  )}
                  {isOutOfStock ? (
                      <div className="bg-red-500/10 text-red-700 text-[8px] md:text-[9px] px-2 py-0.5 rounded font-black tracking-widest uppercase border border-red-100 shadow-sm">
                        SIN STOCK
                      </div>
                  ) : isLowStock ? (
                      <div className="bg-amber-500/10 text-amber-700 text-[8px] md:text-[9px] px-2 py-0.5 rounded font-black tracking-widest uppercase border border-amber-500/20 shadow-sm">
                        BAJO STOCK
                      </div>
                  ) : null}
                </div>
              </div>

              {/* Middle: Product Name - Smaller font to fit more text */}
              <div className="flex-1 w-full">
                <div className="font-bold text-slate-800 group-hover:text-pos-accent transition-colors leading-[1.2] text-sm md:text-base lg:text-lg break-words line-clamp-4 min-h-[3.6rem] md:min-h-[4.8rem] uppercase">
                  {product.name}
                </div>
                
                {product.barcode && (
                  <div className="flex items-center gap-1.5 text-[9px] text-slate-500 font-mono mt-3 opacity-70">
                    <Barcode size={10} /> {product.barcode}
                  </div>
                )}
              </div>

              {/* Bottom Row: Price and Stock */}
              <div className="w-full pt-4 mt-auto border-t border-slate-50 flex justify-between items-end group-hover:border-pos-accent/10 transition-colors">
                <div className="flex flex-col">
                  {!!hasPromo && (
                    <span className="text-[10px] text-slate-300 line-through font-bold leading-none mb-1">
                      {formatCurrency(originalPrice || 0)}
                    </span>
                  )}
                  <span className={`font-black text-2xl md:text-3xl tracking-tighter leading-none ${hasPromo ? 'text-pink-600' : 'text-pos-accent'}`}>
                    {formatCurrency(displayPrice)}
                  </span>
                </div>

                <div className={`absolute bottom-2.5 right-2.5 flex flex-col items-end px-3 py-1.5 rounded-2xl border transition-colors shadow-sm ${
                  isOutOfStock 
                    ? 'bg-red-100 text-red-800 border-red-200' 
                    : isLowStock 
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                }`}>
                  <span className="text-[7px] font-black uppercase tracking-[0.2em] mb-0.5 opacity-70 text-right">Disponible</span>
                  <div className="text-xs md:text-sm font-black tabular-nums leading-none">
                    {currentStock}<span className="text-[10px] ml-0.5 opacity-60 lowercase font-bold italic">{product.unit || 'u'}</span>
                  </div>
                </div>
              </div>
            </button>
            )
          })}
          {filteredProducts.length === 0 && (
            <div className="col-span-full flex flex-col items-center justify-center text-slate-400 flex-1 min-h-[400px] bg-white rounded-3xl border-2 border-dashed border-slate-100 animate-in fade-in zoom-in-95">
              <div className="p-8 bg-slate-50 rounded-full mb-6 text-slate-300">
                <Box size={64} strokeWidth={1} />
              </div>
              <p className="font-black text-xl text-slate-500 tracking-tight">No se encontraron productos</p>
              {searchTerm && <p className="text-sm mt-2 font-bold text-slate-400">Término: "{searchTerm}"</p>}
              <button 
                onClick={() => { setSearchTerm(''); setSelectedCategory('Todos'); }}
                className="mt-6 text-pos-accent font-black text-sm hover:underline uppercase tracking-widest"
              >
                Limpiar filtros
              </button>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT PANEL: CART */}
      <div className={`w-full lg:w-[320px] xl:w-[360px] 2xl:w-[400px] h-full ${APP_CONFIG.bgType === 'image' ? 'bg-white/80 backdrop-blur-md' : 'bg-white'} flex flex-col shadow-[0_0_50px_rgba(0,0,0,0.08)] z-10 border-l border-slate-100/50 overflow-hidden ${mobileTab === 'products' ? 'hidden lg:flex' : 'flex-1 flex lg:flex'}`}>
        <div className={`p-3 md:p-5 ${APP_CONFIG.bgType === 'image' ? 'bg-transparent' : 'bg-white'} border-b border-slate-100/50 shrink-0`}>
            <div className="flex justify-between items-center mb-0">
                <div className="flex flex-col">
                    <h2 className="font-black text-2xl text-slate-900 tracking-tight flex items-center gap-3">
                        TICKET
                        <div className={`w-2.5 h-2.5 rounded-full ${activeShift ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]' : 'bg-red-500 animate-pulse'}`}></div>
                    </h2>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mt-1">
                        {activeShift ? `TURNO ACTIVO: #${activeShift.id.slice(-4)}` : 'CAJA CERRADA'}
                    </span>
                </div>
                <div className="flex gap-2">
                    {activeShift && (
                        <>
                            <button 
                                onClick={handleOpenMovementModal} 
                                className="p-3 rounded-2xl transition-all bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-900 active:scale-95 border border-slate-100" 
                                title="Entradas/Salidas"
                            >
                                <ArrowUpRight size={22} />
                            </button>
                            <button 
                                onClick={() => setShowShiftModal('close')} 
                                className="p-3 rounded-2xl transition-all bg-slate-50 text-slate-500 hover:bg-red-50 hover:text-red-600 active:scale-95 border border-slate-100" 
                                title="Cerrar Caja"
                            >
                                <Power size={22} />
                            </button>
                        </>
                    )}
                    <button 
                        onClick={handleOpenPromoList} 
                        className="p-3 rounded-2xl transition-all bg-pink-50 text-pink-500 hover:bg-pink-100 active:scale-95 border border-pink-100" 
                        title="Promociones"
                    >
                        <Tag size={22} />
                    </button>
                    <button 
                        onClick={clearCart} 
                        className="p-3 rounded-2xl transition-all bg-slate-50 text-slate-400 hover:bg-red-50 hover:text-red-500 active:scale-95 border border-slate-100" 
                        title="Vaciar Ticket"
                    >
                        <RotateCcw size={22} />
                    </button>
                </div>
            </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-2 md:space-y-3 bg-slate-50/50 custom-scrollbar">
           {!activeShift ? (
               <div className="h-full flex flex-col items-center justify-center text-slate-500 p-8 text-center animate-in fade-in zoom-in-95">
                   <div className="bg-white p-6 rounded-[2.5rem] shadow-2xl shadow-slate-200 mb-8 border border-slate-50">
                       <Lock size={48} className="text-slate-300" />
                   </div>
                   <h3 className="font-black text-2xl text-slate-800 tracking-tight mb-3">Caja Cerrada</h3>
                   <p className="text-slate-400 font-medium mb-10 leading-relaxed">Debe realizar la apertura de caja para comenzar a facturar.</p>
                   <button 
                      onClick={() => setShowShiftModal('open')}
                      className="bg-pos-accent text-white px-10 py-5 rounded-3xl font-black text-lg shadow-2xl shadow-pos-accent/40 hover:bg-pos-accent/90 hover:scale-105 active:scale-95 transition-all w-full tracking-tight"
                   >
                       ABRIR CAJA
                   </button>
               </div>
           ) : cart.length === 0 ? (
               <div className="flex-1 flex flex-col items-center justify-center text-slate-300 opacity-80 animate-in fade-in duration-700 h-full">
                   <div className="relative mb-8">
                        <div className="absolute inset-0 bg-slate-100 rounded-full blur-3xl scale-150"></div>
                        <ShoppingBag size={80} strokeWidth={1} className="relative text-slate-200" />
                   </div>
                   <p className="font-black text-xl text-slate-400 tracking-tight">Ticket Vacío</p>
                   <p className="text-xs font-bold text-slate-300 uppercase tracking-[0.2em] mt-2">Escanea o selecciona productos</p>
               </div>
           ) : (
             cart.map((item, index) => (
               <div 
                key={item.cartId} 
                style={{ animationDelay: `${index * 50}ms` }}
                className="bg-white p-2 md:p-3 rounded-xl md:rounded-2xl shadow-sm border border-pos-accent/30 flex flex-col gap-1.5 md:gap-2 animate-in fade-in slide-in-from-right-4 hover:shadow-md transition-all group"
               >
                  <div className="flex justify-between items-start gap-2 md:gap-3">
                     <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                            <span className="font-black text-slate-800 leading-tight block truncate group-hover:whitespace-normal group-hover:overflow-visible text-sm md:text-base tracking-tight transition-all duration-200">{item.name}</span>
                            {item.type === 'combo' && (
                                <div className="p-1 bg-purple-50 rounded-md text-purple-500">
                                    <Boxes size={12} />
                                </div>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-1.5 md:gap-2">
                            {item.appliedPrice === item.wholesalePrice && item.wholesalePrice && item.wholesalePrice > 0 && (
                                <span className="text-[8px] md:text-[9px] font-black text-blue-600 bg-blue-50 px-1.5 md:px-2 py-0.5 rounded-full border border-blue-100 uppercase tracking-widest">MAYORISTA</span>
                            )}
                            {item.promotionId && (
                                 <div className="flex items-center gap-1 text-[8px] md:text-[9px] font-black text-pink-500 bg-pink-50 px-1.5 md:px-2 py-0.5 rounded-full border border-pink-100 uppercase tracking-widest">
                                     <Tag size={10} strokeWidth={3} /> PROMO
                                 </div>
                            )}
                            <button 
                                onClick={(e) => {
                                    e.stopPropagation();
                                    const product = products.find(p => p.id === item.id);
                                    if (product) setEditingItemPrice({ item, product });
                                }}
                                className="text-[8px] md:text-[9px] font-black text-slate-400 bg-slate-50 px-1.5 md:px-2 py-0.5 rounded-full border border-slate-100 uppercase tracking-widest hover:bg-slate-100 hover:text-pos-accent transition-all flex items-center gap-1"
                            >
                                <Edit3 size={10} /> {formatCurrency(item.appliedPrice)} / {item.unit}
                            </button>
                        </div>
                     </div>
                     <div className="text-right shrink-0">
                         <span className="font-black text-base md:text-lg text-slate-900 tracking-tighter block">{formatCurrency(item.total)}</span>
                         {item.originalPrice && (
                             <span className="text-[9px] md:text-[10px] text-slate-400 line-through font-bold">{formatCurrency(item.originalPrice * item.quantity)}</span>
                         )}
                     </div>
                  </div>
                  
          <div className="flex items-center gap-2 md:gap-3 bg-slate-50 rounded-lg md:rounded-xl p-1 border border-slate-100">
            <button 
                onClick={() => updateQuantity(item.cartId, item.quantity - (item.isWeighable ? 0.1 : 1))}
                className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center rounded-md md:rounded-lg bg-white text-slate-600 hover:text-red-500 active:scale-90 transition-all shadow-sm border border-slate-100"
            >
                <Minus className="w-3.5 h-3.5 md:w-4 md:h-4" strokeWidth={3} />
            </button>
            <div className="flex-1 text-center">
                <span className="font-black text-base md:text-lg text-slate-800 tracking-tighter block">
                    {item.isWeighable ? item.quantity.toFixed(3) : item.quantity}
                </span>
                <span className="text-[8px] md:text-[9px] font-black text-slate-400 block uppercase tracking-[0.15em]">{item.unit}</span>
            </div>
            <button 
                onClick={() => updateQuantity(item.cartId, item.quantity + (item.isWeighable ? 0.1 : 1))}
                className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center rounded-md md:rounded-lg bg-white text-slate-600 hover:text-emerald-500 active:scale-90 transition-all shadow-sm border border-slate-100"
            >
                <Plus className="w-3.5 h-3.5 md:w-4 md:h-4" strokeWidth={3} />
            </button>
            <button 
                onClick={() => removeFromCart(item.cartId)}
                className="ml-auto p-1.5 md:p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-md md:rounded-lg transition-all active:scale-90"
            >
                <Trash2 className="w-4 h-4 md:w-[18px] md:h-[18px]" />
            </button>
          </div>
        </div>
    ))
  )}
  <div ref={cartEndRef} />
</div>

{/* CART FOOTER */}
<div className={`p-4 md:p-5 md:pb-2 pb-2 ${APP_CONFIG.bgType === 'image' ? 'bg-transparent' : 'bg-white'} border-t border-slate-100/50 space-y-3 md:space-y-4 shadow-[0_-20px_40px_rgba(0,0,0,0.04)] relative z-20 shrink-0`}>
  <div className="space-y-1 md:space-y-2">
    <div className="flex justify-between text-slate-400 font-black text-[9px] md:text-xs tracking-[0.1em] uppercase">
      <span>SUBTOTAL</span>
      <span className="text-slate-600">{formatCurrency(cartTotals.subtotal)}</span>
    </div>
    {APP_CONFIG.enableTaxCalculation && (
      <div className="flex justify-between text-slate-400 font-black text-[9px] md:text-xs tracking-[0.1em] uppercase">
        <span>IMPUESTOS</span>
        <span className="text-slate-600">{formatCurrency(cartTotals.tax)}</span>
      </div>
    )}
    <div className="flex justify-between items-end pt-1.5 md:pt-3 border-t border-slate-50">
      <div className="flex flex-col">
        <span className="font-black text-slate-900 text-sm md:text-base tracking-tight">TOTAL A PAGAR</span>
        <span className="text-[8px] md:text-[9px] font-black text-pos-accent uppercase tracking-widest">IVA INCLUIDO</span>
      </div>
      <span className="font-black text-2xl md:text-4xl text-pos-accent tracking-tighter tabular-nums drop-shadow-sm">
        {formatCurrency(cartTotals.finalTotal)}
      </span>
    </div>
  </div>

  <button
    disabled={cart.length === 0 || !activeShift}
    onClick={() => setIsCheckoutOpen(true)}
    className={`
      w-full py-2.5 md:py-4 rounded-xl md:rounded-2xl font-black text-lg md:text-xl flex items-center justify-center gap-2 md:gap-3 transition-all shadow-xl tracking-tight relative overflow-hidden group
      ${cart.length === 0 || !activeShift
        ? 'bg-slate-100 text-slate-300 cursor-not-allowed shadow-none'
        : 'bg-pos-accent text-white hover:bg-pos-accent/90 hover:scale-[1.02] active:scale-95 shadow-pos-accent/40'}
    `}
  >
    <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-500"></div>
    <CreditCard className="w-6 h-6 md:w-8 md:h-8 relative z-10" />
    <span className="relative z-10">COBRAR (F1)</span>
  </button>
</div>
</div>

      {/* Hover Information Window */}
      <AnimatePresence>
        {hoveredProduct && (
            <motion.div 
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="fixed inset-0 z-[100] flex items-center justify-center p-4 pointer-events-none"
            >
                <div className="bg-white/90 backdrop-blur-3xl rounded-[3rem] shadow-[0_40px_100px_rgba(0,0,0,0.15)] border border-white/50 p-10 w-full max-w-2xl overflow-hidden relative">
                    {/* Background Decorative Element */}
                    <div className="absolute top-0 right-0 w-64 h-64 bg-pos-accent/10 rounded-full blur-[100px] -mr-32 -mt-32"></div>
                    
                    <div className="relative flex flex-col md:flex-row gap-8 items-start">
                        <div className="w-full md:w-48 h-48 bg-slate-100 rounded-[2.5rem] flex items-center justify-center text-slate-300 shrink-0 border border-slate-200/50">
                            <Box size={80} strokeWidth={1} />
                        </div>
                        
                        <div className="flex-1 space-y-6">
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="bg-slate-100 text-slate-500 text-[10px] font-black px-3 py-1 rounded-full tracking-widest uppercase border border-slate-200">
                                        {hoveredProduct.category || 'General'}
                                    </span>
                                    {hoveredProduct.type === 'combo' && (
                                        <span className="bg-purple-100 text-purple-600 text-[10px] font-black px-3 py-1 rounded-full tracking-widest uppercase border border-purple-200">
                                            PAQUETE / COMBO
                                        </span>
                                    )}
                                </div>
                                <h2 className="text-4xl font-black text-slate-900 leading-none tracking-tight break-words">
                                    {hoveredProduct.name}
                                </h2>
                                <div className="flex items-center gap-2 mt-3 text-slate-400 font-bold">
                                    <Barcode size={16} />
                                    <span className="text-sm tracking-widest">{hoveredProduct.barcode || 'PRODUCTO SIN CÓDIGO DE BARRAS'}</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Precio Normal</p>
                                    <p className="text-3xl font-black text-pos-accent tracking-tighter">
                                        {formatCurrency(hoveredProduct.price)}
                                    </p>
                                </div>
                                {hoveredProduct.wholesalePrice && hoveredProduct.wholesalePrice > 0 && (
                                    <div className="bg-blue-50 p-5 rounded-3xl border border-blue-100">
                                        <p className="text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] mb-1">Precio Mayorista</p>
                                        <p className="text-3xl font-black text-blue-600 tracking-tighter">
                                            {formatCurrency(hoveredProduct.wholesalePrice)}
                                        </p>
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                                <div className="flex items-center gap-4">
                                    <div className={`p-4 rounded-2xl ${hoveredProduct.stock <= 0 ? 'bg-red-50 text-red-500' : 'bg-emerald-50 text-emerald-600'}`}>
                                        <Layers size={24} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Disponibilidad</p>
                                        <p className="text-xl font-black text-slate-700">
                                            {hoveredProduct.stock} {hoveredProduct.unit.toUpperCase()} <span className="text-slate-400 text-sm">EN STOCK</span>
                                        </p>
                                    </div>
                                </div>
                                
                                <div className="text-right">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Costo Unidad</p>
                                    <p className="text-lg font-bold text-slate-500 tabular-nums">
                                        {formatCurrency(hoveredProduct.price * 0.75)} 
                                        <span className="text-xs ml-1 opacity-50">aprox.</span>
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    {/* Tooltip Footer */}
                    <div className="mt-8 flex items-center justify-center gap-3 py-3 bg-slate-50 rounded-2xl border border-slate-100 italic text-slate-400 text-xs font-medium">
                        <Info size={14} /> Mueve el mouse fuera del producto para cerrar esta vista
                    </div>
                </div>
            </motion.div>
        )}
      </AnimatePresence>

      {/* Item Price Editor Modal */}
      {editingItemPrice && (
          <div className="absolute inset-0 z-[70] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300">
              <div className="bg-white rounded-[2.5rem] shadow-2xl p-8 w-full max-w-sm animate-in zoom-in-95 border border-slate-100">
                  <div className="flex flex-col items-center text-center mb-8">
                      <div className="p-5 bg-pos-accent/10 text-pos-accent rounded-3xl mb-4">
                          <Tag size={32} strokeWidth={2.5} />
                      </div>
                      <h3 className="font-black text-2xl text-slate-900 tracking-tight">Opciones de Precio</h3>
                      <p className="text-sm text-slate-500 font-medium mt-2 leading-relaxed px-2">
                          Selecciona el precio para <span className="text-slate-900 font-bold">"{editingItemPrice.item.name}"</span>
                      </p>
                  </div>
                  
                  <div className="space-y-3">
                      <button 
                         onClick={() => handleApplyPrice(editingItemPrice.item.cartId, editingItemPrice.product.price)}
                         className="w-full p-4 rounded-2xl border-2 border-slate-100 hover:border-slate-200 transition-all flex flex-col items-center gap-1 bg-slate-50 hover:bg-white group"
                      >
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Precio Normal</span>
                          <span className="text-xl font-black text-slate-700 tracking-tighter">{formatCurrency(editingItemPrice.product.price)}</span>
                      </button>

                      {editingItemPrice.product.wholesalePrice !== undefined && editingItemPrice.product.wholesalePrice > 0 && (
                        <button 
                            onClick={() => handleApplyPrice(editingItemPrice.item.cartId, editingItemPrice.product.wholesalePrice!)}
                            className="w-full p-4 rounded-2xl border-2 border-blue-100 hover:border-blue-200 transition-all flex flex-col items-center gap-1 bg-blue-50/50 hover:bg-blue-50 group"
                        >
                            <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Precio Mayorista</span>
                            <span className="text-xl font-black text-blue-700 tracking-tighter">{formatCurrency(editingItemPrice.product.wholesalePrice!)}</span>
                        </button>
                      )}

                      {APP_CONFIG.allowManualPriceEdit && (
                        <div className="pt-2">
                             <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Precio Libre</label>
                             <div className="relative">
                                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-slate-300">$</span>
                                <input 
                                    type="number"
                                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 pl-8 pr-16 text-lg font-black text-slate-900 outline-none focus:border-pos-accent transition-all"
                                    value={customPriceValue}
                                    onChange={e => setCustomPriceValue(e.target.value)}
                                    onWheel={(e) => e.currentTarget.blur()}
                                />
                                <button 
                                    onClick={() => handleApplyPrice(editingItemPrice.item.cartId, Number(customPriceValue))}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 bg-pos-accent text-white rounded-xl text-[10px] font-black hover:bg-pos-accent/90 transition-all"
                                >
                                    APLICAR
                                </button>
                             </div>
                             <p className="text-[9px] font-bold text-slate-400 mt-1 ml-1 uppercase tracking-widest">Costo Base: {formatCurrency(editingItemPrice.product.cost)}</p>
                        </div>
                      )}

                      <button 
                        onClick={() => setEditingItemPrice(null)}
                        className="w-full py-4 text-slate-400 hover:text-slate-600 font-black text-xs tracking-widest uppercase mt-2"
                      >
                        CANCELAR
                      </button>
                  </div>
              </div>
          </div>
      )}

      {isMovementModalOpen && (
          <div className="absolute inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-300">
              <div className="bg-white border border-slate-100 rounded-[2.5rem] w-full max-w-md shadow-2xl p-8 animate-in zoom-in-95">
                  <div className="flex justify-between items-center mb-8">
                      <div className="flex flex-col">
                        <h3 className="text-2xl font-black text-slate-900 tracking-tight">Caja</h3>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Movimiento de Efectivo</span>
                      </div>
                      <button 
                        onClick={() => setIsMovementModalOpen(false)}
                        className="p-3 bg-slate-50 text-slate-400 hover:text-slate-600 rounded-2xl transition-colors"
                      >
                        <X size={24} />
                      </button>
                  </div>
                  
                  <form onSubmit={handleSaveMovement} className="space-y-6">
                      <div className="grid grid-cols-2 gap-4">
                          <button 
                             type="button"
                             onClick={() => setMovementType('in')}
                             className={`p-5 rounded-3xl border-2 font-black flex flex-col items-center gap-2 transition-all group ${movementType === 'in' ? 'border-emerald-500 bg-emerald-50 text-emerald-600 shadow-xl shadow-emerald-500/10' : 'border-slate-100 bg-slate-50 text-slate-400 hover:bg-slate-100'}`}
                          >
                              <ArrowUpRight size={28} className={movementType === 'in' ? 'animate-bounce' : ''} />
                              <span className="text-xs tracking-widest uppercase">ENTRADA</span>
                          </button>
                          <button 
                             type="button"
                             onClick={() => setMovementType('out')}
                             className={`p-5 rounded-3xl border-2 font-black flex flex-col items-center gap-2 transition-all group ${movementType === 'out' ? 'border-red-500 bg-red-50 text-red-600 shadow-xl shadow-red-500/10' : 'border-slate-100 bg-slate-50 text-slate-400 hover:bg-slate-100'}`}
                          >
                              <ArrowDownRight size={28} className={movementType === 'out' ? 'animate-bounce' : ''} />
                              <span className="text-xs tracking-widest uppercase">SALIDA</span>
                          </button>
                      </div>

                      <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Monto del Movimiento</label>
                          <div className="relative">
                            <span className="absolute left-5 top-1/2 -translate-y-1/2 font-black text-2xl text-slate-300">$</span>
                            <input 
                                ref={movementInputRef}
                                type="text"
                                inputMode="numeric"
                                className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-5 pl-12 pr-6 text-3xl font-black text-slate-900 outline-none focus:border-pos-accent focus:ring-4 focus:ring-pos-accent/10 transition-all tabular-nums"
                                placeholder="0"
                                value={formatInputNumber(movementAmount)}
                                onChange={e => setMovementAmount(e.target.value.replace(/\D/g, ''))}
                                autoFocus
                            />
                          </div>
                      </div>

                      <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Motivo / Descripción</label>
                          <input 
                              type="text"
                              className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-5 text-slate-900 font-bold outline-none focus:border-pos-accent transition-all placeholder:text-slate-300"
                              placeholder="Ej: Pago de flete, Compra de insumos..."
                              value={movementReason}
                              onChange={e => setMovementReason(e.target.value)}
                          />
                      </div>

                      <button 
                        type="submit" 
                        disabled={isSubmittingMovement}
                        className={`w-full py-6 font-black text-xl rounded-3xl transition-all shadow-2xl active:scale-95 tracking-tight mt-4 flex items-center justify-center gap-3 ${isSubmittingMovement ? 'bg-slate-400 cursor-not-allowed shadow-none' : 'bg-pos-accent hover:bg-pos-accent/90 text-white shadow-pos-accent/40'}`}
                      >
                          {isSubmittingMovement ? (
                              <>
                                  <Loader2 className="animate-spin" size={24} />
                                  PROCESANDO...
                              </>
                          ) : (
                              <>
                                  <CheckCircle size={24} />
                                  REGISTRAR MOVIMIENTO
                              </>
                          )}
                      </button>
                  </form>
              </div>
          </div>
      )}

      {pendingWeighableProduct && (
          <WeightModal 
              product={pendingWeighableProduct}
              onConfirm={(weight) => finalizeAddToCart(pendingWeighableProduct, weight, (pendingWeighableProduct as any)._forcedWholesale)}
              onCancel={() => setPendingWeighableProduct(null)}
          />
      )}

      {pendingPriceSelect && (
          <div className="absolute inset-0 z-[70] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300">
              <div className="bg-white rounded-[2.5rem] shadow-2xl p-8 w-full max-w-sm animate-in zoom-in-95 border border-slate-100">
                  <div className="flex flex-col items-center text-center mb-8">
                      <div className="p-5 bg-pos-accent/10 text-pos-accent rounded-3xl mb-4">
                          <Tag size={32} strokeWidth={2.5} />
                      </div>
                      <h3 className="font-black text-2xl text-slate-900 tracking-tight">Opciones de Venta</h3>
                      <p className="text-sm text-slate-500 font-medium mt-2 leading-relaxed px-2">
                          ¿Cómo deseas agregar <span className="text-slate-900 font-bold">"{pendingPriceSelect.name}"</span>?
                      </p>
                  </div>
                  
                  <div className="space-y-3">
                      <button 
                         onClick={() => handlePriceSelect(pendingPriceSelect, 'normal')}
                         className="w-full p-6 rounded-2xl border-2 border-slate-100 hover:border-pos-accent transition-all flex flex-col items-center gap-1 bg-slate-50 hover:bg-white group"
                      >
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Precio Normal</span>
                          <span className="text-2xl font-black text-slate-700 tracking-tighter">{formatCurrency(pendingPriceSelect.price)}</span>
                      </button>

                      <button 
                         onClick={() => handlePriceSelect(pendingPriceSelect, 'wholesale')}
                         className="w-full p-6 rounded-2xl border-2 border-blue-100 hover:border-blue-500 transition-all flex flex-col items-center gap-1 bg-blue-50/50 hover:bg-blue-50 group"
                      >
                          <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Precio Mayorista</span>
                          <span className="text-2xl font-black text-blue-700 tracking-tighter">{formatCurrency(pendingPriceSelect.wholesalePrice!)}</span>
                      </button>

                      <button 
                        onClick={() => setPendingPriceSelect(null)}
                        className="w-full py-4 text-slate-400 hover:text-slate-600 font-black text-xs tracking-widest uppercase mt-4"
                      >
                        CANCELAR
                      </button>
                  </div>
              </div>
          </div>
      )}

      {isCheckoutOpen && (
        <CheckoutModal 
            total={cartTotals.finalTotal} 
            onClose={() => setIsCheckoutOpen(false)}
            onConfirm={handleCheckoutComplete}
        />
      )}

      {editingItemPrice && (
          <div className="absolute inset-0 z-[70] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300">
              <div className="bg-white rounded-[2.5rem] shadow-2xl p-8 w-full max-w-sm animate-in zoom-in-95 border border-slate-100">
                  <div className="flex flex-col items-center text-center mb-8">
                      <div className="p-5 bg-pos-accent/10 text-pos-accent rounded-3xl mb-4">
                          <Tag size={32} strokeWidth={2.5} />
                      </div>
                      <h3 className="font-black text-2xl text-slate-900 tracking-tight">Opciones de Precio</h3>
                      <p className="text-sm text-slate-500 font-medium mt-2 leading-relaxed px-2">
                          Selecciona el precio para <span className="text-slate-900 font-bold">"{editingItemPrice.item.name}"</span>
                      </p>
                  </div>
                  
                  <div className="space-y-3">
                      <button 
                         onClick={() => handleApplyPrice(editingItemPrice.item.cartId, editingItemPrice.product.price)}
                         className="w-full p-4 rounded-2xl border-2 border-slate-100 hover:border-slate-200 transition-all flex flex-col items-center gap-1 bg-slate-50 hover:bg-white group"
                      >
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Precio Normal</span>
                          <span className="text-xl font-black text-slate-700 tracking-tighter">{formatCurrency(editingItemPrice.product.price)}</span>
                      </button>

                      {editingItemPrice.product.wholesalePrice !== undefined && editingItemPrice.product.wholesalePrice > 0 && (
                        <button 
                            onClick={() => handleApplyPrice(editingItemPrice.item.cartId, editingItemPrice.product.wholesalePrice!)}
                            className="w-full p-4 rounded-2xl border-2 border-blue-100 hover:border-blue-200 transition-all flex flex-col items-center gap-1 bg-blue-50/50 hover:bg-blue-50 group"
                        >
                            <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Precio Mayorista</span>
                            <span className="text-xl font-black text-blue-700 tracking-tighter">{formatCurrency(editingItemPrice.product.wholesalePrice!)}</span>
                        </button>
                      )}

                      {APP_CONFIG.allowManualPriceEdit && (
                        <div className="pt-2">
                             <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Precio Libre</label>
                             <div className="relative">
                                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-slate-300">$</span>
                                <input 
                                    type="number"
                                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 pl-8 pr-16 text-lg font-black text-slate-900 outline-none focus:border-pos-accent transition-all"
                                    value={customPriceValue}
                                    onChange={e => setCustomPriceValue(e.target.value)}
                                    onWheel={(e) => e.currentTarget.blur()}
                                />
                                <button 
                                    onClick={() => handleApplyPrice(editingItemPrice.item.cartId, Number(customPriceValue))}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 bg-pos-accent text-white rounded-xl text-[10px] font-black hover:bg-pos-accent/90 transition-all"
                                >
                                    APLICAR
                                </button>
                             </div>
                             <p className="text-[9px] font-bold text-slate-400 mt-1 ml-1 uppercase tracking-widest">Costo Base: {formatCurrency(editingItemPrice.product.cost)}</p>
                        </div>
                      )}

                      <button 
                        onClick={() => setEditingItemPrice(null)}
                        className="w-full py-4 text-slate-400 hover:text-slate-600 font-black text-xs tracking-widest uppercase mt-2"
                      >
                        CANCELAR
                      </button>
                  </div>
              </div>
          </div>
      )}

      {priceConflict && (
          <div className="absolute inset-0 z-[60] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-300">
              <div className="bg-white rounded-[2.5rem] shadow-2xl p-8 w-full max-w-sm animate-in zoom-in-95 border border-slate-100">
                  <div className="flex flex-col items-center text-center mb-8">
                      <div className="p-5 bg-amber-50 text-amber-500 rounded-3xl mb-4">
                          <Tag size={32} strokeWidth={2.5} />
                      </div>
                      <h3 className="font-black text-2xl text-slate-900 tracking-tight">Cambio de Precio</h3>
                      <p className="text-sm text-slate-500 font-medium mt-2 leading-relaxed px-2">
                          El producto <span className="text-slate-900 font-bold">"{priceConflict.product.name}"</span> ya está en el carrito con un precio diferente.
                      </p>
                  </div>
                  
                  <div className="space-y-4">
                      <button 
                         onClick={() => handlePriceChoice(false)}
                         className="w-full p-4 rounded-2xl border-2 border-slate-100 hover:border-slate-200 transition-all flex flex-col items-center gap-1 group"
                      >
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Mantener actual</span>
                          <span className="text-xl font-black text-slate-700 tracking-tighter">{formatCurrency(priceConflict.currentPrice)}</span>
                      </button>

                      <button 
                         onClick={() => handlePriceChoice(true)}
                         className="w-full p-6 rounded-[2rem] bg-pos-accent text-white shadow-xl shadow-pos-accent/30 hover:scale-105 active:scale-95 transition-all flex flex-col items-center gap-1"
                      >
                          <span className="text-[10px] font-black text-pos-accent-light opacity-80 uppercase tracking-widest">Actualizar al nuevo</span>
                          <span className="text-3xl font-black tracking-tighter">{formatCurrency(priceConflict.newPrice)}</span>
                      </button>

                      <button 
                        onClick={() => setPriceConflict(null)}
                        className="w-full py-4 text-slate-400 hover:text-slate-600 font-black text-xs tracking-widest uppercase"
                      >
                        CANCELAR
                      </button>
                  </div>
              </div>
          </div>
      )}

      {isPriceCheckerOpen && (
          <div className="absolute inset-0 z-50 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-2 md:p-4 animate-in fade-in duration-300">
              <div className="bg-white border border-slate-100 rounded-3xl md:rounded-[3rem] w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] md:max-h-[90vh] animate-in zoom-in-95">
                  <div className="bg-slate-50/50 p-4 md:p-6 flex justify-between items-center border-b border-slate-100 shrink-0">
                      <div className="flex flex-col">
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                            <div className="p-2 bg-pos-accent text-white rounded-xl shadow-lg shadow-pos-accent/20">
                                <ScanBarcode size={24} strokeWidth={2.5} />
                            </div>
                            Verificador de Precios
                        </h2>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mt-1 ml-12">Consulta rápida de productos</span>
                      </div>
                      <button 
                         onClick={() => {
                             setIsPriceCheckerOpen(false);
                             setQuoteSearchTerm('');
                             setSelectedQuoteItem(null);
                         }}
                         className="p-3 bg-white text-slate-400 hover:text-slate-600 rounded-2xl shadow-sm border border-slate-100 transition-all hover:scale-110 active:scale-90"
                      >
                          <X size={24} />
                      </button>
                  </div>
                  
                  <div className="p-6 flex flex-col items-center flex-1 overflow-hidden bg-white">
                      {!selectedQuoteItem ? (
                        <>
                            <div className="w-full max-w-xl text-center mb-6">
                                <p className="text-slate-400 font-bold text-sm leading-relaxed">Escanea un código de barras o busca por nombre para consultar precio y stock actual.</p>
                            </div>
                            
                            <form onSubmit={handleQuoteSubmit} className="w-full relative max-w-xl mb-6 shrink-0 group">
                                <div className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-pos-accent transition-colors">
                                    <Search size={24} strokeWidth={3} />
                                </div>
                                <input 
                                    ref={quoteInputRef}
                                    type="text"
                                    value={quoteSearchTerm}
                                    onChange={e => setQuoteSearchTerm(e.target.value)}
                                    placeholder="Escanear o buscar producto..."
                                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 pl-14 pr-6 text-xl font-black text-slate-900 focus:border-pos-accent focus:ring-8 focus:ring-pos-accent/5 outline-none shadow-inner transition-all placeholder:text-slate-200"
                                    autoFocus
                                />
                            </form>

                            <div className="w-full flex-1 overflow-y-auto custom-scrollbar bg-slate-50/50 rounded-[2.5rem] border-2 border-dashed border-slate-100 p-4">
                                {quoteResults.length > 0 ? (
                                    <div className="grid grid-cols-1 gap-3">
                                        {quoteResults.map((p, index) => {
                                            const { price: quotePrice, original: quoteOriginal } = getProductPrice(p, false);
                                            
                                            return (
                                            <div 
                                                key={p.id}
                                                onClick={() => setSelectedQuoteItem(p)}
                                                onMouseEnter={() => startHoverTimer(p)}
                                                onMouseLeave={clearHoverTimer}
                                                style={{ animationDelay: `${index * 50}ms` }}
                                                className="bg-white p-3 md:p-4 rounded-2xl flex justify-between items-center cursor-pointer hover:border-pos-accent border-2 border-transparent transition-all shadow-sm hover:shadow-xl hover:-translate-y-1 group animate-in fade-in slide-in-from-bottom-4 gap-2 relative select-none touch-callout-none"
                                            >
                                                <div className="flex items-center gap-3 md:gap-5 min-w-0">
                                                    <div className="w-12 h-12 md:w-16 md:h-16 shrink-0 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-300 group-hover:bg-pos-accent/10 group-hover:text-pos-accent transition-colors">
                                                        <Box size={24} className="md:w-8 md:h-8" strokeWidth={1.5} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="font-black text-slate-900 text-base md:text-xl tracking-tight flex items-center gap-2 md:gap-3 truncate">
                                                            <span className="truncate">{p.name}</span>
                                                            {quoteOriginal && (
                                                                <span className="shrink-0 bg-pink-50 text-pink-500 text-[9px] md:text-[10px] px-1.5 md:px-2 py-0.5 md:py-1 rounded-lg font-black tracking-widest uppercase border border-pink-100">OFERTA</span>
                                                            )}
                                                        </div>
                                                        <div className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-widest mt-0.5 md:mt-1 truncate">
                                                            {p.barcode || 'SIN CÓDIGO'} • {p.category}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="text-right shrink-0">
                                                    {quoteOriginal && (
                                                        <div className="text-xs md:text-sm text-slate-400 line-through font-bold mb-[-2px] md:mb-[-4px]">{formatCurrency(quoteOriginal)}</div>
                                                    )}
                                                    <div className={`font-black text-xl md:text-3xl tracking-tighter ${quoteOriginal ? 'text-pink-500' : 'text-pos-accent'}`}>
                                                        {formatCurrency(quotePrice)}
                                                    </div>
                                                    <div className="flex items-center justify-end gap-1.5 mt-0.5 md:mt-1">
                                                        <div className={`w-1.5 h-1.5 md:w-2 md:h-2 rounded-full ${p.stock <= 0 ? 'bg-red-500' : 'bg-emerald-500'}`}></div>
                                                        <span className="text-[9px] md:text-[10px] font-black text-slate-400 uppercase tracking-widest">STOCK: {p.stock}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        )})}
                                    </div>
                                ) : (
                                    <div className="h-full flex flex-col items-center justify-center text-slate-200 py-20">
                                        <div className="relative mb-6">
                                            <div className="absolute inset-0 bg-slate-100 rounded-full blur-3xl scale-150"></div>
                                            <Search size={80} strokeWidth={1} className="relative opacity-30" />
                                        </div>
                                        <p className="font-black text-xl text-slate-300 tracking-tight">Esperando búsqueda...</p>
                                    </div>
                                )}
                            </div>
                        </>
                      ) : (
                        <div className="w-full h-full flex flex-col animate-in fade-in duration-500">
                            <button 
                                onClick={() => setSelectedQuoteItem(null)}
                                className="mb-4 flex items-center gap-3 text-slate-400 hover:text-pos-accent font-black text-xs tracking-widest uppercase transition-all hover:-translate-x-2"
                            >
                                <div className="p-2 bg-slate-100 rounded-xl group-hover:bg-pos-accent/10">
                                    <ArrowLeft size={16} strokeWidth={3} />
                                </div>
                                Volver a la lista
                            </button>

                            <div className="flex-1 flex flex-col items-center justify-center bg-slate-50/50 rounded-[2rem] p-6 border-2 border-slate-100 shadow-inner relative overflow-hidden">
                                   <div className="absolute top-0 right-0 p-6 opacity-[0.03] pointer-events-none">
                                       <ScanBarcode size={200} strokeWidth={1} />
                                   </div>
                                   
                                   {(() => {
                                       const { price: quotePrice, original: quoteOriginal } = getProductPrice(selectedQuoteItem, false);
                                       
                                       return (
                                       <div className="text-center w-full max-w-2xl relative z-10">
                                           <div className="flex items-center justify-center gap-3 mb-4">
                                               <div className="px-3 py-1 rounded-lg bg-slate-200 text-[9px] font-black text-slate-600 uppercase tracking-[0.2em]">
                                                   {selectedQuoteItem.category || 'GENERAL'}
                                               </div>
                                               {quoteOriginal && (
                                                   <div className="px-3 py-1 rounded-lg bg-pink-500 text-white text-[9px] font-black uppercase tracking-[0.2em] shadow-lg shadow-pink-500/30 animate-pulse">
                                                       ¡PROMOCIÓN ACTIVA!
                                                   </div>
                                               )}
                                           </div>
                                                            <h3 className="text-xl md:text-3xl font-black text-slate-900 mb-3 md:mb-4 tracking-tight leading-[1.1] line-clamp-3">{selectedQuoteItem.name}</h3>
                                           
                                           <div className="flex flex-col items-center justify-center mb-6 md:mb-8">
                                               {quoteOriginal && (
                                                   <span className="text-lg md:text-xl text-slate-300 line-through font-black mb-[-4px] tracking-tighter">
                                                       {formatCurrency(quoteOriginal)}
                                                   </span>
                                               )}
                                               <div className="flex items-baseline gap-2 md:gap-3">
                                                   <span className={`text-5xl md:text-7xl font-black tracking-tighter leading-none tabular-nums ${quoteOriginal ? 'text-pink-500' : 'text-pos-accent'} drop-shadow-sm`}>
                                                       {formatCurrency(quotePrice)}
                                                   </span>
                                                   <span className="text-xl md:text-2xl text-slate-300 font-black tracking-tight">/ {selectedQuoteItem.unit}</span>
                                               </div>
                                           </div>

                                           <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
                                               <div className="bg-white p-4 md:p-6 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 group hover:scale-105 transition-transform">
                                                   <div className="text-slate-400 text-[9px] font-black uppercase tracking-widest mb-1">Stock Disponible</div>
                                                   <div className={`text-3xl md:text-4xl font-black tracking-tighter tabular-nums ${selectedQuoteItem.stock <= (selectedQuoteItem.min_stock || 1) ? 'text-red-500' : 'text-emerald-500'}`}>
                                                       {selectedQuoteItem.stock}
                                                   </div>
                                                   <div className="text-[9px] font-bold text-slate-300 uppercase mt-1">MIN: {selectedQuoteItem.min_stock || 1} • {selectedQuoteItem.unit}S EN TIENDA</div>
                                               </div>
                                               <div className="bg-white p-4 md:p-6 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 group hover:scale-105 transition-transform overflow-hidden">
                                                   <div className="text-slate-400 text-[9px] font-black uppercase tracking-widest mb-1">Código de Barras</div>
                                                   <div className="text-xl md:text-2xl font-black text-slate-800 tracking-tight font-mono truncate">
                                                       {selectedQuoteItem.barcode || '---'}
                                                   </div>
                                                   <div className="text-[9px] font-bold text-slate-300 uppercase mt-1">IDENTIFICADOR ÚNICO</div>
                                               </div>
                                           </div>
                                       </div>
                                   );
                               })()}
                            </div>
                        </div>
                      )}
                  </div>
                  
                  <div className="bg-slate-900 p-6 text-center shrink-0">
                      <p className="text-slate-400 font-black text-xs tracking-[0.2em] uppercase">
                        Presiona <span className="text-white bg-white/10 px-2 py-1 rounded-lg mx-1">ESC</span> para cerrar y volver a la venta
                      </p>
                  </div>
              </div>
          </div>
      )}

      {isPromoListOpen && (
          <div className="absolute inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-300">
              <div className="bg-white rounded-[2.5rem] w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh] animate-in zoom-in-95 border border-slate-100">
                  <div className="bg-pink-600 p-8 flex justify-between items-center text-white shadow-lg relative z-10">
                      <div className="flex flex-col">
                        <h2 className="text-2xl font-black flex items-center gap-3 tracking-tight">
                            <Tag size={32} strokeWidth={2.5} />
                            Promociones Activas
                        </h2>
                        <span className="text-[10px] font-black text-pink-200 uppercase tracking-widest mt-1 ml-11">Ofertas y descuentos vigentes</span>
                      </div>
                      <button 
                        onClick={() => setIsPromoListOpen(false)} 
                        className="p-3 bg-white/10 hover:bg-white/20 rounded-2xl transition-all hover:scale-110 active:scale-90"
                      >
                        <X size={24} strokeWidth={3} />
                      </button>
                  </div>
                  <div className="p-6 bg-slate-50 overflow-y-auto flex-1 space-y-4 custom-scrollbar">
                      {promotions.filter(p => p.isActive).length === 0 ? (
                          <div className="text-center py-20 text-slate-300">
                              <div className="relative mb-6 flex justify-center">
                                  <div className="absolute inset-0 bg-slate-100 rounded-full blur-3xl scale-150"></div>
                                  <Tag size={80} strokeWidth={1} className="relative opacity-20" />
                              </div>
                              <p className="font-black text-xl tracking-tight">No hay promociones activas</p>
                              <p className="text-xs font-bold uppercase tracking-widest mt-2">Vuelve más tarde para ver ofertas</p>
                          </div>
                      ) : (
                          promotions.filter(p => p.isActive).map((promo, index) => (
                              <div 
                                key={promo.id} 
                                style={{ animationDelay: `${index * 50}ms` }}
                                className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4 hover:shadow-xl hover:-translate-y-1 transition-all group animate-in fade-in slide-in-from-bottom-4"
                              >
                                  <div className="flex justify-between items-start">
                                      <div className="flex flex-col">
                                        <h3 className="font-black text-slate-900 text-xl tracking-tight leading-tight">{promo.name}</h3>
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Vigente hasta agotar stock</span>
                                      </div>
                                      <div className="bg-pink-500 text-white px-4 py-2 rounded-2xl text-sm font-black tracking-tighter shadow-lg shadow-pink-500/20 group-hover:scale-110 transition-transform">
                                          {promo.type === 'percentage' ? `${promo.value}% OFF` : `-${formatCurrency(promo.value)}`}
                                      </div>
                                  </div>
                                  <div className="flex items-center gap-2 pt-4 border-t border-slate-50">
                                      <div className="p-1.5 bg-slate-50 text-slate-400 rounded-lg">
                                        <Box size={14} />
                                      </div>
                                      <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                                          APLICA A: <span className="text-pos-accent">{promo.targetIds.length} {promo.targetType === 'category' ? 'CATEGORÍA(S)' : 'PRODUCTO(S)'}</span>
                                      </span>
                                  </div>
                              </div>
                          ))
                      )}
                  </div>
                  <div className="p-6 bg-white border-t border-slate-100 text-center">
                      <button 
                        onClick={() => setIsPromoListOpen(false)}
                        className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black text-sm tracking-widest uppercase hover:bg-slate-800 transition-colors"
                      >
                        ENTENDIDO
                      </button>
                  </div>
              </div>
          </div>
      )}

      {showShiftModal && (
          <CashShiftModal 
              mode={showShiftModal}
              onClose={() => setShowShiftModal(null)}
              onSuccess={async () => {
                  setShowShiftModal(null);
                  if (user) {
                    const shift = await StorageService.getActiveShift(user.id);
                    setActiveShift(shift);
                  }
                  focusInput();
              }}
          />
      )}

      {/* MOBILE CAMERA SCANNER MODAL */}
      <BarcodeScannerModal
          isOpen={isCameraScannerOpen}
          onClose={() => {
              setIsCameraScannerOpen(false);
              focusInput();
          }}
          onScan={handleBarcodeScanned}
      />

    </div>
  );
};

export default POS;
