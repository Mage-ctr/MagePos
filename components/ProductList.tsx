import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { StorageService } from "../services/storage";
import { Product, UnitType, ProductType, ComboItem } from "../types";
import {
  Plus,
  Trash2,
  Search,
  Package,
  Box,
  Edit,
  X,
  Save,
  Barcode,
  ScanLine,
  Boxes,
  DollarSign,
  ListTree,
  Settings2,
  Link as LinkIcon,
  Filter,
  ToggleLeft,
  Layers,
  Loader2,
  RefreshCw,
  ArrowUpCircle,
  ArrowDownCircle,
} from "lucide-react";
import { APP_CONFIG } from "../constants";
import { formatCurrency, formatInputNumber, parseInputNumber } from "../utils/format";
import SearchableSelect from "./SearchableSelect";
import { useNotification } from "../context/NotificationContext";
import { motion, AnimatePresence } from "framer-motion";
import ProductModal from "./ProductModal";

import { useAuth } from "../context/AuthContext";

const ProductList: React.FC = () => {
  const { user } = useAuth();
  const notification = useNotification();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [filter, setFilter] = useState(
    () => localStorage.getItem("pl_filter") || "",
  );
  const [debouncedFilter, setDebouncedFilter] = useState(filter);
  const [selectedCategory, setSelectedCategory] = useState<string>(
    () => localStorage.getItem("pl_selected_category") || "Todos",
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedFilter(filter);
    }, 250);
    return () => clearTimeout(timer);
  }, [filter]);
  const [loading, setLoading] = useState(false);

  // Edit/Create State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Partial<Product>>({});

  // Category Management State
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [catSearchTerm, setCatSearchTerm] = useState("");
  const [editingCatName, setEditingCatName] = useState<{old: string, new: string} | null>(null);

  // Quick Stock Adjustment State
  const [stockAdjustment, setStockAdjustment] = useState<{
    product: Product;
    type: "surtir" | "merma";
  } | null>(null);
  const [adjustmentQty, setAdjustmentQty] = useState("");
  const [isSubmittingStock, setIsSubmittingStock] = useState(false);

  useEffect(() => {
    localStorage.setItem("pl_filter", filter);
  }, [filter]);

  useEffect(() => {
    localStorage.setItem("pl_selected_category", selectedCategory);
  }, [selectedCategory]);

  useEffect(() => {
    refreshData();

    // --- REALTIME SUBSCRIPTIONS ---
    const sub = StorageService.subscribe("products", () => {
      refreshData(true);
    });

    return () => StorageService.unsubscribe(sub);
  }, []);

  const refreshData = async (force = false) => {
    setLoading(true);
    // OPTIMIZACIÓN: Carga en paralelo
    const [prods, cats] = await Promise.all([
      StorageService.getProducts(force),
      StorageService.getAllCategoriesMerged(),
    ]);
    setProducts(prods);
    setCategories(cats);
    setLoading(false);
  };

  const handleDelete = async (id: string) => {
    const confirmed = await notification.confirm({
      title: "¿Eliminar producto?",
      message: "Esta acción no se puede deshacer.",
      type: "warning",
      confirmText: "Eliminar",
      cancelText: "No, cancelar",
    });

    if (confirmed) {
      await StorageService.deleteProduct(id);
      refreshData();
      notification.alert({
        title: "Producto eliminado",
        message: "El producto ha sido removido del inventario.",
        type: "success",
      });
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct({ ...product });
    setIsModalOpen(true);
  };

  const handleCreate = () => {
    setEditingProduct({
      id: Date.now().toString(),
      taxRate: APP_CONFIG.taxRateDefault,
      unit: "u",
      type: "single",
      isWeighable: false,
      price: 0,
      cost: 0,
      wholesalePrice: 0,
      stock: 0,
      min_stock: 1,
      barcode: "",
      comboItems: [],
      is_sellable: true,
    });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!editingProduct.name) {
      return notification.alert({
        title: "Campo requerido",
        message: "El nombre del producto es obligatorio.",
        type: "error",
      });
    }
    if (editingProduct.price === undefined) {
      return notification.alert({
        title: "Campo requerido",
        message: "El precio del producto es obligatorio.",
        type: "error",
      });
    }

    setLoading(true);
    try {
        const toSave = editingProduct as Product;
        toSave.stock = Number(toSave.stock) || 0;
        toSave.min_stock = Number(toSave.min_stock) || 1;
        toSave.wholesalePrice = Number(toSave.wholesalePrice) || 0;
        toSave.cost = Number(toSave.cost) || 0;
        toSave.barcode = toSave.barcode || "";

        await StorageService.saveProduct(toSave);
        setIsModalOpen(false);
        refreshData(true);
    } catch (e: any) {
        notification.alert({ title: 'Error', message: 'No se pudo guardar el producto.', type: 'error' });
    } finally {
        setLoading(false);
    }
  };

  // --- Category Logic ---
  const handleAddCategory = () => {
    if (newCatName) {
      StorageService.addCategory(newCatName);
      setNewCatName("");
      refreshData();
    }
  };

  const handleDeleteCategory = async (cat: string) => {
    const confirmed = await notification.confirm({
      title: "¿Eliminar categoría?",
      message: `¿Estás seguro de eliminar "${cat}"? Esta acción no editará los productos que ya tengan esta categoría, pero liberará el nombre.`,
      type: "warning",
    });

    if (confirmed) {
      StorageService.deleteCategory(cat);
      refreshData();
    }
  };

  const handleRenameCategory = async () => {
    if (!editingCatName) return;
    const { old, new: nw } = editingCatName;
    const trimmed = nw.trim();

    if (!trimmed || trimmed === old) {
      setEditingCatName(null);
      return;
    }

    if (categories.some(c => c !== old && c.toLowerCase() === trimmed.toLowerCase())) {
        notification.alert({ title: 'Error', message: 'Ya existe una categoría con ese nombre.', type: 'error' });
        return;
    }

    setLoading(true);
    try {
        await StorageService.renameCategory(old, trimmed);
        setEditingCatName(null);
        refreshData(true);
        notification.alert({ title: 'Éxito', message: 'Categoría actualizada correctamente.', type: 'success' });
    } catch (e) {
        notification.alert({ title: 'Error', message: 'No se pudo renombrar la categoría.', type: 'error' });
    } finally {
        setLoading(false);
    }
  };

  const filteredCategories = useMemo(() => {
    return categories.filter((c) => c.toLowerCase().includes(catSearchTerm.toLowerCase()));
  }, [categories, catSearchTerm]);

  const handleStockAdjust = async () => {
    if (!stockAdjustment || !adjustmentQty || isSubmittingStock) return;
    const qty = parseInputNumber(adjustmentQty);
    if (isNaN(qty) || qty <= 0)
      return notification.alert({
        title: "Cantidad inválida",
        message: "Ingrese un número mayor a cero.",
        type: "error",
      });

    setIsSubmittingStock(true);
    try {
        const product = stockAdjustment.product;
        const newStock =
          stockAdjustment.type === "surtir"
            ? product.stock + qty
            : Math.max(0, product.stock - qty);

        const updatedProduct = { ...product, stock: newStock };
        await StorageService.saveProduct(updatedProduct);

        setStockAdjustment(null);
        setAdjustmentQty("");
        refreshData();

        notification.alert({
          title:
            stockAdjustment.type === "surtir"
              ? "Inventario Surtido"
              : "Merma Registrada",
          message: `El nuevo stock de ${product.name} es ${newStock} ${product.unit}.`,
          type: "success",
        });
    } catch (error) {
        notification.alert({ title: 'Error', message: 'No se pudo actualizar el stock.', type: 'error' });
    } finally {
        setIsSubmittingStock(false);
    }
  };

  const handleCreateCategory = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    
    if (categories.some(cat => cat.toLowerCase() === trimmed.toLowerCase())) {
      notification.alert({
        title: "Error",
        message: "La categoría ya existe.",
        type: "error",
      });
      return;
    }
    
    setCategories(prev => [...prev, trimmed].sort());
    StorageService.addCategory(trimmed);
    setEditingProduct(prev => ({ ...prev, category: trimmed }));
  }, [categories, notification]);

  const [isCatSearchFocused, setIsCatSearchFocused] = useState(false);

  const memoizedStocks = useMemo(() => {
    const stockMap = new Map<string, number>();
    const productMap = new Map(products.map(p => [p.id, p]));
    
    const calculateStock = (product: Product, seenIds = new Set<string>()): number => {
      if (seenIds.has(product.id)) return 0;
      if (stockMap.has(product.id)) return stockMap.get(product.id)!;

      const newSeen = new Set(seenIds);
      newSeen.add(product.id);

      if ((product.type === "combo" || product.type === "composite") && product.comboItems && product.comboItems.length > 0) {
        let minStock = Infinity;
        for (const item of product.comboItems) {
          const component = productMap.get(item.productId);
          if (component) {
            const compStock = calculateStock(component, newSeen);
            const possible = Math.floor(compStock / (item.quantity || 1));
            if (possible < minStock) minStock = possible;
          } else {
            minStock = 0;
            break;
          }
        }
        const result = minStock === Infinity ? 0 : minStock;
        stockMap.set(product.id, result);
        return result;
      }
      
      stockMap.set(product.id, product.stock);
      return product.stock;
    };

    products.forEach(p => calculateStock(p));
    return stockMap;
  }, [products]);

  const getProductStock = useCallback((product: Product): number => {
    return memoizedStocks.get(product.id) ?? product.stock;
  }, [memoizedStocks]);

  // Pre-calculate search data for extreme fluidity
  const indexedInventory = useMemo(() => {
    return products.map(p => ({
      ...p,
      searchStr: `${p.name} ${p.barcode || ''} ${p.category || 'General'}`.toLowerCase()
    }));
  }, [products]);

  const filtered = useMemo(() => {
    if (!debouncedFilter && selectedCategory === "Todos") return indexedInventory;

    const tokens = debouncedFilter.toLowerCase().trim().split(/\s+/).filter(Boolean);
    
    return indexedInventory.filter((product) => {
      // Category check first
      if (selectedCategory !== "Todos" && product.category !== selectedCategory) return false;
      
      if (tokens.length === 0) return true;
      return tokens.every(token => product.searchStr.includes(token));
    });
  }, [indexedInventory, debouncedFilter, selectedCategory]);

  const disableScroll = (e: React.WheelEvent<HTMLInputElement>) =>
    e.currentTarget.blur();

  return (
    <div className="p-4 sm:p-6 h-full flex flex-col overflow-hidden relative bg-transparent">
      {/* HEADER SECTION */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 sm:mb-8 gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-black text-pos-text tracking-tight">
              Inventario
            </h1>
            <button
              onClick={() => refreshData(true)}
              className={`p-2 bg-white text-slate-400 hover:text-pos-accent rounded-xl transition-all border border-slate-200 shadow-sm shrink-0 ${loading ? "cursor-wait" : "hover:rotate-180"}`}
              title="Recargar desde Base de Datos"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-4 w-full sm:w-auto sm:grow sm:justify-end">
            <button
              onClick={() => {
                setIsCatModalOpen(true);
                setCatSearchTerm("");
              }}
              className="flex-1 sm:flex-none sm:min-w-[180px] bg-[#e8eef6] hover:bg-slate-200 text-slate-800 px-4 py-3.5 rounded-2xl font-black flex items-center justify-center gap-2.5 transition-all text-[11px] sm:text-xs uppercase tracking-widest border border-slate-200/50 min-w-0 shadow-sm"
            >
              <ListTree size={18} className="text-pos-accent shrink-0" />
              <span className="truncate">Categorías</span>
            </button>
            <button
              onClick={handleCreate}
              className="flex-1 sm:flex-none sm:min-w-[180px] bg-pos-accent hover:bg-emerald-500 text-white px-5 py-3.5 rounded-2xl font-black flex items-center justify-center gap-2.5 shadow-xl shadow-emerald-500/20 transition-all text-[11px] sm:text-xs uppercase tracking-widest active:scale-95 min-w-0"
            >
              <Plus size={18} className="shrink-0" />
              <span className="truncate">Nuevo Producto</span>
            </button>
          </div>
        </div>

      {/* SEARCH AND FILTERS SECTION */}
      <div className="bg-white rounded-3xl border border-slate-200 flex flex-col flex-1 overflow-hidden shadow-sm">
        <div className="p-4 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row gap-3 sm:gap-4 bg-white">
          <div className="relative w-full sm:max-w-md group">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-pos-accent transition-colors"
              size={20}
            />
            <input
              type="text"
              placeholder="Buscar..."
              className="w-full bg-white border border-slate-200 rounded-2xl pl-12 pr-4 py-3.5 text-sm sm:text-base text-pos-text focus:outline-none focus:border-pos-accent transition-all placeholder-slate-400 font-bold shadow-sm"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>

          <div className="w-full sm:w-80 z-20">
            <SearchableSelect
              options={["Todos", ...categories].map((c) => ({
                label: c === "Todos" ? "Todas las Categorías" : c,
                value: c,
              }))}
              value={selectedCategory}
              onChange={setSelectedCategory}
              icon={<Layers size={20} />}
            />
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-50">
          {/* --- DESKTOP TABLE VIEW --- */}
          <table className="w-full text-left border-collapse hidden md:table">
            <thead className="bg-slate-100 sticky top-0 z-10 text-slate-500 text-[10px] uppercase font-bold tracking-widest border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Producto</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3 text-right">Costo (Compra)</th>
                <th className="px-4 py-3 text-right">Precio (Venta)</th>
                <th className="px-4 py-3 text-right">P. Mayorista</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-slate-400">
                    <Package size={48} className="mx-auto mb-4 opacity-20" />
                    <p>No se encontraron productos con los filtros actuales.</p>
                  </td>
                </tr>
              ) : (
                filtered.map((product) => (
                  <tr
                    key={product.id}
                    className="hover:bg-slate-50 transition-colors group border-b border-slate-100"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 shrink-0 border border-slate-100 ${
                            product.type === "combo" ? "bg-purple-50 text-purple-500 border-purple-100" : 
                            product.type === "composite" ? "bg-blue-50 text-blue-500 border-blue-100" :
                            product.type === "insumo" ? "bg-amber-50 text-amber-500 border-amber-100" : "bg-white"
                          }`}
                        >
                          {product.type === "combo" ? <Boxes size={18} /> : 
                           product.type === "composite" ? <Box size={18} /> :
                           product.type === "insumo" ? <Layers size={18} /> : <Package size={18} />}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 text-sm leading-tight truncate uppercase">
                            {product.name}
                          </div>
                          <div className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-0.5 truncate opacity-70">
                            {product.category} •{" "}
                            {product.barcode || "Sin Código"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-col gap-1">
                        {product.type === "combo" ? (
                          <span className="text-[9px] font-black bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded w-fit uppercase">
                            Combo
                          </span>
                        ) : product.type === "composite" ? (
                          <span className="text-[9px] font-black bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded w-fit uppercase">
                            Compuesto
                          </span>
                        ) : product.type === "insumo" ? (
                          <span className="text-[9px] font-black bg-amber-100 text-amber-600 px-1.5 py-0.5 rounded w-fit uppercase">
                            Insumo
                          </span>
                        ) : (
                          <span className="text-[9px] font-black bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded w-fit uppercase">
                            Simple
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500 text-right">
                      {formatCurrency(product.cost || 0)}
                    </td>
                    <td className="px-4 py-2.5 font-bold text-sm text-pos-accent text-right">
                      {formatCurrency(product.price)}
                    </td>
                    <td className="px-4 py-2.5 font-bold text-xs text-blue-600 text-right">
                      {product.wholesalePrice
                        ? formatCurrency(product.wholesalePrice)
                        : "-"}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-col">
                        <div className="flex items-baseline gap-1">
                          <span
                            className={`font-mono font-black text-sm ${getProductStock(product) <= (product.min_stock ?? 0) ? "text-red-500" : "text-emerald-600"}`}
                          >
                            {getProductStock(product)}
                          </span>
                          <span className="text-[10px] text-slate-400 font-bold">
                            {product.unit}
                          </span>
                          {(product.type === "combo" || product.type === "composite") && (
                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-tight ml-1 bg-slate-100 px-1 rounded">
                              Virtual
                            </span>
                          )}
                        </div>
                        <span className="text-[9px] text-slate-300 font-bold uppercase tracking-tight">
                          Min: {product.min_stock ?? 0}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex justify-end gap-1 items-center">
                        {(product.type === "single" || product.type === "insumo") && (
                          <div className="flex gap-1 mr-1 border-r border-slate-200 pr-1">
                            <button
                              onClick={() =>
                                setStockAdjustment({ product, type: "surtir" })
                              }
                              className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100 transition-all font-bold text-[9px] uppercase tracking-wider flex items-center gap-1"
                              title="Surtir"
                            >
                              <ArrowUpCircle size={12} />
                              <span className="hidden lg:inline">Surtir</span>
                            </button>
                            {user?.role !== "cashier" && (
                              <button
                                onClick={() =>
                                  setStockAdjustment({ product, type: "merma" })
                                }
                                className="p-1.5 bg-amber-50 text-amber-600 rounded-lg hover:bg-amber-100 transition-all font-bold text-[9px] uppercase tracking-wider flex items-center gap-1"
                                title="Merma"
                              >
                                <ArrowDownCircle size={12} />
                                <span className="hidden lg:inline">Merma</span>
                              </button>
                            )}
                          </div>
                        )}
                        <button
                          onClick={() => handleEdit(product)}
                          disabled={user?.role === "cashier"}
                          className={`p-1.5 rounded-lg transition-colors ${
                            user?.role === "cashier"
                              ? "text-slate-200 cursor-not-allowed"
                              : "text-slate-400 hover:text-pos-accent hover:bg-slate-100"
                          }`}
                        >
                          <Edit size={16} />
                        </button>
                        <button
                          onClick={() => handleDelete(product.id)}
                          disabled={user?.role === "cashier"}
                          className={`p-1.5 rounded-lg transition-colors ${
                            user?.role === "cashier"
                              ? "text-slate-200 cursor-not-allowed"
                              : "text-slate-400 hover:text-red-500 hover:bg-slate-100"
                          }`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {/* --- MOBILE CARD VIEW --- */}
          <div className="md:hidden p-4 grid grid-cols-1 gap-4 pb-24">
            {filtered.length === 0 ? (
              <div className="p-12 text-center text-slate-400 col-span-1">
                <Package size={48} className="mx-auto mb-4 opacity-20" />
                <p>No se encontraron productos.</p>
              </div>
            ) : (
              filtered.map((product) => (
                <div
                  key={product.id}
                  className={`bg-white rounded-3xl p-5 border shadow-sm relative group active:scale-[0.98] transition-all overflow-hidden flex flex-col min-h-[220px] ${product.stock <= (product.min_stock ?? 0) ? "border-red-100 bg-red-50/5" : "border-slate-100"}`}
                >
                  <div className="flex justify-between items-start mb-2 gap-2">
                    <div className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] truncate">
                      {product.category}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => handleEdit(product)}
                        disabled={user?.role === "cashier"}
                        className={`p-2 rounded-xl transition-colors border ${
                          user?.role === "cashier"
                            ? "text-slate-200 cursor-not-allowed bg-slate-50/50 border-slate-50"
                            : "text-slate-400 hover:text-pos-accent bg-slate-50 border-slate-100"
                        }`}
                      >
                        <Edit size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(product.id)}
                        disabled={user?.role === "cashier"}
                        className={`p-2 rounded-xl transition-colors border ${
                          user?.role === "cashier"
                            ? "text-slate-200 cursor-not-allowed bg-slate-50/50 border-slate-50"
                            : "text-red-400 hover:text-white hover:bg-red-500 bg-slate-50 border-slate-100"
                        }`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 mb-4">
                    <div className="font-black text-slate-800 leading-tight uppercase text-base break-words">
                      {product.name}
                    </div>
                    {product.barcode && (
                      <div className="flex items-center gap-1.5 text-[9px] text-slate-400 font-mono mt-2 opacity-50">
                        <Barcode size={10} /> {product.barcode}
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-50 flex justify-between items-end mt-auto">
                    <div className="flex flex-col">
                      <span className="text-[9px] text-slate-400 font-black uppercase tracking-wider mb-1">Venta</span>
                      <span className="font-black text-2xl text-pos-accent tracking-tighter leading-none">
                        {formatCurrency(product.price)}
                      </span>
                    </div>

                    <div className={`flex flex-col items-end px-3 py-1.5 rounded-2xl border transition-colors ${
                      getProductStock(product) <= (product.min_stock ?? 0) 
                        ? 'bg-red-50/50 border-red-100' 
                        : 'bg-emerald-50/50 border-emerald-100'
                    }`}>
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter mb-0.5">Stock</span>
                      <div className="flex items-baseline gap-1 leading-none">
                        <span className={`font-black text-lg tracking-tighter ${
                          getProductStock(product) <= (product.min_stock ?? 0) ? "text-red-600" : "text-emerald-700"
                        }`}>
                          {getProductStock(product)}
                        </span>
                        <span className="text-[9px] font-black text-slate-400 uppercase">{product.unit}</span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions Mobile Float or bottom bar */}
                  {(product.type === "single" || product.type === "insumo") && (
                    <div className="flex gap-2 mt-4">
                      <button
                        onClick={() => setStockAdjustment({ product, type: "surtir" })}
                        className="flex-1 py-1.5 bg-emerald-600 text-white rounded-xl font-black text-[9px] flex items-center justify-center gap-1 uppercase tracking-widest shadow-sm shadow-emerald-200 active:scale-95 transition-transform"
                      >
                        <Plus size={12} /> Surtir
                      </button>
                      {user?.role !== "cashier" && (
                        <button
                          onClick={() => setStockAdjustment({ product, type: "merma" })}
                          className="flex-1 py-1.5 bg-amber-500 text-white rounded-xl font-black text-[9px] flex items-center justify-center gap-1 uppercase tracking-widest shadow-sm shadow-amber-200 active:scale-95 transition-transform"
                        >
                          <Trash2 size={12} /> Merma
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ... Modals (Keeping exactly the same logic) ... */}
      {isCatModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-[1.5rem] sm:rounded-[2rem] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[85vh] text-pos-text animate-in zoom-in-95 duration-200">
            <div className="p-5 sm:p-7 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white text-pos-accent rounded-xl flex items-center justify-center shadow-sm border border-slate-100">
                  <ListTree size={20} />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-lg sm:text-xl uppercase tracking-tight leading-none mb-1">Categorías</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none">Gestión de agrupadores</p>
                </div>
              </div>
              <button
                onClick={() => setIsCatModalOpen(false)}
                className="p-2 text-slate-300 hover:text-slate-900 hover:bg-white rounded-xl transition-all border border-transparent hover:border-slate-100"
              >
                <X size={24} />
              </button>
            </div>
            
            <div className="p-4 sm:p-6 flex flex-col flex-1 min-h-0 bg-white">
              <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100 mb-6 shadow-sm">
                <label className="block text-[10px] font-black text-pos-accent uppercase tracking-[0.2em] mb-2.5 px-1">Nueva Categoría</label>
                <div className="flex gap-2">
                  <input
                    className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold text-pos-text outline-none focus:border-pos-accent shadow-inner placeholder:text-slate-300"
                    placeholder="Ej: Accesorios, Bebidas..."
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddCategory()}
                  />
                  <button
                    onClick={handleAddCategory}
                    className="bg-pos-accent px-5 rounded-xl font-black text-white hover:bg-emerald-500 transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
                  >
                    <Plus size={20} />
                  </button>
                </div>
              </div>
  
              <div className="flex-1 flex flex-col min-h-0">
                <div className="relative mb-4 group">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-pos-accent transition-colors" size={18} />
                  <input
                    className="w-full bg-white border border-slate-200 rounded-xl py-3 pl-11 pr-4 text-sm font-bold text-pos-text placeholder:text-slate-300 focus:border-pos-accent outline-none shadow-sm transition-all"
                    placeholder="FILTRAR..."
                    value={catSearchTerm}
                    onChange={(e) => setCatSearchTerm(e.target.value)}
                  />
                </div>
  
                <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 custom-scrollbar">
                  {filteredCategories.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-slate-300">
                      <ListTree size={48} className="mb-4 opacity-10" />
                      <p className="text-[10px] font-black uppercase tracking-widest">No se encontraron resultados</p>
                    </div>
                  ) : (
                    filteredCategories.map((cat) => (
                      <div
                        key={cat}
                        className="flex justify-between items-center bg-white p-4 rounded-2xl border border-slate-100 group hover:border-pos-accent/30 hover:shadow-md transition-all"
                      >
                        {editingCatName?.old === cat ? (
                          <div className="flex-1 flex gap-1.5 sm:gap-2 min-w-0">
                            <input 
                              autoFocus
                              className="flex-1 min-w-0 bg-slate-50 border border-pos-accent rounded-lg px-2 sm:px-4 py-2 text-sm outline-none font-black text-pos-accent shadow-inner"
                              value={editingCatName.new}
                              onChange={(e) => setEditingCatName({...editingCatName, new: e.target.value})}
                              onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleRenameCategory();
                                  if (e.key === 'Escape') setEditingCatName(null);
                              }}
                            />
                            <button onClick={handleRenameCategory} className="p-2 sm:p-2.5 bg-pos-accent text-white rounded-xl hover:bg-emerald-500 shadow-md shrink-0">
                              <Save size={18} />
                            </button>
                            <button onClick={() => setEditingCatName(null)} className="p-2 sm:p-2.5 bg-slate-100 text-slate-400 rounded-xl hover:bg-slate-200 shrink-0">
                              <X size={18} />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex flex-col min-w-0">
                              <span className="font-black text-slate-800 text-base sm:text-lg uppercase tracking-tight truncate">{cat}</span>
                              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{products.filter(p => p.category === cat).length} productos</span>
                            </div>
                            <div className="flex gap-2 shrink-0">
                              <button
                                onClick={() => setEditingCatName({ old: cat, new: cat })}
                                className="p-2.5 text-slate-400 hover:text-pos-accent hover:bg-emerald-50 rounded-xl transition-all border border-transparent hover:border-emerald-100"
                                title="Renombrar"
                              >
                                <Edit size={18} />
                              </button>
                              <button
                                onClick={() => handleDeleteCategory(cat)}
                                className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all border border-transparent hover:border-red-100"
                                title="Eliminar"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <ProductModal
          editingProduct={editingProduct}
          setEditingProduct={setEditingProduct}
          isModalOpen={isModalOpen}
          setIsModalOpen={setIsModalOpen}
          categories={categories}
          products={products}
          handleSave={handleSave}
          isLoading={loading}
          onCreateCategory={handleCreateCategory}
        />
      )}
      {/* QUICK STOCK ADJUSTMENT MODAL */}
      <AnimatePresence>
        {stockAdjustment && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setStockAdjustment(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden flex flex-col p-8 text-pos-text"
            >
              <div
                className={`mb-6 p-4 rounded-full self-center ${stockAdjustment.type === "surtir" ? "bg-emerald-50 text-emerald-500" : "bg-amber-50 text-amber-500"}`}
              >
                {stockAdjustment.type === "surtir" ? (
                  <ArrowUpCircle size={48} />
                ) : (
                  <ArrowDownCircle size={48} />
                )}
              </div>

              <h3 className="text-xl font-black text-center mb-1 uppercase tracking-tight">
                {stockAdjustment.type === "surtir"
                  ? "Surtir Producto"
                  : "Registrar Merma"}
              </h3>
              <p className="text-slate-500 font-medium text-center mb-6">
                {stockAdjustment.product.name}
              </p>

              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 mb-6 font-bold text-center">
                <span className="text-slate-400 text-xs uppercase block mb-1">
                  Stock Actual
                </span>
                <span className="text-2xl font-mono text-slate-700">
                  {stockAdjustment.product.stock} {stockAdjustment.product.unit}
                </span>
              </div>

              <div className="mb-8">
                <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2 pl-2">
                  Cantidad a{" "}
                  {stockAdjustment.type === "surtir" ? "agregar" : "quitar"}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  className="w-full h-16 bg-white border-2 border-slate-200 focus:border-pos-accent rounded-2xl text-3xl font-mono font-bold text-center outline-none transition-all"
                  placeholder="0"
                  value={formatInputNumber(adjustmentQty)}
                  onChange={(e) => setAdjustmentQty(e.target.value.replace(/\D/g, ''))}
                  onKeyDown={(e) => e.key === "Enter" && handleStockAdjust()}
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setStockAdjustment(null)}
                  className="flex-1 py-4 bg-slate-100 hover:bg-slate-200 text-slate-600 font-black rounded-2xl transition-all uppercase tracking-widest text-xs"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleStockAdjust}
                  disabled={isSubmittingStock}
                  className={`flex-1 py-4 font-black rounded-2xl transition-all shadow-lg text-white uppercase tracking-widest text-xs flex items-center justify-center gap-2 ${isSubmittingStock ? 'bg-slate-400 cursor-not-allowed' : (stockAdjustment.type === "surtir" ? "bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/20" : "bg-amber-500 hover:bg-amber-600 shadow-amber-500/20")}`}
                >
                  {isSubmittingStock ? (
                      <>
                        <Loader2 className="animate-spin" size={14} />
                        <span>Procesando...</span>
                      </>
                  ) : "Confirmar"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ProductList;
