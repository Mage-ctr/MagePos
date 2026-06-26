
import { Product, AppConfig, User } from './types';

const DEFAULT_CONFIG: AppConfig = {
  storeName: 'MISTER SOLUTIONS - LICORERÍA BODEGA',
  taxRateDefault: 0.18, // 18% IGV Perú
  enableTaxCalculation: true, // Default to true
  currencySymbol: 'S/.',
  address: 'Av. Alfredo Benavides 1950, Miraflores, Lima',
  phone: '01 444 5555',
  wholesalePassword: '1234', // Default password
  refundPassword: 'admin', // Default refund password
  allowCashierInventory: false, // Default: solo admin ve inventario
  allowManualPriceEdit: false, // Default: solo admin edita precios
  printer: {
    autoPrint: true,
    silentPrint: true 
  },
  receipt: {
    showName: true,
    showAddress: true,
    showPhone: true,
    footerMessage: 'GRACIAS POR SU COMPRA - VUELVA PRONTO'
  },
  bgType: 'color',
  bgColor: '#f1f5f9',
  bgImage: ''
};

// Try to load config from localStorage to persist settings
const loadConfig = (): AppConfig => {
  try {
    const saved = localStorage.getItem('nexus_config');
    if (saved) {
      const parsed = JSON.parse(saved);
      // Migrate old config if it has $ or 19% tax rate or is empty/old
      if (parsed.currencySymbol === '$' || parsed.taxRateDefault === 0.19 || !parsed.storeName || parsed.storeName === 'NEXUSPOS Market') {
        parsed.currencySymbol = 'S/.';
        parsed.taxRateDefault = 0.18;
        parsed.storeName = 'MISTER SOLUTIONS - LICORERÍA BODEGA';
        parsed.address = 'Av. Alfredo Benavides 1950, Miraflores, Lima';
        parsed.phone = '01 444 5555';
        localStorage.setItem('nexus_config', JSON.stringify(parsed));
      }
      return { ...DEFAULT_CONFIG, ...parsed };
    }
  } catch (e) {
    console.error('Error loading config', e);
  }
  return DEFAULT_CONFIG;
};

export const APP_CONFIG: AppConfig = loadConfig();

export const DEFAULT_USERS: User[] = [
    { id: '1', name: 'Administrador', email: 'admin@mistersolutions.com', password: 'admin', role: 'admin' },
    { id: '2', name: 'Cajero Principal', email: 'cajero@mistersolutions.com', password: 'cajero', role: 'cashier' }
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: '1',
    barcode: '7750123456789',
    name: 'Pisco Portón Mosto Verde Quebranta 750ml',
    price: 85.00,
    cost: 65.00,
    wholesalePrice: 80.00,
    stock: 24,
    min_stock: 3,
    unit: 'u',
    taxRate: 0.18,
    isWeighable: false,
    category: 'Piscos',
    type: 'single'
  },
  {
    id: '2',
    barcode: '7750123456790',
    name: 'Pisco Vargas Acholado 750ml',
    price: 38.00,
    cost: 28.00,
    wholesalePrice: 34.00,
    stock: 36,
    min_stock: 4,
    unit: 'u',
    taxRate: 0.18,
    isWeighable: false,
    category: 'Piscos',
    type: 'single'
  },
  {
    id: '3',
    barcode: '7750123456791',
    name: 'Ron Cartavio Selecto 5 Años 750ml',
    price: 42.00,
    cost: 30.00,
    wholesalePrice: 38.00,
    stock: 40,
    min_stock: 5,
    unit: 'u',
    taxRate: 0.18,
    isWeighable: false,
    category: 'Rones',
    type: 'single'
  },
  {
    id: '4',
    barcode: '7750123456792',
    name: 'Cerveza Pilsen Callao Lata 355ml',
    price: 5.50,
    cost: 3.80,
    wholesalePrice: 5.00,
    stock: 120,
    min_stock: 12,
    unit: 'u',
    taxRate: 0.18,
    isWeighable: false,
    category: 'Cervezas',
    type: 'single'
  },
  {
    id: '5',
    barcode: '7750123456793',
    name: 'Cerveza Cusqueña Dorada Botella 330ml',
    price: 6.50,
    cost: 4.50,
    wholesalePrice: 6.00,
    stock: 96,
    min_stock: 12,
    unit: 'u',
    taxRate: 0.18,
    isWeighable: false,
    category: 'Cervezas',
    type: 'single'
  },
  {
    id: '6',
    barcode: '7750123456794',
    name: 'Cerveza Cristal Botella 650ml',
    price: 8.50,
    cost: 6.00,
    wholesalePrice: 8.00,
    stock: 80,
    min_stock: 12,
    unit: 'u',
    taxRate: 0.18,
    isWeighable: false,
    category: 'Cervezas',
    type: 'single'
  },
  {
    id: '7',
    barcode: '7750123456795',
    name: 'Vino Tabernero Borgoña 750ml',
    price: 26.00,
    cost: 18.00,
    wholesalePrice: 23.00,
    stock: 40,
    min_stock: 4,
    unit: 'u',
    taxRate: 0.18,
    isWeighable: false,
    category: 'Vinos',
    type: 'single'
  },
  {
    id: '8',
    barcode: '7750123456796',
    name: 'Vino Santiago Queirolo Borgoña 750ml',
    price: 24.00,
    cost: 16.00,
    wholesalePrice: 21.00,
    stock: 40,
    min_stock: 4,
    unit: 'u',
    taxRate: 0.18,
    isWeighable: false,
    category: 'Vinos',
    type: 'single'
  },
  {
    id: '9',
    barcode: '7750123456797',
    name: 'Evervess Ginger Ale 1.5L',
    price: 7.50,
    cost: 5.00,
    wholesalePrice: 6.80,
    stock: 50,
    min_stock: 6,
    unit: 'u',
    taxRate: 0.18,
    isWeighable: false,
    category: 'Refrescos',
    type: 'single'
  },
  {
    id: '10',
    barcode: '7750123456798',
    name: 'Hielo en Cubos Bolsa 5kg',
    price: 10.00,
    cost: 4.50,
    wholesalePrice: 9.00,
    stock: 30,
    min_stock: 3,
    unit: 'u',
    taxRate: 0.18,
    isWeighable: false,
    category: 'Mezcladores e Insumos',
    type: 'single'
  }
];
