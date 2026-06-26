
import { supabase } from '../supabaseClient';
import { Product, Sale, CartItem, Promotion, CashShift, CashMovement, AppConfig, PaymentMethodType, SoftwareClient, SoftwarePayment } from '../types';
import { APP_CONFIG } from '../constants';

// --- IN-MEMORY CACHE ---
let productsCache: Product[] | null = null;
let categoriesCache: string[] | null = null;

const CACHE_KEY = 'nexus_inventory_cache';
const CACHE_EXPIRATION = 60 * 60 * 1000; // 1 hour

// --- HELPER: RECURSIVE FETCHING (BYPASS 1000 LIMIT) ---
const fetchAllRows = async (table: string, orderBy: string = 'id', ascending: boolean = true, filters?: (query: any) => any) => {
    let allData: any[] = [];
    let from = 0;
    const step = 1000;
    let hasMore = true;
    let safetyCounter = 0;

    while (hasMore && safetyCounter < 100) { // Aumentado a 100 para permitir hasta 100k filas
        const to = from + step - 1;
        
        let query = supabase
            .from(table)
            .select('*')
            .order(orderBy, { ascending })
            .range(from, to);

        if (filters) {
            query = filters(query);
        }

        const { data, error } = await query;

        if (error) {
            console.error(`Error fetching batches from ${table}:`, error);
            return allData; 
        }

        if (data && data.length > 0) {
            allData = [...allData, ...data];
            if (data.length < step) {
                hasMore = false;
            } else {
                from += step;
            }
        } else {
            hasMore = false;
        }
        safetyCounter++;
    }
    
    return allData;
};

// --- MAPPERS ---
// ... (Product, Sale, Shift mappers remain the same) ...
const mapProductFromDB = (p: any): Product => ({
  id: p.id,
  barcode: p.barcode || '',
  name: p.name,
  price: Number(p.price),
  cost: Number(p.cost),
  wholesalePrice: Number(p.wholesale_price),
  stock: Number(p.stock),
  unit: p.unit,
  taxRate: Number(p.tax_rate),
  isWeighable: p.is_weighable,
  category: p.category,
  min_stock: Number(p.min_stock ?? 0),
  is_sellable: p.is_sellable ?? true,
  type: p.type,
  comboItems: p.combo_items,
});

const mapProductToDB = (p: Product) => ({
  id: p.id,
  barcode: p.barcode,
  name: p.name,
  price: p.price || 0,
  cost: p.cost || 0,
  wholesale_price: p.wholesalePrice || 0,
  stock: p.stock || 0,
  unit: p.unit,
  tax_rate: p.taxRate || 0,
  is_weighable: p.isWeighable || false,
  category: p.category,
  min_stock: p.min_stock || 0,
  is_sellable: p.is_sellable ?? true,
  type: p.type,
  combo_items: p.comboItems || [],
});

const mapSaleFromDB = (s: any): Sale => ({
  id: s.id,
  dailyId: s.daily_id, // Mapping new column
  userId: s.user_id,
  userName: s.user_name,
  timestamp: Number(s.timestamp),
  items: s.items,
  subtotal: Number(s.subtotal),
  taxTotal: Number(s.tax_total),
  discountTotal: Number(s.discount_total),
  total: Number(s.total),
  paymentDetails: s.payment_details,
  transactionCodes: s.transaction_codes || {},
  isWholesale: s.is_wholesale,
  change: Number(s.change || 0),
  status: s.status,
});

const mapSaleToDB = (s: Sale) => ({
  id: s.id,
  // daily_id is handled by DB trigger
  user_id: s.userId,
  user_name: s.userName,
  timestamp: s.timestamp,
  items: s.items,
  subtotal: s.subtotal,
  tax_total: s.taxTotal,
  discount_total: s.discountTotal,
  total: s.total,
  payment_details: s.paymentDetails,
  transaction_codes: s.transactionCodes || {},
  is_wholesale: s.isWholesale,
  change: s.change || 0,
  status: s.status,
});

const mapShiftFromDB = (s: any): CashShift => ({
  id: s.id,
  userId: s.user_id,
  userName: s.profiles?.name || 'Usuario', // Use profiles join
  startTime: Number(s.start_time),
  endTime: s.end_time ? Number(s.end_time) : undefined,
  initialBase: Number(s.initial_base),
  expectedFinalCash: Number(s.expected_final_cash),
  actualFinalCash: Number(s.actual_final_cash),
  nextShiftBase: Number(s.next_shift_base),
  withdrawnAmount: Number(s.withdrawn_amount),
  difference: Number(s.difference),
  totalSales: Number(s.total_sales),
  status: s.status,
  totalCashIn: Number(s.total_cash_in || 0),
  totalCashOut: Number(s.total_cash_out || 0),
  isEdited: s.is_edited,
  editedBy: s.edited_by,
  editedAt: s.edited_at ? Number(s.edited_at) : undefined,
});

const mapShiftToDB = (s: CashShift) => ({
  id: s.id,
  user_id: s.userId,
  // user_name column removed to avoid PGRST204 error
  start_time: s.startTime,
  end_time: s.endTime,
  initial_base: s.initialBase,
  expected_final_cash: s.expectedFinalCash,
  actual_final_cash: s.actualFinalCash,
  next_shift_base: s.nextShiftBase,
  withdrawn_amount: s.withdrawnAmount,
  difference: s.difference,
  total_sales: s.totalSales,
  status: s.status,
  total_cash_in: s.totalCashIn,
  total_cash_out: s.totalCashOut,
  is_edited: s.isEdited,
  edited_by: s.editedBy,
  edited_at: s.editedAt,
});

