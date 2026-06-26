import React, { useRef, useEffect, useMemo, useState } from "react";
import { BarcodeScannerModal } from "./BarcodeScannerModal";
import { Product, UnitType, ProductType, ComboItem } from "../types";
import {
  X,
  Save,
  Barcode,
  Boxes,
  DollarSign,
  Layers,
  Box,
  Plus,
  Trash2,
  ScanLine,
  ToggleLeft,
  Package,
  Loader2
} from "lucide-react";
import SearchableSelect from "./SearchableSelect";
import { formatCurrency, formatInputNumber, parseInputNumber } from "../utils/format";

interface ProductModalProps {
  editingProduct: Partial<Product>;
  setEditingProduct: React.Dispatch<React.SetStateAction<Partial<Product>>>;
  isModalOpen: boolean;
  setIsModalOpen: (open: boolean) => void;
  categories: string[];
  products: Product[];
  handleSave: () => void;
  isLoading: boolean;
  onCreateCategory?: (name: string) => void;
}

const ProductModal: React.FC<ProductModalProps> = React.memo(({
  editingProduct,
  setEditingProduct,
  isModalOpen,
  setIsModalOpen,
  categories,
  products,
  handleSave,
  isLoading,
  onCreateCategory
}) => {
  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const modalScrollRef = useRef<HTMLDivElement>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  
  useEffect(() => {
    if (isModalOpen && !editingProduct.name) {
      setTimeout(() => barcodeInputRef.current?.focus(), 100);
    }
  }, [isModalOpen, editingProduct.name]);
  
  const productsMap = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach(p => map.set(p.id, p));
    return map;
  }, [products]);

  const comboOptions = useMemo(() => {
    return products
      .filter(
        (p) =>
          p.id !== editingProduct.id && 
          (editingProduct.type === "combo" ? p.type !== "composite" : p.type === "insumo")
      )
      .map((p) => ({
        label: p.name,
        value: p.id,
        description: `Stock: ${p.stock} | Costo: ${formatCurrency(
          p.cost,
        )}`,
      }));
  }, [products, editingProduct.id, editingProduct.type]);

  const estimatedCost = useMemo(() => {
    if (
      (editingProduct.type !== "combo" && editingProduct.type !== "composite") ||
      !editingProduct.comboItems
    )
      return 0;
    return editingProduct.comboItems.reduce((acc, item) => {
      const p = productsMap.get(item.productId);
      return acc + (p?.cost || 0) * item.quantity;
    }, 0);
  }, [editingProduct.comboItems, editingProduct.type, productsMap]);

  useEffect(() => {
    if (isModalOpen && (editingProduct.type === "combo" || editingProduct.type === "composite")) {
      if (estimatedCost !== editingProduct.cost) {
        setEditingProduct((prev) => ({ ...prev, cost: estimatedCost }));
      }
    }
  }, [estimatedCost, isModalOpen]);

  // Handle Insumo specific defaults
  useEffect(() => {
    if (isModalOpen && editingProduct.type === "insumo") {
      if (editingProduct.category !== "Insumos") {
        setEditingProduct((prev) => ({ ...prev, category: "Insumos" }));
      }
    } else if (isModalOpen && editingProduct.type !== "insumo") {
      if (editingProduct.is_sellable === false) {
        setEditingProduct((prev) => ({ ...prev, is_sellable: true }));
      }
    }
  }, [editingProduct.type, isModalOpen]);

  const generateBarcode = () => {
    const random = Math.floor(Math.random() * 1000000000000)
      .toString()
      .padStart(12, "7");
    setEditingProduct({ ...editingProduct, barcode: random });
  };

  const disableScroll = (e: React.WheelEvent<HTMLInputElement>) =>
    e.currentTarget.blur();
    
  const disableArrows = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") e.preventDefault();
  };

  const addComboItem = (productId: string) => {
    const currentItems = editingProduct.comboItems || [];
    const existing = currentItems.find((i) => i.productId === productId);
    let newItems;
    if (existing) {
      newItems = currentItems.map((i) =>
        i.productId === productId ? { ...i, quantity: i.quantity + 1 } : i
      );
    } else {
      newItems = [...currentItems, { productId, quantity: 1 }];
    }
    setEditingProduct({ ...editingProduct, comboItems: newItems });
  };

  const removeComboItem = (productId: string) => {
    const currentItems = editingProduct.comboItems || [];
    setEditingProduct({
      ...editingProduct,
      comboItems: currentItems.filter((i) => i.productId !== productId),
    });
  };

  const updateComboQty = (productId: string, qty: number) => {
    const currentItems = editingProduct.comboItems || [];
    setEditingProduct({
      ...editingProduct,
      comboItems: currentItems.map((i) =>
        i.productId === productId ? { ...i, quantity: qty } : i
      ),
    });
  };

  const getComboEstimatedCost = () => {
    return estimatedCost;
  };

  if (!isModalOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-pos-bg border border-slate-200 rounded-[1.5rem] sm:rounded-[2rem] w-full max-w-4xl shadow-2xl flex flex-col max-h-[95vh] sm:max-h-[90vh] text-pos-text overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-5 sm:p-7 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white text-pos-accent rounded-xl sm:rounded-2xl flex items-center justify-center shadow-sm border border-slate-100">
              <Package size={24} className="sm:hidden" />
              <Package size={28} className="hidden sm:block" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-none mb-1 sm:mb-1.5">
                {editingProduct.id?.includes("1") && editingProduct.id.length > 10 ? "Nuevo Producto" : "Editar Producto"}
              </h2>
              <p className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase tracking-widest leading-none">
                {editingProduct.id ? `ID: ${editingProduct.id.slice(-8).toUpperCase()}` : "Formulario de Registro"}
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsModalOpen(false)}
            className="p-2 text-slate-300 hover:text-slate-900 hover:bg-white rounded-xl transition-all border border-transparent hover:border-slate-100"
          >
            <X size={24} />
          </button>
        </div>

        <div 
          ref={modalScrollRef}
          className="p-5 sm:p-8 overflow-y-auto flex-1 bg-pos-bg"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 sm:gap-12">
            {/* Left Column */}
            <div className="space-y-6 sm:space-y-8">
              <div className="bg-slate-50/50 p-5 rounded-2xl border border-slate-100 shadow-sm">
                <label className="block text-xs font-black text-pos-accent mb-3 flex items-center gap-2 uppercase tracking-widest">
                  <ScanLine size={14} />
                  Código de Barras
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      ref={barcodeInputRef}
                      value={editingProduct.barcode || ""}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          barcode: e.target.value,
                        })
                      }
                      placeholder="Escanea o escribe..."
                      className="w-full bg-white border border-slate-200 rounded-xl p-3.5 pl-11 text-pos-text focus:border-pos-accent outline-none font-mono tracking-wider text-base sm:text-lg transition-all placeholder:text-slate-300 shadow-inner"
                      autoComplete="off"
                    />
                    <Barcode
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-300"
                      size={20}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsScannerOpen(true)}
                    className="bg-white border border-slate-200 p-3.5 rounded-xl text-slate-400 hover:text-pos-accent hover:bg-slate-50 transition-all shadow-sm active:scale-95 flex items-center justify-center shrink-0"
                    title="Escanear con Cámara de Celular"
                  >
                    <ScanLine size={20} className="text-pos-accent animate-pulse" />
                  </button>
                  <button
                    type="button"
                    onClick={generateBarcode}
                    className="bg-white border border-slate-200 p-3.5 rounded-xl text-slate-400 hover:text-pos-accent hover:bg-slate-50 transition-all shadow-sm active:scale-95 shrink-0"
                    title="Generar Aleatorio"
                  >
                    <Boxes size={20} />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-600 mb-3 uppercase tracking-widest">
                  Nombre del Producto
                </label>
                <input
                  value={editingProduct.name || ""}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      name: e.target.value,
                    })
                  }
                  className="w-full bg-white border border-slate-200 rounded-xl p-3.5 text-base sm:text-lg text-slate-900 font-bold focus:border-pos-accent outline-none transition-all shadow-sm"
                  placeholder="NOMBRE DEL PRODUCTO"
                />
              </div>

              <div className="bg-slate-50/50 p-5 rounded-2xl border border-slate-100 shadow-sm">
                <label className="block text-xs font-black text-slate-600 mb-4 uppercase tracking-widest flex items-center gap-2">
                  <Layers size={14} />
                  Tipo de Producto
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { id: "single", label: "Simple", icon: <Package size={14} /> },
                    { id: "combo", label: "Combo/Pack", icon: <Boxes size={14} /> },
                    { id: "insumo", label: "Insumo", icon: <Layers size={14} /> },
                    { id: "composite", label: "Compuesto", icon: <Box size={14} /> },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setEditingProduct({
                          ...editingProduct,
                          type: t.id as any,
                          isWeighable: false,
                          stock: t.id === "combo" || t.id === "composite" ? 0 : editingProduct.stock,
                        })
                      }
                      className={`flex items-center gap-2.5 p-3.5 rounded-xl border-2 transition-all font-black text-[10px] uppercase tracking-wider ${
                        editingProduct.type === t.id
                          ? "border-pos-accent bg-white text-pos-accent shadow-md"
                          : "border-transparent bg-white text-slate-400 hover:border-slate-100 shadow-sm"
                      }`}
                    >
                      <span className={editingProduct.type === t.id ? "text-pos-accent" : "text-slate-300"}>
                        {t.icon}
                      </span>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {editingProduct.type === "insumo" && (
                <div className="bg-slate-50/50 p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="block font-black text-xs text-slate-900 uppercase tracking-widest">Vender en POS</span>
                      <p className="text-[10px] text-slate-400 mt-0.5">Habilitar visibilidad en la caja principal</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingProduct({ ...editingProduct, is_sellable: !editingProduct.is_sellable })}
                      className={`relative w-12 h-6 rounded-full transition-colors ${
                        editingProduct.is_sellable ? "bg-pos-accent" : "bg-slate-200"
                      }`}
                    >
                      <div
                        className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all shadow-sm ${
                          editingProduct.is_sellable ? "right-1" : "left-1"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100 shadow-sm">
                  <label className="block text-[10px] font-black text-slate-500 mb-2.5 uppercase tracking-[0.1em]">
                    Costo Compra
                  </label>
                  <div className="relative">
                    <DollarSign
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      size={18}
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatInputNumber((editingProduct.cost || 0).toString())}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          cost: parseInputNumber(e.target.value),
                        })
                      }
                      className="w-full bg-white border border-slate-200 rounded-xl p-3.5 pl-10 text-lg text-slate-900 focus:border-pos-accent outline-none font-black tracking-tighter"
                      placeholder="0"
                    />
                  </div>
                  {(editingProduct.type === "combo" || editingProduct.type === "composite") && (
                    <div className="text-[10px] text-slate-400 mt-2 font-bold uppercase tracking-widest text-right">
                      Sugerido: {formatCurrency(getComboEstimatedCost())}
                    </div>
                  )}
                </div>

                <div className="bg-emerald-50/30 p-4 rounded-2xl border border-emerald-100 shadow-sm">
                  <label className="block text-[10px] font-black text-emerald-600 mb-2.5 uppercase tracking-[0.1em]">
                    Precio Venta
                  </label>
                  <div className="relative">
                    <DollarSign
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-400"
                      size={18}
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatInputNumber((editingProduct.price || 0).toString())}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          price: parseInputNumber(e.target.value),
                        })
                      }
                      className="w-full bg-white border border-emerald-100 rounded-xl p-3.5 pl-10 text-lg text-emerald-600 focus:border-emerald-500 outline-none font-black tracking-tighter"
                      placeholder="0"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-teal-50/50 p-5 rounded-2xl border border-teal-100 shadow-sm">
                <div className="flex items-center gap-2 mb-3">
                  <ToggleLeft size={18} className="text-teal-600" />
                  <label className="text-[10px] font-black text-teal-600 uppercase tracking-widest">
                    Precio Mayorista
                  </label>
                </div>
                <div className="relative">
                  <DollarSign
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-teal-400"
                    size={18}
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatInputNumber((editingProduct.wholesalePrice || 0).toString())}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        wholesalePrice: parseInputNumber(e.target.value),
                      })
                    }
                    className="w-full bg-white border border-teal-100 rounded-xl p-3.5 pl-10 text-lg text-teal-700 focus:border-teal-500 outline-none font-black tracking-tighter"
                    placeholder="0"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-600 mb-3 uppercase tracking-widest">
                  Categoría
                </label>
                <SearchableSelect
                  options={categories.map((cat) => ({
                    label: cat,
                    value: cat,
                  }))}
                  value={editingProduct.category || ""}
                  onChange={(val) =>
                    setEditingProduct({ ...editingProduct, category: val })
                  }
                  placeholder="SELECCIONAR CATEGORÍA"
                  searchPlaceholder="BUSCAR O CREAR CATEGORÍA..."
                  onCreateOption={onCreateCategory}
                  createLabel="NUEVA CATEGORÍA"
                  onOpen={() => {
                      setTimeout(() => {
                          if (modalScrollRef.current) {
                              modalScrollRef.current.scrollTo({
                                  top: modalScrollRef.current.scrollHeight,
                                  behavior: "smooth"
                              });
                          }
                      }, 150);
                  }}
                />
              </div>
            </div>

            {/* Right Column */}
            <div className="bg-slate-50/50 rounded-2xl p-5 sm:p-8 border border-slate-100 shadow-inner">
              {editingProduct.type === "combo" || editingProduct.type === "composite" ? (
                <div className="h-full flex flex-col">
                  <div className="mb-6 flex items-center gap-3">
                    <div className="w-10 h-10 bg-white rounded-xl shadow-sm border border-slate-100 flex items-center justify-center text-purple-600">
                      {editingProduct.type === "combo" ? <Boxes size={22} /> : <Box size={22} />}
                    </div>
                    <div>
                      <h3 className="font-black text-slate-900 text-sm uppercase tracking-wider">
                        {editingProduct.type === "combo" ? "Contenido del Combo" : "Insumos Utilizados"}
                      </h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">
                        {editingProduct.type === "combo" ? "Productos que componen este pack" : "Materiales necesarios"}
                      </p>
                    </div>
                  </div>

                  <div className="mb-6">
                    <SearchableSelect
                      options={comboOptions}
                      value=""
                      onChange={(val) => {
                        if (val) addComboItem(val);
                      }}
                      placeholder="BUSCAR ITEM PARA AGREGAR..."
                      searchPlaceholder="ESCRIBE EL NOMBRE..."
                      icon={<Plus size={18} />}
                    />
                  </div>

                  <div className="flex-1 overflow-y-auto min-h-[300px] space-y-3 bg-white/50 p-3 rounded-2xl border border-dashed border-slate-200">
                    {(editingProduct.comboItems || []).length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-300">
                        <Plus size={40} className="mb-4 opacity-10" />
                        <p className="text-xs font-bold uppercase tracking-widest">No hay items agregados aún</p>
                      </div>
                    ) : (
                      (editingProduct.comboItems || []).map((item, idx) => {
                        const prod = productsMap.get(item.productId);
                        
                        return (
                          <div
                            key={idx}
                            className={`flex justify-between items-center p-3.5 rounded-xl border-2 transition-all ${!prod ? "bg-red-50 border-red-100" : "bg-white border-white shadow-sm"}`}
                          >
                            <div className="text-sm min-w-0 flex-1 flex flex-col mr-3">
                              <span className={`font-bold truncate uppercase ${!prod ? "text-red-600" : "text-slate-800"}`}>
                                {prod ? prod.name : `ITEM ELIMINADO`}
                              </span>
                              {!prod && <span className="text-[9px] text-red-400 font-bold">ERROR: ELIMINE ESTE ITEM</span>}
                              {prod && <span className="text-[10px] text-slate-400 font-bold">{formatCurrency(prod.cost)} / {prod.unit}</span>}
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 rounded-lg px-2">
                                <input
                                  type="number"
                                  className="w-14 bg-transparent border-none p-1.5 text-center text-pos-text font-black text-sm outline-none"
                                  value={item.quantity}
                                  onChange={(e) =>
                                    updateComboQty(
                                      item.productId,
                                      parseFloat(e.target.value),
                                    )
                                  }
                                  onWheel={disableScroll}
                                  onKeyDown={disableArrows}
                                />
                                <span className="text-[9px] font-black text-slate-400 uppercase">
                                  {prod?.unit || "und"}
                                </span>
                              </div>
                              <button
                                onClick={() => removeComboItem(item.productId)}
                                className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-8">
                  <div className="flex items-center gap-3 text-emerald-600">
                    <div className="w-10 h-10 bg-white rounded-xl shadow-sm border border-emerald-100 flex items-center justify-center">
                      <Box size={22} />
                    </div>
                    <h3 className="font-black text-sm uppercase tracking-widest">Control de Inventario</h3>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-3 uppercase tracking-widest">
                      Stock Disponible
                    </label>
                    <div className="relative group">
                      <Package className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 transition-colors group-focus-within:text-pos-accent" size={24} />
                      <input
                        type="number"
                        step={editingProduct.isWeighable ? "0.001" : "1"}
                        value={editingProduct.stock || ""}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            stock: parseFloat(e.target.value),
                          })
                        }
                        className="w-full bg-white border border-slate-200 rounded-2xl p-4 pl-14 text-2xl text-slate-900 focus:border-pos-accent outline-none font-black tracking-tighter shadow-sm"
                        placeholder="0"
                        onWheel={disableScroll}
                        onKeyDown={disableArrows}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-3 uppercase tracking-widest">
                      Alerta de Stock Mínimo
                    </label>
                    <input
                      type="number"
                      value={editingProduct.min_stock || ""}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          min_stock: parseFloat(e.target.value),
                        })
                      }
                      className="w-full bg-white border border-slate-200 rounded-2xl p-4 text-xl text-slate-900 focus:border-pos-accent outline-none font-black tracking-tighter shadow-sm"
                      placeholder="1"
                      onWheel={disableScroll}
                      onKeyDown={disableArrows}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-3 uppercase tracking-widest">
                      Unidad de Medida
                    </label>
                    <SearchableSelect 
                      options={[
                        { label: "UNIDAD (u)", value: "u" },
                        { label: "KILOGRAMO (kg)", value: "kg" },
                        { label: "GRAMO (g)", value: "g" },
                        { label: "LITRO (l)", value: "l" },
                        { label: "PAQUETE (pack)", value: "pack" }
                      ]}
                      value={editingProduct.unit || "u"}
                      onChange={(val) => setEditingProduct({ ...editingProduct, unit: val as any })}
                      placeholder="SELECCIONAR UNIDAD"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setEditingProduct({
                        ...editingProduct,
                        isWeighable: !editingProduct.isWeighable,
                      })
                    }
                    className={`w-full flex items-center gap-4 p-5 rounded-2xl border-2 transition-all group ${
                      editingProduct.isWeighable 
                      ? "bg-pos-accent border-pos-accent text-white shadow-lg shadow-teal-500/20" 
                      : "bg-white border-slate-100 text-slate-400 hover:border-slate-200 shadow-sm"
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-colors ${
                      editingProduct.isWeighable ? "bg-white border-white text-pos-accent" : "bg-slate-50 border-slate-100 text-slate-300"
                    }`}>
                      <ScanLine size={24} />
                    </div>
                    <div className="text-left">
                      <span className={`block font-black text-sm uppercase tracking-widest ${editingProduct.isWeighable ? "text-white" : "text-slate-700"}`}>
                        Producto Pesable
                      </span>
                      <span className={`text-[10px] font-bold ${editingProduct.isWeighable ? "text-white/80" : "text-slate-400"}`}>
                        REQUIERE USO DE BALANZA AL VENDER
                      </span>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-8 border-t border-slate-100 bg-slate-50/80 flex flex-col sm:flex-row justify-end gap-3 rounded-b-[1.5rem] sm:rounded-b-[2rem] shrink-0">
          <button
            onClick={() => setIsModalOpen(false)}
            className="flex-1 sm:flex-none px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] text-slate-400 hover:text-slate-600 hover:bg-white transition-all order-2 sm:order-1"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={isLoading}
            className="flex-1 sm:flex-none px-10 py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] bg-pos-accent hover:bg-emerald-500 text-white flex items-center justify-center gap-3 shadow-xl shadow-emerald-500/20 transition-all disabled:opacity-50 active:scale-95 order-1 sm:order-2"
          >
            {isLoading ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
            Guardar Producto
          </button>
        </div>
      </div>

      {/* MOBILE BARCODE REGISTRATION SCANNER */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={(scannedBarcode) => {
          setEditingProduct((prev) => ({ ...prev, barcode: scannedBarcode }));
          setIsScannerOpen(false);
        }}
        title="Escanear Código de Barras"
        placeholderText="Enfoque el código de barras del producto"
      />
    </div>
  );
});

export default ProductModal;
