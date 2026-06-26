
export type UnitType = 'u' | 'g' | 'kg' | 'l' | 'ml' | 'pack';

export type PaymentMethodType = 'Efectivo' | 'Pago Móvil' | 'Tarjeta';

export type ProductType = 'single' | 'combo' | 'insumo' | 'composite';

export type Role = 'admin' | 'cashier';

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string; // Optional now as it is handled by Supabase
  role: Role;
}

export interface ComboItem {
  productId: string;
  quantity: number;
}

export interface Product {
  id: string;
  barcode: string;
  name: string;
  price: number; // Precio Venta
  cost: number;  // Precio Compra (Nuevo)
  wholesalePrice?: number;
  stock: number; 
  unit: UnitType;
  taxRate: number; 
  isWeighable: boolean;
  category?: string;
  min_stock: number;
  is_sellable?: boolean; // Control visibility in POS
  
  // Nuevos campos para Combos/Compuestos/Compuestos de Insumos
  type: ProductType;
  comboItems?: ComboItem[]; 
}

export interface Promotion {
  id: string;
  name: string;
  type: 'percentage' | 'fixed'; // % descuento o monto fijo de descuento
  value: number;
  targetType: 'category' | 'product';
  targetIds: string[]; // IDs de productos o Nombres de Categorías
  isActive: boolean;
}

export interface CartItem extends Product {
  cartId: string;
  quantity: number;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  total: number;
  appliedPrice: number;
  calculatedCost: number; // Costo histórico al momento de la venta
  originalPrice?: number; // Para mostrar tachado si hay promo
  promotionId?: string;
  refundedQty?: number; // Cantidad ya devuelta de este item
  wasteQty?: number; // Cantidad devuelta por merma
}

export interface Sale {
  id: string;
  dailyId?: number; // NUEVO: Consecutivo diario (1, 2, 3...)
  userId: string; // ID del cajero que hizo la venta
  userName?: string; // Nombre del cajero (para reportes fáciles)
  timestamp: number;
  items: CartItem[];
  subtotal: number;
  taxTotal: number;
  discountTotal: number;
  total: number;
  paymentDetails: Record<PaymentMethodType, number>; 
  transactionCodes?: Record<string, string>; // NUEVO: Códigos de transferencia (Nequi, Daviplata, etc)
  isWholesale: boolean;
  change?: number; // NUEVO: Vueltos entregados en la venta
  
  // Refund Fields
  status?: 'completed' | 'partial_refund' | 'fully_refunded';
}

// NUEVO: Movimientos de Caja (Gastos / Ingresos extras)
export interface CashMovement {
  id: string;
  type: 'in' | 'out'; // Entrada o Salida
  amount: number;
  reason: string;
  timestamp: number;
  userId: string;
  shiftId: string; // Asociado al turno actual
  userName?: string;
  paymentMethod?: PaymentMethodType; // NUEVO: Método de pago afectado
}

export interface CashShift {
  id: string;
  userId: string; // Owner of the shift
  userName?: string; // Cache user name for display
  startTime: number;
  endTime?: number;
  initialBase: number; // Base con la que inició HOY
  expectedFinalCash?: number; // Ventas Efectivo + Base + Entradas - Salidas
  actualFinalCash?: number; // Lo que contó el cajero
  nextShiftBase?: number; // La base que deja para MAÑANA
  withdrawnAmount?: number; // Dinero retirado (Ganancia del día)
  difference?: number; // Sobrante o Faltante
  totalSales?: number;
  status: 'open' | 'closed';
  
  // New Audit Fields for movements
  totalCashIn?: number;
  totalCashOut?: number;

  // Audit Fields
  isEdited?: boolean; // Si fue modificado por admin
  editedBy?: string;
  editedAt?: number;
  originalData?: {
      actualFinalCash: number;
      difference: number;
  };
}

export interface ScaleData {
  weight: number;
  unit: 'kg' | 'g';
  isStable: boolean;
}

export interface PrinterConfig {
  autoPrint: boolean; 
  silentPrint: boolean; 
}

export interface ReceiptConfig {
  showName: boolean;
  showAddress: boolean;
  showPhone: boolean;
  footerMessage: string;
}

export interface AppConfig {
  storeName: string;
  logo?: string; // Base64 Image string (Settings) or Path
  taxRateDefault: number;
  enableTaxCalculation: boolean; // NUEVO: Global toggle for taxes
  currencySymbol: string;
  address?: string;
  phone?: string;
  wholesalePassword?: string;
  refundPassword?: string; // Nueva clave para devoluciones
  allowCashierInventory: boolean; // ¿Cajeros pueden ver productos?
  allowManualPriceEdit: boolean; // ¿Cajeros pueden editar precios?
  printer: PrinterConfig;
  receipt: ReceiptConfig;
  bgType?: 'color' | 'image';
  bgColor?: string;
  bgImage?: string;
}

export type SoftwarePaymentType = 'monthly' | 'annual' | 'lifetime';

export interface SoftwareClient {
  id: string;
  company_name: string;
  owner_name: string;
  whatsapp: string;
  start_date: string; // ISO Date
  payment_type: SoftwarePaymentType;
  fee_amount: number;
  payment_day?: number; // Para mensual (1-31)
  db_annual_fee?: number; // Para vitalicio
  status: 'active' | 'inactive';
  logo_url?: string;
  created_at: string;
}

export interface SoftwarePayment {
  id: string;
  client_id: string;
  amount: number;
  payment_date: string;
  period_paid?: string;
  notes?: string;
  created_at: string;
}