const mapPromoFromDB = (p: any): Promotion => ({
  id: p.id,
  name: p.name,
  type: p.type,
  value: Number(p.value),
  targetType: p.target_type,
  targetIds: p.target_ids,
  isActive: p.is_active,
});

const mapPromoToDB = (p: Promotion) => ({
  id: p.id,
  name: p.name,
  type: p.type,
  value: p.value,
  target_type: p.targetType,
  target_ids: p.targetIds,
  is_active: p.isActive,
});

const mapSoftwareClientFromDB = (c: any): SoftwareClient => ({
  id: c.id,
  company_name: c.company_name,
  owner_name: c.owner_name,
  whatsapp: c.whatsapp,
  start_date: c.start_date,
  payment_type: c.payment_type,
  fee_amount: Number(c.fee_amount),
  payment_day: c.payment_day,
  db_annual_fee: Number(c.db_annual_fee || 0),
  status: c.status,
  logo_url: c.logo_url,
  created_at: c.created_at,
});

const mapMovementFromDB = (m: any): CashMovement => ({
  id: m.id,
  type: m.type,
  amount: Number(m.amount),
  reason: m.reason,
  timestamp: Number(m.timestamp),
  userId: m.user_id,
  shiftId: m.shift_id,
  userName: m.profiles?.name || 'Sistema',
  paymentMethod: m.payment_method || 'Efectivo'
});

const mapMovementToDB = (m: CashMovement) => ({
  id: m.id,
  type: m.type,
  amount: m.amount,
  reason: m.reason,
  timestamp: m.timestamp,
  user_id: m.userId,
  shift_id: m.shiftId,
  payment_method: m.paymentMethod || 'Efectivo'
});


// --- SERVICE ---

export const StorageService = {
  
  // --- REALTIME SUBSCRIPTIONS ---
  subscribe: (table: string, callback: () => void) => {
      const channel = supabase
          .channel(`rt-${table}-${Math.random().toString(36).substring(7)}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: table }, (payload) => {
              console.log(`%c[Realtime: ${table}] ⚡ Evento recibido: ${payload.eventType}`, 'color: #10b981; font-weight: bold;', payload);
              // Si cambia la tabla productos, invalidamos la caché automáticamente (memoria y disco)
              if (table === 'products') {
                  productsCache = null;
                  categoriesCache = null;
                  localStorage.removeItem(CACHE_KEY);
              }
              callback();
          })
          .subscribe((status, err) => {
              if (status === 'SUBSCRIBED') {
                  console.log(`%c[Realtime: ${table}] ✅ Suscrito exitosamente`, 'color: #3b82f6; font-weight: bold;');
              } else if (status === 'CHANNEL_ERROR') {
                  console.error(`%c[Realtime: ${table}] ❌ Error en el canal de tiempo real`, 'color: #ef4444; font-weight: bold;', err);
                  console.warn(`[Realtime: ${table}] Asegúrese de habilitar las publicaciones de Realtime para la tabla '${table}' en el panel de Supabase: Base de datos -> Replication -> 'supabase_realtime' -> Source -> Seleccionar tablas.`);
              } else if (status === 'TIMED_OUT') {
                  console.warn(`[Realtime: ${table}] ⚠️ Tiempo de espera agotado al intentar conectar.`);
              } else {
                  console.log(`[Realtime: ${table}] Estado del canal cambiado a: ${status}`);
              }
          });
      return channel;
  },

  unsubscribe: (channel: any) => {
      supabase.removeChannel(channel);
  },

  // --- SETTINGS & LOGO (NEW) ---
  
  // Subir logo al bucket 'logos'
  uploadLogo: async (file: File): Promise<string | null> => {
      try {
          const fileExt = file.name.split('.').pop();
          const fileName = `store_logo_${Date.now()}.${fileExt}`;
          const filePath = `${fileName}`;

          const { error: uploadError } = await supabase.storage
              .from('logos')
              .upload(filePath, file);

          if (uploadError) {
              console.error('Error uploading logo:', uploadError);
              return null;
          }

          const { data } = supabase.storage.from('logos').getPublicUrl(filePath);
          return data.publicUrl;
      } catch (e) {
          console.error('Exception uploading logo:', e);
          return null;
      }
  },

  // Guardar configuración global en tabla 'app_settings'
  saveSettings: async (config: AppConfig) => {
      const dbConfig = {
          id: 'config', // Singleton row
          store_name: config.storeName,
          address: config.address,
          phone: config.phone,
          tax_rate: config.taxRateDefault,
          enable_tax: config.enableTaxCalculation,
          currency_symbol: config.currencySymbol,
          wholesale_password: config.wholesalePassword,
          refund_password: config.refundPassword,
          allow_cashier_inventory: config.allowCashierInventory,
          allow_manual_price_edit: config.allowManualPriceEdit,
          logo_url: config.logo,
          printer_config: config.printer,
          receipt_config: config.receipt,
          bg_type: config.bgType,
          bg_color: config.bgColor,
          bg_image: config.bgImage
      };

      try {
          localStorage.setItem('nexus_config', JSON.stringify(config));
      } catch (e) {
          console.error('Error writing to local nexus_config:', e);
      }

      const { error } = await supabase.from('app_settings').upsert(dbConfig);
      if (error) {
          console.error('Error saving settings to DB:', error);
          if (error.code === 'PGRST204') {
              throw new Error("La base de datos está desactualizada. Por favor, agregue la columna 'allow_manual_price_edit' a la tabla 'app_settings'.");
          }
          throw error;
      }
  },

  // Cargar configuración desde DB
  getSettings: async (): Promise<AppConfig | null> => {
      const { data, error } = await supabase.from('app_settings').select('*').eq('id', 'config').single();
      
      if (error || !data) return null;

      // Map DB to AppConfig
      return {
          storeName: data.store_name,
          address: data.address,
          phone: data.phone,
          taxRateDefault: Number(data.tax_rate),
          enableTaxCalculation: data.enable_tax,
          currencySymbol: data.currency_symbol || '$',
          wholesalePassword: data.wholesale_password,
          refundPassword: data.refund_password,
          allowCashierInventory: data.allow_cashier_inventory ?? false,
          allowManualPriceEdit: data.allow_manual_price_edit ?? false,
          logo: data.logo_url,
          printer: data.printer_config || APP_CONFIG.printer,
          receipt: data.receipt_config || APP_CONFIG.receipt,
          bgType: data.bg_type || 'color',
          bgColor: data.bg_color || '#f1f5f9',
          bgImage: data.bg_image || ''
      };
  },

  // --- PRODUCTS ---
  getProducts: async (forceRefresh = false): Promise<Product[]> => {
    // 1. Memory cache check
    if (productsCache && !forceRefresh) {
        return productsCache;
    }

    // 2. LocalStorage cache check (Egress Optimization)
    if (!forceRefresh) {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
            try {
                const { data, timestamp } = JSON.parse(cached);
                
                // If the cache contains Colombian products (Antioqueño, Medellín, etc. or old prices), discard it!
                const hasColombian = data && Array.isArray(data) && data.some((p: any) => 
                    p.name && (p.name.includes('Antioqueño') || p.name.includes('Medellín') || p.price > 1000)
                );
                
                if (hasColombian) {
                    localStorage.removeItem(CACHE_KEY);
                    localStorage.removeItem('nexus_local_products'); // clear local storage database as well
                } else {
                    const isExpired = Date.now() - timestamp > CACHE_EXPIRATION;
                    if (!isExpired) {
                        productsCache = data;
                        return data;
                    }
                }
            } catch (e) {
                console.warn("Inventory cache corrupted, ignoring...");
            }
        }
    }

    // 3. Fresh fetch
    const rawData = await fetchAllRows('products', 'name', true);
    productsCache = rawData.map(mapProductFromDB);

    // 4. Save to localStorage
    localStorage.setItem(CACHE_KEY, JSON.stringify({
        data: productsCache,
        timestamp: Date.now()
    }));

    return productsCache;
  },

  getProduct: async (id: string): Promise<Product | undefined> => {
      if (productsCache) {
          const found = productsCache.find(p => p.id === id);
          if (found) return found;
      }
      const { data, error } = await supabase.from('products').select('*').eq('id', id).single();
      if (error || !data) return undefined;
      return mapProductFromDB(data);
  },

  saveProduct: async (product: Product) => {
    const dbData = mapProductToDB(product);
    const { error } = await supabase.from('products').upsert(dbData);
    
    if (error) {
        console.error('Error saving product:', error);
        throw error;
    } else {
        if (productsCache) {
            const index = productsCache.findIndex(p => p.id === product.id);
            if (index >= 0) {
                productsCache[index] = product;
            } else {
                productsCache.push(product);
            }
        } else {
            productsCache = [product];
        }
        
        // Sync Disk Cache
        localStorage.setItem(CACHE_KEY, JSON.stringify({
            data: productsCache,
            timestamp: Date.now()
        }));
        
        categoriesCache = null;
    }
  },

  deleteProduct: async (id: string) => {
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (!error && productsCache) {
        productsCache = productsCache.filter(p => p.id !== id);
        
        // Sync Disk Cache
        localStorage.setItem(CACHE_KEY, JSON.stringify({
            data: productsCache,
            timestamp: Date.now()
        }));
        
        categoriesCache = null;
    }
  },

  // --- CATEGORIES ---
  getCategories: async (): Promise<string[]> => {
    if (categoriesCache) return categoriesCache;

    if (productsCache) {
        const cats = new Set<string>();
        cats.add('General');
        productsCache.forEach(p => {
            if(p.category) cats.add(p.category);
        });
        categoriesCache = Array.from(cats).sort();
        return categoriesCache;
    }

    const { data, error } = await supabase.from('products').select('category');
    if (error) return ['General'];
    
    const cats = new Set<string>();
    cats.add('General');
    data?.forEach((row: any) => {
        if(row.category) cats.add(row.category);
    });
    categoriesCache = Array.from(cats).sort();
    return categoriesCache;
  },

  addCategory: async (category: string) => {
      const stored = localStorage.getItem('nexus_categories_local');
      const cats = stored ? JSON.parse(stored) : [];
      if(!cats.includes(category)) {
          cats.push(category);
          localStorage.setItem('nexus_categories_local', JSON.stringify(cats));
      }
  },

  deleteCategory: async (category: string) => {
      const stored = localStorage.getItem('nexus_categories_local');
      if(stored) {
          const cats = JSON.parse(stored).filter((c: string) => c !== category);
          localStorage.setItem('nexus_categories_local', JSON.stringify(cats));
      }
  },

  renameCategory: async (oldName: string, newName: string) => {
      const trimmedOld = oldName.trim();
      const trimmedNew = newName.trim();
      if (!trimmedNew || trimmedOld === trimmedNew) return;

      // 1. Update in DB (Products table)
      const { error } = await supabase
          .from('products')
          .update({ category: trimmedNew })
          .eq('category', trimmedOld);
      
      if (error) {
          console.error("Error renaming category in DB", error);
          throw error;
      }

      // 2. Update local storage (for categories that might not be in any product yet)
      const stored = localStorage.getItem('nexus_categories_local');
      if (stored) {
          let cats = JSON.parse(stored);
          const hadIt = cats.includes(trimmedOld);
          if (hadIt) {
              cats = cats.map((c: string) => c === trimmedOld ? trimmedNew : c);
              // Ensure uniqueness
              cats = Array.from(new Set(cats));
              localStorage.setItem('nexus_categories_local', JSON.stringify(cats));
          }
      }

      // 3. Clear cache
      productsCache = null;
      categoriesCache = null;
      localStorage.removeItem(CACHE_KEY);
  },
  
  getAllCategoriesMerged: async (): Promise<string[]> => {
      const dbCats = await StorageService.getCategories();
      const stored = localStorage.getItem('nexus_categories_local');
      const localCats = stored ? JSON.parse(stored) : [];
      const combined = new Set([...dbCats, ...localCats]);
      return Array.from(combined).sort();
  },

  // --- PROMOTIONS ---
  getPromotions: async (): Promise<Promotion[]> => {
      const { data, error } = await supabase.from('promotions').select('*');
      if (error) return [];
      return data.map(mapPromoFromDB);
  },

  savePromotion: async (promo: Promotion) => {
      const { error } = await supabase.from('promotions').upsert(mapPromoToDB(promo));
      if (error) console.error('Error saving promo:', error);
  },

  deletePromotion: async (id: string) => {
      await supabase.from('promotions').delete().eq('id', id);
  },

  // --- SALES ---
  // AHORA FILTRA POR FECHA (Zona Horaria Colombia FORZADA)
  getSales: async (dateFilter?: string, rangeType: 'day' | 'week' | 'month' = 'day'): Promise<Sale[]> => {
    if (dateFilter) {
        let start: Date;
        let end: Date;

        if (rangeType === 'month') {
            // dateFilter is expected as YYYY-MM
            const [year, month] = dateFilter.split('-').map(Number);
            start = new Date(`${year}-${String(month).padStart(2, '0')}-01T00:00:00-05:00`);
            // Calcular último día del mes
            const lastDay = new Date(year, month, 0).getDate();
            end = new Date(`${year}-${String(month).padStart(2, '0')}-${lastDay}T23:59:59.999-05:00`);
        } else if (rangeType === 'week') {
            // dateFilter is a day within the week
            const d = new Date(`${dateFilter}T12:00:00-05:00`);
            const day = d.getDay(); // 0 (Sun) to 6 (Sat)
            // Ajustar a Lunes (1)
            const diff = d.getDate() - day + (day === 0 ? -6 : 1);
            start = new Date(d.setDate(diff));
            start.setHours(0, 0, 0, 0);
            
            end = new Date(start);
            end.setDate(start.getDate() + 6);
            end.setHours(23, 59, 59, 999);
        } else {
            // Default: Day
            start = new Date(`${dateFilter}T00:00:00-05:00`);
            end = new Date(`${dateFilter}T23:59:59.999-05:00`);
        }
        
        const rawData = await fetchAllRows('sales', 'timestamp', false, (q) => 
            q.gte('timestamp', start.getTime()).lte('timestamp', end.getTime())
        );
        return rawData.map(mapSaleFromDB);
    } else {
        const rawData = await fetchAllRows('sales', 'created_at', false);
        return rawData.slice(0, 1000).map(mapSaleFromDB); // Limit generic fetch to a reasonable amount if no filter
    }
  },

  searchSales: async (term: string): Promise<Sale[]> => {
      // Intenta buscar por ID de texto (UUID)
      const { data: byId } = await supabase.from('sales').select('*').ilike('id', `%${term}%`).limit(20);
      if (byId && byId.length > 0) return byId.map(mapSaleFromDB);
      
      // Si es un numero, busca por daily_id
      if (!isNaN(Number(term))) {
           const { data: byDaily } = await supabase.from('sales').select('*').eq('daily_id', Number(term)).limit(20);
           if (byDaily && byDaily.length > 0) return byDaily.map(mapSaleFromDB);
      }
      
      return [];
  },

  saveSale: async (sale: Sale): Promise<Sale | null> => {
    // 1. Verificar stock actual de forma fresca (bypass cache) para TODOS los productos,
    // incluyendo ingredientes de combos.
    const currentProducts = await StorageService.getProducts(true);

    if (!currentProducts || currentProducts.length === 0) {
        throw new Error("No se pudo verificar el stock. Intente de nuevo.");
    }

    // 2. Validar disponibilidad
    const updates = new Map<string, number>();
    
    // Función auxiliar para validar recursivamente (combos)
    const checkAvailability = (productId: string, qtyNeeded: number, availableProducts: Product[]) => {
    const prod = availableProducts.find(p => p.id === productId);
    if (!prod) {
        throw new Error(`Error en Combo: Uno de los productos que componen el item (ID: ${productId.slice(-6)}) ya no existe en el inventario. Por favor, edite el combo y remueva el producto inexistente.`);
    }

        if ((prod.type === 'combo' || prod.type === 'composite') && prod.comboItems) {
            prod.comboItems.forEach((child: any) => {
                checkAvailability(child.productId, child.quantity * qtyNeeded, availableProducts);
            });
        } else {
            const currentStock = updates.has(productId) ? updates.get(productId)! : prod.stock;
            if (currentStock < qtyNeeded) {
                throw new Error(`Stock insuficiente para: ${prod.name}. Disponible: ${currentStock}`);
            }
            updates.set(productId, currentStock - qtyNeeded);
        }
    };

    try {
        sale.items.forEach(item => {
            checkAvailability(item.id, item.quantity, currentProducts);
        });
    } catch (e: any) {
        throw e;
    }

    // 3. Si todo está OK, procedemos a guardar la venta
    const dbSale = mapSaleToDB(sale);
    const { data: insertedData, error: saleError } = await supabase.from('sales').insert(dbSale).select().single();
    
    if (saleError) {
        console.error("Error saving sale:", saleError);
        throw new Error("Error al guardar la venta en la base de datos.");
    }

    // 4. Actualizar stock en la base de datos
    for (const [id, newStock] of updates.entries()) {
        await supabase.from('products').update({ stock: newStock }).eq('id', id);
        
        // Update both memory and disk cache to keep them fresh
        if (productsCache) {
            const pIndex = productsCache.findIndex(p => p.id === id);
            if (pIndex !== -1) {
                productsCache[pIndex].stock = newStock;
            }
        }
    }

    // Persist optimized inventory to disk after all stock updates
    if (productsCache) {
        localStorage.setItem(CACHE_KEY, JSON.stringify({
            data: productsCache,
            timestamp: Date.now()
        }));
    }

    return mapSaleFromDB(insertedData);
  },

  deleteSale: async (id: string) => {
      const { error } = await supabase.from('sales').delete().eq('id', id);
      if (error) {
          console.error("Error deleting sale:", error);
          throw error;
      }
  },

  // --- REFUND LOGIC ---
  processItemRefund: async (saleId: string, cartId: string, qtyToRefund: number, refundType: 'restock' | 'waste', currentUserId: string, refundDetails?: Partial<Record<PaymentMethodType, number>>): Promise<number | null> => {
      const { data: saleData, error } = await supabase.from('sales').select('*').eq('id', saleId).single();
      if (error || !saleData) return null;
      
      const sale = mapSaleFromDB(saleData);
      const itemIndex = sale.items.findIndex(i => i.cartId === cartId);
      if (itemIndex === -1) return null;

      const item = sale.items[itemIndex];
      const currentRefunded = item.refundedQty || 0;
      
      if (currentRefunded + qtyToRefund > item.quantity) return null;

      // Calcular montos proporcionales a devolver de este item
      const unitSubtotal = item.subtotal / item.quantity;
      const unitTax = item.taxAmount / item.quantity;
      const unitDiscount = item.discountAmount / item.quantity;
      const unitTotal = item.total / item.quantity;

      const subtotalRefund = unitSubtotal * qtyToRefund;
      const taxRefund = unitTax * qtyToRefund;
      const discountRefund = unitDiscount * qtyToRefund;
      const refundAmount = unitTotal * qtyToRefund;

      // Actualizar el item en el arreglo
      sale.items[itemIndex].refundedQty = currentRefunded + qtyToRefund;
      if (refundType === 'waste') {
          const currentWaste = sale.items[itemIndex].wasteQty || 0;
          sale.items[itemIndex].wasteQty = currentWaste + qtyToRefund;
      }

      // NO ACTUALIZAMOS sale.total NI sale.paymentDetails AQUÍ.
      // Los movimientos de caja (out) ya compensan el saldo.
      // Si restáramos de la venta y también agregáramos un movimiento, el saldo se descuadraria doble.

      const allFullyRefunded = sale.items.every(i => (i.quantity - (i.refundedQty || 0)) <= 0);
      const anyRefunded = sale.items.some(i => (i.refundedQty || 0) > 0);
      
      if (allFullyRefunded) sale.status = 'fully_refunded';
      else if (anyRefunded) sale.status = 'partial_refund';

      // Guardar cambios en la venta
      await supabase.from('sales').update(mapSaleToDB(sale)).eq('id', saleId);

      // --- RESTOCK LOGIC ---
      if (refundType === 'restock') {
          const products = await StorageService.getProducts();
          const updates = new Map<string, number>();

          const prepareRestock = (productId: string, qtyToAdd: number) => {
              const product = products.find(p => p.id === productId);
              if (!product) return;

              if ((product.type === 'combo' || product.type === 'composite') && product.comboItems) {
                  product.comboItems.forEach(child => {
                      prepareRestock(child.productId, child.quantity * qtyToAdd);
                  });
              } else {
                  const current = updates.get(productId) || product.stock;
                  updates.set(productId, current + qtyToAdd);
              }
          };

          prepareRestock(item.id, qtyToRefund);

          for (const [id, newStock] of updates.entries()) {
              await supabase.from('products').update({ stock: newStock }).eq('id', id);
              if(productsCache) {
                  const p = productsCache.find(x => x.id === id);
                  if(p) p.stock = newStock;
              }
          }

          // Sync Disk Cache after restock
          if (productsCache) {
              localStorage.setItem(CACHE_KEY, JSON.stringify({
                  data: productsCache,
                  timestamp: Date.now()
              }));
          }
      }

      // --- CASH MOVEMENTS ---
      if (refundAmount > 0) {
          const activeShiftForRefund = await StorageService.getActiveShift(sale.userId);
          const currentActiveShift = await StorageService.getActiveShift(currentUserId);
          const targetShift = activeShiftForRefund || currentActiveShift;
          const targetUserId = activeShiftForRefund ? sale.userId : currentUserId;

          if (targetShift) {
              const movementsToRecord = refundDetails 
                  ? (Object.entries(refundDetails) as [PaymentMethodType, number][]).filter(([_, amt]) => amt > 0)
                  : [['Efectivo' as PaymentMethodType, refundAmount] as [PaymentMethodType, number]];

              for (const [method, amount] of movementsToRecord) {
                  await StorageService.saveMovement({
                      id: `${Date.now()}-${method}-${Math.random().toString(36).substr(2, 4)}`,
                      type: 'out',
                      amount: amount,
                      reason: `Devolución Venta #${sale.dailyId || sale.id.slice(-4)} (${method}): ${item.name}`,
                      timestamp: Date.now(),
                      userId: targetUserId,
                      shiftId: targetShift.id,
                      paymentMethod: method
                  });
              }
          }
      }

      return refundAmount;
  },

  async fixPastRefundMovements() {
    try {
        const { data: movements, error: moveError } = await supabase
            .from('cash_movements')
            .select('*')
            .eq('type', 'out')
            .ilike('reason', 'Devolución Venta %');

        if (moveError || !movements || movements.length === 0) return;

        for (const movement of movements) {
            const match = movement.reason.match(/#(\d+)/);
            if (match) {
                const dailyId = parseInt(match[1]);
                const { data: sales, error: saleError } = await supabase
                    .from('sales')
                    .select('user_id')
                    .eq('daily_id', dailyId)
                    .order('timestamp', { ascending: false })
                    .limit(1);

                if (!saleError && sales && sales.length > 0) {
                    const originalOwnerId = sales[0].user_id;
                    if (originalOwnerId !== movement.user_id) {
                        await supabase
                            .from('cash_movements')
                            .update({ user_id: originalOwnerId })
                            .eq('id', movement.id);
                    }
                }
            }
        }
    } catch (err) {
        console.error('Error fixing past refunds:', err);
    }
  },

  // --- MOVEMENTS, SHIFTS ---
  getMovements: async (dateFilter?: string, rangeType: 'day' | 'week' | 'month' = 'day'): Promise<CashMovement[]> => {
    try {
        let start: number;
        let end: number;

        if (dateFilter) {
            if (rangeType === 'month') {
                const [year, month] = dateFilter.split('-').map(Number);
                const s = new Date(`${year}-${String(month).padStart(2, '0')}-01T00:00:00-05:00`);
                start = s.getTime();
                const lastDay = new Date(year, month, 0).getDate();
                const e = new Date(`${year}-${String(month).padStart(2, '0')}-${lastDay}T23:59:59.999-05:00`);
                end = e.getTime();
            } else if (rangeType === 'week') {
                const d = new Date(`${dateFilter}T12:00:00-05:00`);
                const day = d.getDay();
                const diff = d.getDate() - day + (day === 0 ? -6 : 1);
                const s = new Date(d.setDate(diff));
                s.setHours(0, 0, 0, 0);
                start = s.getTime();
                const e = new Date(s);
                e.setDate(s.getDate() + 6);
                e.setHours(23, 59, 59, 999);
                end = e.getTime();
            } else {
                const s = new Date(`${dateFilter}T00:00:00-05:00`);
                start = s.getTime();
                const e = new Date(`${dateFilter}T23:59:59.999-05:00`);
                end = e.getTime();
            }
        } else {
            // Last 30 days if no filter
            start = Date.now() - (30 * 24 * 60 * 60 * 1000);
            end = Date.now();
        }
        
        // Safety: If for some reason join with profiles fails due to lack of FK relationship in Supabase,
        // we'll try to fetch without it as a fallback.
        const { data, error } = await supabase
            .from('cash_movements')
            .select(`
                *,
                profiles(name)
            `)
            .gte('timestamp', start)
            .lte('timestamp', end)
            .order('timestamp', { ascending: false });

        if (error) {
            console.error("Error with join fetch, falling back to simple fetch:", error);
            const { data: fallback, error: fallbackError } = await supabase
                .from('cash_movements')
                .select('*')
                .gte('timestamp', start)
                .lte('timestamp', end)
                .order('timestamp', { ascending: false });
            
            if (fallbackError) throw fallbackError;
            return (fallback || []).map(mapMovementFromDB);
        }

        return (data || []).map(m => ({
            ...mapMovementFromDB(m),
            userName: m.profiles?.name || 'Sistema'
        }));
    } catch (e) {
        console.error("Error in getMovements:", e);
        return [];
    }
  },

  saveMovement: async (movement: CashMovement) => {
      await supabase.from('cash_movements').insert(mapMovementToDB(movement));
  },

  getShifts: async (limit: number = 10, offset: number = 0): Promise<CashShift[]> => {
      const { data, error } = await supabase
          .from('shifts')
          .select('*, profiles(name)')
          .order('start_time', { ascending: false })
          .range(offset, offset + limit - 1);
      
      if (error) return [];
      return data.map(mapShiftFromDB);
  },

  getActiveShift: async (userId: string): Promise<CashShift | null> => {
      const { data, error } = await supabase
        .from('shifts')
        .select('*, profiles(name)')
        .eq('user_id', userId)
        .eq('status', 'open')
        .single();
      if (error || !data) return null;
      return mapShiftFromDB(data);
  },

  getLastClosedShift: async (userId: string): Promise<CashShift | null> => {
      const { data, error } = await supabase
          .from('shifts')
          .select('*, profiles(name)')
          .eq('user_id', userId)
          .eq('status', 'closed')
          .order('end_time', { ascending: false })
          .limit(1)
          .single();
      if (error || !data) return null;
      return mapShiftFromDB(data);
  },

  openShift: async (initialBase: number, userId: string, userName: string): Promise<CashShift> => {
      const newShift: CashShift = {
          id: Date.now().toString(),
          userId: userId,
          userName: userName,
          startTime: Date.now(),
          initialBase: initialBase,
          status: 'open',
          totalSales: 0
      };
      // Removing user_name from mapped data for insertion
      const dbData = mapShiftToDB(newShift);
      const { error } = await supabase.from('shifts').insert(dbData);
      if (error) console.error("Error opening shift", error);
      return newShift;
  },

  closeShift: async (shiftId: string, actualCash: number, nextBase: number): Promise<CashShift | null> => {
      const { data: shiftData } = await supabase.from('shifts').select('*').eq('id', shiftId).single();
      if (!shiftData) return null;
      const shift = mapShiftFromDB(shiftData);
      const endTime = Date.now();

      const { data: salesData } = await supabase
          .from('sales')
          .select('*')
          .gte('timestamp', shift.startTime)
          .eq('user_id', shift.userId)
          .range(0, 2500); 
          
      const sales = (salesData || []).map(mapSaleFromDB);
      const totalSalesAmount = sales.reduce((acc, s) => acc + s.total, 0);
      const cashSalesAmount = sales.reduce((acc, s) => acc + (s.paymentDetails.Efectivo || 0), 0);

      const { data: moveData } = await supabase.from('cash_movements').select('*').eq('shift_id', shiftId);
      const movements = (moveData || []).map(mapMovementFromDB);

      const totalIn = movements.filter(m => m.type === 'in').reduce((sum, m) => sum + m.amount, 0);
      const totalOut = movements.filter(m => m.type === 'out').reduce((sum, m) => sum + m.amount, 0);

      // Solo las entradas/salidas en EFECTIVO afectan el cajón físico
      const cashIn = movements.filter(m => m.type === 'in' && m.paymentMethod === 'Efectivo').reduce((sum, m) => sum + m.amount, 0);
      const cashOut = movements.filter(m => m.type === 'out' && m.paymentMethod === 'Efectivo').reduce((sum, m) => sum + m.amount, 0);

      const expectedCash = shift.initialBase + cashSalesAmount + cashIn - cashOut;
      const difference = actualCash - expectedCash;
      const withdrawn = actualCash - nextBase;

      const closedShift: CashShift = {
          ...shift,
          endTime: endTime,
          status: 'closed',
          totalSales: totalSalesAmount,
          expectedFinalCash: expectedCash,
          actualFinalCash: actualCash,
          nextShiftBase: nextBase,
          withdrawnAmount: withdrawn,
          difference: difference,
          totalCashIn: totalIn,
          totalCashOut: totalOut
      };

      await supabase.from('shifts').update(mapShiftToDB(closedShift)).eq('id', shiftId);
      return closedShift;
  },

  updateShift: async (shiftId: string, newActualCash: number, newNextBase: number, adminName: string): Promise<boolean> => {
      const { data: shiftData } = await supabase.from('shifts').select('*').eq('id', shiftId).single();
      if (!shiftData) return false;
      const shift = mapShiftFromDB(shiftData);

      if (!shift.isEdited) {
          shift.originalData = {
              actualFinalCash: shift.actualFinalCash || 0,
              difference: shift.difference || 0
          };
      }

      const expectedCash = shift.expectedFinalCash || 0;
      const newDifference = newActualCash - expectedCash;
      const newWithdrawn = newActualCash - newNextBase;

      const updatedShift: CashShift = {
          ...shift,
          actualFinalCash: newActualCash,
          nextShiftBase: newNextBase,
          difference: newDifference,
          withdrawnAmount: newWithdrawn,
          isEdited: true,
          editedBy: adminName,
          editedAt: Date.now()
      };

      const { error } = await supabase.from('shifts').update(mapShiftToDB(updatedShift)).eq('id', shiftId);
      return !error;
  },

  getCurrentShiftTotals: async (userId: string) => {
      const shift = await StorageService.getActiveShift(userId);
      if(!shift) return { 
          total: 0, 
          cash: 0, 
          totalIn: 0, 
          totalOut: 0, 
          cashIn: 0, 
          cashOut: 0, 
          breakdown: {} as Record<string, number>, 
          totalRefunds: 0, 
          refundBreakdown: {} as Record<string, number>,
          totalExpenses: 0 
      };

      // Include all sales including refunded ones for Cash Flow logic
      const rawSales = await fetchAllRows('sales', 'timestamp', true, (q) => 
          q.gte('timestamp', shift.startTime).eq('user_id', shift.userId)
      );

      const sales = rawSales.map(mapSaleFromDB);
      const total = sales.reduce((acc, s) => acc + s.total, 0);
      const cash = sales.reduce((acc, s) => acc + (s.paymentDetails.Efectivo || 0), 0);
      const breakdown: Record<string, number> = {};
      sales.forEach(s => {
          Object.entries(s.paymentDetails).forEach(([method, amount]) => {
              const val = Number(amount);
              if (val > 0) breakdown[method] = (breakdown[method] || 0) + val;
          });
      });

      const { data: moveData } = await supabase.from('cash_movements').select('*').eq('shift_id', shift.id);
      const movements = (moveData || []).map(mapMovementFromDB);
      
      // RESTAR movimientos (devoluciones/salidas) del breakdown para mostrar el ingreso NETO por cada método
      movements.forEach(m => {
          const method = m.paymentMethod || 'Efectivo';
          if (m.type === 'out') {
              breakdown[method] = (breakdown[method] || 0) - m.amount;
          } else {
              breakdown[method] = (breakdown[method] || 0) + m.amount;
          }
      });
      
      const totalIn = movements.filter(m => m.type === 'in').reduce((sum, m) => sum + m.amount, 0);
      const totalOut = movements.filter(m => m.type === 'out').reduce((sum, m) => sum + m.amount, 0);
      
      const cashIn = movements.filter(m => m.type === 'in' && (m.paymentMethod === 'Efectivo' || !m.paymentMethod)).reduce((sum, m) => sum + m.amount, 0);
      const cashOut = movements.filter(m => m.type === 'out' && (m.paymentMethod === 'Efectivo' || !m.paymentMethod)).reduce((sum, m) => sum + m.amount, 0);

      const totalRefunds = movements
          .filter(m => m.type === 'out' && m.reason.includes('Devolución'))
          .reduce((sum, m) => sum + m.amount, 0);

      const refundBreakdown: Record<string, number> = {};
      movements
          .filter(m => m.type === 'out' && m.reason.includes('Devolución'))
          .forEach(m => {
              const method = m.paymentMethod || 'Efectivo';
              refundBreakdown[method] = (refundBreakdown[method] || 0) + m.amount;
          });
      
      const totalExpenses = totalOut - totalRefunds;

      return { total, cash, totalIn, totalOut, cashIn, cashOut, breakdown, totalRefunds, refundBreakdown, totalExpenses };
  },
  
  getShiftDetails: async (shift: CashShift) => {
      const endTime = shift.endTime || Date.now();
      const rawSales = await fetchAllRows('sales', 'timestamp', true, (q) => 
          q.gte('timestamp', shift.startTime).lte('timestamp', endTime).eq('user_id', shift.userId)
      );

      const sales = rawSales.map(mapSaleFromDB);
      const total = sales.reduce((acc, s) => acc + s.total, 0);
      const cash = sales.reduce((acc, s) => acc + (s.paymentDetails.Efectivo || 0), 0);
      const breakdown: Record<string, number> = {};
      sales.forEach(s => {
          Object.entries(s.paymentDetails).forEach(([method, amount]) => {
              const val = Number(amount);
              if (val > 0) breakdown[method] = (breakdown[method] || 0) + val;
          });
      });

      const { data: moveData } = await supabase.from('cash_movements').select('*').eq('shift_id', shift.id);
      const movements = (moveData || []).map(mapMovementFromDB);

      // RESTAR movimientos (devoluciones/salidas) del breakdown para mostrar el ingreso NETO por cada método
      movements.forEach(m => {
          const method = m.paymentMethod || 'Efectivo';
          if (m.type === 'out') {
              breakdown[method] = (breakdown[method] || 0) - m.amount;
          } else {
              breakdown[method] = (breakdown[method] || 0) + m.amount;
          }
      });

      const totalIn = movements.filter(m => m.type === 'in').reduce((sum, m) => sum + m.amount, 0);
      const totalOut = movements.filter(m => m.type === 'out').reduce((sum, m) => sum + m.amount, 0);

      const cashIn = movements.filter(m => m.type === 'in' && (m.paymentMethod === 'Efectivo' || !m.paymentMethod)).reduce((sum, m) => sum + m.amount, 0);
      const cashOut = movements.filter(m => m.type === 'out' && (m.paymentMethod === 'Efectivo' || !m.paymentMethod)).reduce((sum, m) => sum + m.amount, 0);

      const totalRefunds = movements
          .filter(m => m.type === 'out' && m.reason.includes('Devolución'))
          .reduce((sum, m) => sum + m.amount, 0);

      const refundBreakdown: Record<string, number> = {};
      movements
          .filter(m => m.type === 'out' && m.reason.includes('Devolución'))
          .forEach(m => {
              const method = m.paymentMethod || 'Efectivo';
              refundBreakdown[method] = (refundBreakdown[method] || 0) + m.amount;
          });

      const totalExpenses = totalOut - totalRefunds;

      return { total, cash, totalIn, totalOut, cashIn, cashOut, breakdown, totalRefunds, refundBreakdown, totalExpenses };
  },

  // --- SOFTWARE CLIENTS ---
  getSoftwareClients: async (): Promise<SoftwareClient[]> => {
    let allData: any[] = [];
    let from = 0;
    const pageSize = 1000;
    let hasMore = true;

    while (hasMore) {
        const { data, error } = await supabase
            .from('software_clients')
            .select('*')
            .order('company_name')
            .range(from, from + pageSize - 1);
            
        if (error) break;
        if (data) {
            allData = [...allData, ...data];
            if (data.length < pageSize) hasMore = false;
            else from += pageSize;
        } else {
            hasMore = false;
        }
    }
    
    return allData.map(mapSoftwareClientFromDB);
  },

  saveSoftwareClient: async (client: Partial<SoftwareClient>) => {
    const { data, error } = await supabase.from('software_clients').upsert(client).select().single();
    if (error) throw error;
    return mapSoftwareClientFromDB(data);
  },

  deleteSoftwareClient: async (id: string) => {
    const { error } = await supabase.from('software_clients').delete().eq('id', id);
    if (error) throw error;
  },

  getSoftwarePayments: async (clientId?: string): Promise<SoftwarePayment[]> => {
    let query = supabase.from('software_payments').select('*').order('payment_date', { ascending: false });
    if (clientId) query = query.eq('client_id', clientId);
    const { data, error } = await query;
    if (error) return [];
    return data.map(p => ({
      id: p.id,
      client_id: p.client_id,
      amount: Number(p.amount),
      payment_date: p.payment_date,
      period_paid: p.period_paid,
      notes: p.notes,
      created_at: p.created_at,
    }));
  },

  saveSoftwarePayment: async (payment: Partial<SoftwarePayment>) => {
    const { data, error } = await supabase.from('software_payments').insert(payment).select().single();
    if (error) throw error;
    return data;
  },

  uploadSoftwareClientLogo: async (file: File): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random().toString(36).substring(2)}_${Date.now()}.${fileExt}`;
    const filePath = `software_logos/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('logos')
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    const { data } = supabase.storage
      .from('logos')
      .getPublicUrl(filePath);

    return data.publicUrl;
  }
};
