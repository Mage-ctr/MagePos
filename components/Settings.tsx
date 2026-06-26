import React, { useState, useEffect, useRef } from 'react';
import { Save, Printer, Usb, Ticket, Lock, Tag, Store, Monitor, Plus, Trash2, X, Search, CheckCircle, Image as ImageIcon, Upload, ShieldAlert, Percent, Loader2 } from 'lucide-react';
import { APP_CONFIG } from '../constants';
import { StorageService } from '../services/storage';
import { Promotion, Product, AppConfig } from '../types';
import { formatCurrency } from '../utils/format';
import { useNotification } from '../context/NotificationContext';
import SearchableSelect from './SearchableSelect';

type TabType = 'general' | 'devices' | 'promotions';

// --- SUB-COMPONENTS TO PREVENT NESTING ERRORS ---

const ActionSaveButton = ({ onClick, isSaving, hasUnsavedChanges }: { onClick: () => void, isSaving: boolean, hasUnsavedChanges: boolean }) => (
    <div className="flex justify-end sticky bottom-4 z-10 w-full mt-8 pointer-events-none">
        <div className="pointer-events-auto flex flex-col items-center gap-3">
            {hasUnsavedChanges && (
                <div className="bg-amber-100 text-amber-800 px-4 py-2 rounded-xl text-xs font-bold border border-amber-200 shadow-xl flex items-center gap-2 animate-bounce">
                    <ShieldAlert size={14} /> Tienes cambios sin guardar
                </div>
            )}
            <button 
                onClick={onClick} 
                disabled={isSaving}
                className={`group px-12 py-5 rounded-[2.5rem] font-black text-xl flex items-center justify-center gap-4 shadow-[0_20px_60px_rgba(20,184,166,0.3)] transition-all active:scale-95 ${
                    isSaving 
                        ? 'bg-slate-100 text-slate-400' 
                        : hasUnsavedChanges 
                            ? 'bg-pos-accent text-white hover:bg-teal-600 ring-8 ring-pos-accent/15' 
                            : 'bg-slate-800 text-white hover:bg-slate-900 pointer-events-none opacity-40'
                }`}
            >
                {isSaving ? <Loader2 className="animate-spin" size={28} /> : <Save size={28} className="group-hover:scale-110 transition-transform"/>} 
                {isSaving ? 'Guardando...' : 'GUARDAR CAMBIOS'}
            </button>
        </div>
    </div>
);

const GeneralSettingsTab = ({
  storeName, setStoreName, address, setAddress, phone, setPhone,
  taxRate, setTaxRate, enableTax, setEnableTax, wholesalePass, setWholesalePass,
  refundPass, setRefundPass, allowCashierInventory, setAllowCashierInventory,
  allowManualPriceEdit, setAllowManualPriceEdit,
  logoPreview, handleLogoUpload, handleRemoveLogo,
  receiptConfig, setReceiptConfig, handleSaveGeneral, isSaving, hasUnsavedChanges,
  bgType, setBgType, bgColor, setBgColor, bgImage, setBgImage
}: any) => (
  <div className="max-w-4xl space-y-8 animate-in fade-in slide-in-from-bottom-4 pb-24 md:pb-0">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-6">
              <h3 className="text-lg font-bold text-pos-text mb-4 flex items-center gap-2"><Store size={20} className="text-pos-accent"/> Datos del Negocio</h3>
              
              <div className="mb-6 bg-slate-50 rounded-xl p-4 border border-slate-200 flex flex-col sm:flex-row items-center gap-4">
                    <div className="w-20 h-20 bg-slate-100 rounded-lg flex items-center justify-center border border-slate-200 overflow-hidden relative group shrink-0">
                        {logoPreview ? (
                            <>
                                <img src={logoPreview} alt="Logo" className="w-full h-full object-contain" />
                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <button onClick={handleRemoveLogo} className="text-white bg-red-500 p-1 rounded-full"><X size={14}/></button>
                                </div>
                            </>
                        ) : (
                            <ImageIcon size={24} className="text-slate-400" />
                        )}
                    </div>
                    <div className="flex-1 w-full text-center sm:text-left">
                        <label className="block text-sm font-bold text-slate-700 mb-1">Logo del Ticket</label>
                        <p className="text-xs text-slate-500 mb-2">Se subirá a la nube (Supabase). Formatos: JPG, PNG.</p>
                        <div className="relative inline-block">
                            <input 
                                type="file" 
                                accept="image/*" 
                                onChange={handleLogoUpload}
                                className="hidden" 
                                id="logo-upload" 
                            />
                            <label 
                                htmlFor="logo-upload"
                                className="inline-flex items-center gap-2 px-3 py-2 bg-slate-200 hover:bg-slate-300 rounded-lg text-xs font-bold text-slate-700 cursor-pointer transition-colors"
                            >
                                <Upload size={14} /> Seleccionar Archivo
                            </label>
                        </div>
                    </div>
              </div>

              <div className="space-y-4">
                  <div>
                      <label className="text-sm text-slate-500">Nombre Comercial</label>
                      <input value={storeName} onChange={e => setStoreName(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-pos-text mt-1" />
                  </div>
                  <div>
                      <label className="text-sm text-slate-500">Dirección</label>
                      <input value={address} onChange={e => setAddress(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-pos-text mt-1" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                      <div>
                          <label className="text-sm text-slate-500">Teléfono</label>
                          <input value={phone} onChange={e => setPhone(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-pos-text mt-1" />
                      </div>
                      <div>
                          <label className="text-sm text-slate-500">IVA Defecto (%)</label>
                          <input 
                              type="number" 
                              value={taxRate} 
                              onChange={e => setTaxRate(parseFloat(e.target.value))} 
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-pos-text mt-1" 
                              onWheel={(e) => e.currentTarget.blur()}
                              onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }}
                          />
                      </div>
                  </div>
                  
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex justify-between items-center mt-2">
                      <div>
                          <div className="flex items-center gap-2 font-bold text-pos-text text-sm">
                              <Percent size={16} className="text-pos-accent"/> Habilitar Impuestos (IVA)
                          </div>
                          <div className="text-xs text-slate-500">Si se desactiva, los impuestos serán $0 en el POS</div>
                      </div>
                      <div onClick={() => setEnableTax(!enableTax)} className={`w-12 h-6 rounded-full p-1 cursor-pointer transition-colors ${enableTax ? 'bg-pos-accent' : 'bg-slate-300'}`}>
                          <div className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform ${enableTax ? 'translate-x-6' : 'translate-x-0'}`}></div>
                      </div>
                  </div>
              </div>
          </div>
          
          <div className="flex flex-col gap-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-6">
                   <h3 className="text-lg font-bold text-pos-text mb-4 flex items-center gap-2"><ShieldAlert size={20} className="text-red-500"/> Seguridad y Permisos</h3>
                   <div className="space-y-4">
                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex justify-between items-center mb-2">
                          <div>
                              <div className="flex items-center gap-2 font-bold text-pos-text text-sm">
                                  <Store size={16} className="text-pos-accent"/> Inventario para Cajeros
                              </div>
                              <div className="text-xs text-slate-500">¿Permitir a cajeros ver y surtir productos?</div>
                          </div>
                          <div onClick={() => setAllowCashierInventory(!allowCashierInventory)} className={`w-12 h-6 rounded-full p-1 cursor-pointer transition-colors ${allowCashierInventory ? 'bg-pos-accent' : 'bg-slate-300'}`}>
                              <div className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform ${allowCashierInventory ? 'translate-x-6' : 'translate-x-0'}`}></div>
                          </div>
                      </div>

                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex justify-between items-center mb-2">
                          <div>
                              <div className="flex items-center gap-2 font-bold text-pos-text text-sm">
                                  <Tag size={16} className="text-pos-accent"/> Edición de Precios
                              </div>
                              <div className="text-xs text-slate-500">¿Permitir editar precio manualmente en el POS?</div>
                          </div>
                          <div onClick={() => setAllowManualPriceEdit(!allowManualPriceEdit)} className={`w-12 h-6 rounded-full p-1 cursor-pointer transition-colors ${allowManualPriceEdit ? 'bg-pos-accent' : 'bg-slate-300'}`}>
                              <div className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform ${allowManualPriceEdit ? 'translate-x-6' : 'translate-x-0'}`}></div>
                          </div>
                      </div>

                      <div>
                          <label className="text-sm text-slate-500 flex items-center gap-2"><Lock size={14}/> Clave Precios Mayorista</label>
                          <p className="text-xs text-slate-500 mb-1">Para activar el interruptor en el POS</p>
                          <input type="password" value={wholesalePass} onChange={e => setWholesalePass(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-pos-text mt-1" />
                      </div>
                      <div>
                          <label className="text-sm text-slate-500 flex items-center gap-2"><Lock size={14}/> Clave Devoluciones / Merma</label>
                          <p className="text-xs text-slate-500 mb-1">Para autorizar reembolsos en historial</p>
                          <input type="password" value={refundPass} onChange={e => setRefundPass(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-pos-text mt-1" />
                      </div>
                   </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-6">
                  <h3 className="text-lg font-bold text-pos-text mb-4 flex items-center gap-2"><Ticket size={20} className="text-amber-500"/> Diseño del Ticket</h3>
                  <div className="space-y-3">
                      {[
                          { label: 'Mostrar Nombre', key: 'showName' },
                          { label: 'Mostrar Dirección', key: 'showAddress' },
                          { label: 'Mostrar Teléfono', key: 'showPhone' }
                      ].map((opt) => (
                          <div key={opt.key} onClick={() => setReceiptConfig({...receiptConfig, [opt.key]: !receiptConfig[opt.key as keyof typeof receiptConfig]})} className="flex justify-between items-center p-3 bg-slate-50 rounded-lg border border-slate-200 cursor-pointer">
                              <span className="text-slate-700">{opt.label}</span>
                              <div className={`w-5 h-5 rounded border flex items-center justify-center ${receiptConfig[opt.key as keyof typeof receiptConfig] ? 'bg-pos-accent border-pos-accent' : 'border-slate-300'}`}>
                                  {receiptConfig[opt.key as keyof typeof receiptConfig] && <CheckCircle size={14} className="text-white"/>}
                              </div>
                          </div>
                      ))}
                      
                      <div className="mt-4">
                          <label className="text-sm text-slate-500">Pie de Página</label>
                          <textarea value={receiptConfig.footerMessage} onChange={e => setReceiptConfig({...receiptConfig, footerMessage: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-pos-text mt-1 h-20 resize-none"/>
                      </div>
                  </div>
              </div>

              {/* Personalizar Fondo */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-6">
                  <h3 className="text-lg font-bold text-pos-text mb-4 flex items-center gap-2">
                      <ImageIcon size={20} className="text-purple-500"/> Personalizar Fondo
                  </h3>
                  
                  {/* Mode Selector */}
                  <div className="flex bg-slate-100 rounded-xl p-1 mb-4">
                      <button 
                          type="button"
                          onClick={() => setBgType('color')}
                          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${bgType === 'color' ? 'bg-white text-pos-text shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                      >
                          Color Sólido
                      </button>
                      <button 
                          type="button"
                          onClick={() => setBgType('image')}
                          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${bgType === 'image' ? 'bg-white text-pos-text shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                      >
                          Imagen de Fondo
                      </button>
                  </div>

                  {bgType === 'color' ? (
                      <div className="space-y-4">
                          {/* Color presets */}
                          <div>
                              <label className="text-xs font-bold text-slate-500 block mb-2">Paleta de Colores Básica</label>
                              <div className="flex flex-wrap gap-2">
                                  {[
                                      { name: 'Gris Claro (Por defecto)', value: '#f1f5f9' },
                                      { name: 'Indigo Claro', value: '#e0e7ff' },
                                      { name: 'Menta', value: '#ccfbf1' },
                                      { name: 'Cálido', value: '#fef3c7' },
                                      { name: 'Rosado', value: '#fce7f3' },
                                      { name: 'Obsidiana', value: '#1e293b' },
                                      { name: 'Noche', value: '#0f172a' }
                                  ].map((color) => (
                                      <button
                                          key={color.value}
                                          type="button"
                                          title={color.name}
                                          onClick={() => setBgColor(color.value)}
                                          className={`w-8 h-8 rounded-full border transition-all transform hover:scale-110 active:scale-95 ${bgColor === color.value ? 'ring-4 ring-pos-accent/30 scale-105 border-pos-accent' : 'border-slate-300'}`}
                                          style={{ backgroundColor: color.value }}
                                      />
                                  ))}
                              </div>
                          </div>

                          {/* Custom Color input */}
                          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
                              <input 
                                  type="color" 
                                  value={bgColor} 
                                  onChange={e => setBgColor(e.target.value)}
                                  className="w-10 h-10 border-0 rounded-lg cursor-pointer bg-transparent shrink-0" 
                              />
                              <div className="flex-1">
                                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">Seleccionar Color Personalizado</label>
                                  <input 
                                      type="text" 
                                      value={bgColor} 
                                      onChange={e => setBgColor(e.target.value)}
                                      className="text-xs font-mono font-bold text-slate-700 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-pos-accent focus:outline-none w-24 uppercase mt-0.5" 
                                  />
                              </div>
                          </div>
                      </div>
                  ) : (
                      <div className="space-y-4">
                          {/* Image presets */}
                          <div>
                              <label className="text-xs font-bold text-slate-500 block mb-2">Diseños Recomendados</label>
                              <div className="grid grid-cols-2 gap-2">
                                  {[
                                      { name: 'Estilo Madera', url: 'https://images.unsplash.com/photo-1589939705384-5185137a7f0f?q=80&w=1200' },
                                      { name: 'Licorería Bokeh', url: 'https://images.unsplash.com/photo-1560624052-449f5ddf0c31?q=80&w=1200' },
                                      { name: 'Abstracto Púrpura', url: 'https://images.unsplash.com/photo-1557683316-973673baf926?q=80&w=1200' },
                                      { name: 'Tienda Neón', url: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=1200' }
                                  ].map((img) => (
                                      <button
                                          key={img.url}
                                          type="button"
                                          onClick={() => setBgImage(img.url)}
                                          className={`relative h-14 rounded-xl overflow-hidden border text-left group transition-all transform hover:scale-[1.02] active:scale-98 ${bgImage === img.url ? 'ring-4 ring-pos-accent/30 border-pos-accent' : 'border-slate-200'}`}
                                      >
                                          <img src={img.url} alt={img.name} className="absolute inset-0 w-full h-full object-cover filter brightness-75 group-hover:brightness-90 transition-all" referrerPolicy="no-referrer" />
                                          <div className="absolute inset-x-2 bottom-1.5 z-10">
                                              <span className="text-[10px] font-black text-white uppercase tracking-tight drop-shadow-md">{img.name}</span>
                                          </div>
                                      </button>
                                  ))}
                                </div>
                          </div>

                          {/* Custom Image URL */}
                          <div>
                              <label className="text-xs font-bold text-slate-500 block mb-1">URL de Imagen Personalizada</label>
                              <input 
                                  type="url" 
                                  value={bgImage} 
                                  onChange={e => setBgImage(e.target.value)}
                                  placeholder="https://ejemplo.com/imagen.jpg"
                                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-pos-text mt-1 placeholder:text-slate-400" 
                              />
                              <p className="text-[10px] text-slate-400 mt-1">Cualquier enlace de imagen pública funciona.</p>
                          </div>
                      </div>
                  )}
              </div>
          </div>
      </div>
      <div className="flex justify-end sticky bottom-4 z-10 w-full mt-8 pointer-events-none">
          <div className="pointer-events-auto flex flex-col items-center gap-3">
             {hasUnsavedChanges && (
                <div className="bg-amber-100 text-amber-800 px-4 py-2 rounded-xl text-xs font-bold border border-amber-200 shadow-xl flex items-center gap-2 animate-bounce">
                    <ShieldAlert size={14} /> Tienes cambios sin guardar
                </div>
             )}
             <button 
                onClick={handleSaveGeneral} 
                disabled={isSaving}
                className={`group px-10 py-4 rounded-2xl font-black text-lg flex items-center justify-center gap-3 shadow-2xl transition-all active:scale-95 ${
                    isSaving 
                        ? 'bg-slate-100 text-slate-400' 
                        : hasUnsavedChanges 
                            ? 'bg-pos-accent text-white hover:bg-teal-600 ring-4 ring-pos-accent/20' 
                            : 'bg-slate-800 text-white hover:bg-slate-900 pointer-events-none opacity-40'
                }`}
              >
                  {isSaving ? <Loader2 className="animate-spin" size={24} /> : <Save size={24} className="group-hover:scale-110 transition-transform"/>} 
                  {isSaving ? 'Guardando...' : 'GUARDAR CAMBIOS'}
              </button>
          </div>
      </div>
  </div>
);

const DeviceSettingsTab = ({
  autoPrint, setAutoPrint, silentPrint, setSilentPrint, handleSaveGeneral, hasUnsavedChanges, isSaving
}: any) => (
  <div className="max-w-4xl space-y-8 animate-in fade-in slide-in-from-bottom-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
              <h3 className="text-lg font-bold text-pos-text mb-4 flex items-center gap-2"><Printer size={20} className="text-blue-500"/> Impresora</h3>
              <div className="space-y-4">
                 <div onClick={() => setAutoPrint(!autoPrint)} className="flex justify-between items-center p-4 bg-slate-50 rounded-lg border border-slate-200 cursor-pointer">
                     <div>
                         <div className="font-bold text-pos-text">Impresión Automática</div>
                         <div className="text-xs text-slate-500">Al cerrar la venta</div>
                     </div>
                     <div className={`w-6 h-6 rounded-full border flex items-center justify-center ${autoPrint ? 'bg-pos-success border-pos-success' : 'border-slate-300'}`}>
                          {autoPrint && <CheckCircle size={16} className="text-white"/>}
                     </div>
                 </div>
                 <div onClick={() => setSilentPrint(!silentPrint)} className="flex justify-between items-center p-4 bg-slate-50 rounded-lg border border-slate-200 cursor-pointer">
                     <div>
                         <div className="font-bold text-pos-text">Modo Silencioso / Directo</div>
                         <div className="text-xs text-slate-500">Evita diálogo del sistema (Recomendado)</div>
                     </div>
                     <div className={`w-6 h-6 rounded-full border flex items-center justify-center ${silentPrint ? 'bg-pos-success border-pos-success' : 'border-slate-300'}`}>
                          {silentPrint && <CheckCircle size={16} className="text-white"/>}
                     </div>
                 </div>
              </div>
          </div>
      </div>
      
      <div className="flex justify-end sticky bottom-4 z-10 w-full mt-8 pointer-events-none">
          <div className="pointer-events-auto flex flex-col items-center gap-3">
             {hasUnsavedChanges && (
                <div className="bg-amber-100 text-amber-800 px-4 py-2 rounded-xl text-xs font-bold border border-amber-200 shadow-xl flex items-center gap-2 animate-bounce">
                    <ShieldAlert size={14} /> Tienes cambios sin guardar
                </div>
             )}
             <button 
                onClick={handleSaveGeneral} 
                disabled={isSaving}
                className={`group px-10 py-4 rounded-2xl font-black text-lg flex items-center justify-center gap-3 shadow-2xl transition-all active:scale-95 ${
                    isSaving 
                        ? 'bg-slate-100 text-slate-400' 
                        : hasUnsavedChanges 
                            ? 'bg-pos-accent text-white hover:bg-teal-600 ring-4 ring-pos-accent/20' 
                            : 'bg-slate-800 text-white hover:bg-slate-900 pointer-events-none opacity-40'
                }`}
              >
                  {isSaving ? <Loader2 className="animate-spin" size={24} /> : <Save size={24} className="group-hover:scale-110 transition-transform"/>} 
                  {isSaving ? 'Guardando...' : 'GUARDAR CAMBIOS'}
              </button>
          </div>
      </div>
  </div>
);

const PromotionsTab = ({
  promotions, products, setEditingPromo, setPromoSearchTerm, setIsPromoModalOpen, handleDeletePromo
}: any) => (
  <div className="animate-in fade-in slide-in-from-bottom-4 pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
          <div>
              <h2 className="text-2xl font-bold text-pos-text">Promociones Activas</h2>
              <p className="text-slate-500">Gestiona descuentos automáticos</p>
          </div>
          <button 
            onClick={() => {
                setEditingPromo({ id: '', name: '', type: 'percentage', value: 0, targetType: 'category', targetIds: [], isActive: true });
                setPromoSearchTerm('');
                setIsPromoModalOpen(true);
            }}
            className="w-full sm:w-auto bg-pos-accent hover:bg-teal-600 text-white px-4 py-2 rounded-xl font-bold flex items-center justify-center gap-2"
          >
              <Plus size={20} /> Nueva Promoción
          </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {promotions.map((promo: Promotion) => (
              <div key={promo.id} className={`bg-white border ${promo.isActive ? 'border-pos-accent' : 'border-slate-200'} rounded-2xl p-5 relative group shadow-sm`}>
                  <div className="flex justify-between items-start mb-2">
                      <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${promo.type === 'percentage' ? 'bg-purple-50 text-purple-600' : 'bg-emerald-50 text-emerald-600'}`}>
                          {promo.type === 'percentage' ? 'Porcentaje' : 'Monto Fijo'}
                      </span>
                      <div className="flex gap-2">
                         <button 
                            onClick={() => { setEditingPromo(promo); setPromoSearchTerm(''); setIsPromoModalOpen(true); }}
                            className="text-slate-400 hover:text-pos-text"
                         >
                             <Tag size={16} />
                         </button>
                         <button 
                            onClick={() => handleDeletePromo(promo.id)}
                            className="text-slate-400 hover:text-red-500"
                         >
                             <Trash2 size={16} />
                         </button>
                      </div>
                  </div>
                  <h3 className="text-xl font-bold text-pos-text mb-1">{promo.name}</h3>
                  <div className="text-3xl font-bold text-pos-accent mb-4">
                      {promo.type === 'percentage' ? `${promo.value}% OFF` : `-${formatCurrency(promo.value)}`}
                  </div>
                  <div className="border-t border-slate-100 pt-3">
                      <div className="text-xs text-slate-500 uppercase font-bold mb-1">Aplica a {promo.targetIds.length} {promo.targetType === 'category' ? 'Categorías' : 'Productos'}:</div>
                      <div className="flex flex-wrap gap-1">
                          {promo.targetIds.slice(0, 3).map(id => {
                              const name = promo.targetType === 'category' ? id : products.find((p: any) => p.id === id)?.name || id;
                              return <span key={id} className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-xs">{name}</span>
                          })}
                          {promo.targetIds.length > 3 && <span className="text-xs text-slate-500">+{promo.targetIds.length - 3} más</span>}
                      </div>
                  </div>
              </div>
          ))}
          {promotions.length === 0 && (
              <div className="col-span-full py-12 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-2xl">
                  No hay promociones configuradas.
              </div>
          )}
      </div>
  </div>
);

export const Settings: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('general');
  const notification = useNotification();
  const [isSaving, setIsSaving] = useState(false);
  const promoModalScrollRef = useRef<HTMLDivElement>(null);
  
  // Initial state for comparison
  const [initialConfig, setInitialConfig] = useState<any>(null);
  
  // General Config State
  const [storeName, setStoreName] = useState(APP_CONFIG.storeName);
  // ... rest of state (omitted for brevity in search)
  const [address, setAddress] = useState(APP_CONFIG.address || '');
  const [phone, setPhone] = useState(APP_CONFIG.phone || '');
  const [taxRate, setTaxRate] = useState(APP_CONFIG.taxRateDefault * 100);
  const [enableTax, setEnableTax] = useState(APP_CONFIG.enableTaxCalculation ?? true);
  const [wholesalePass, setWholesalePass] = useState(APP_CONFIG.wholesalePassword || '');
  const [refundPass, setRefundPass] = useState(APP_CONFIG.refundPassword || '');
  const [allowCashierInventory, setAllowCashierInventory] = useState(APP_CONFIG.allowCashierInventory ?? false);
  const [allowManualPriceEdit, setAllowManualPriceEdit] = useState(APP_CONFIG.allowManualPriceEdit ?? false);
  
  // Logo handling
  const [logoPreview, setLogoPreview] = useState<string | undefined>(APP_CONFIG.logo);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  
  // Printer & Receipt
  const [autoPrint, setAutoPrint] = useState(APP_CONFIG.printer.autoPrint);
  const [silentPrint, setSilentPrint] = useState(APP_CONFIG.printer.silentPrint);
  const [receiptConfig, setReceiptConfig] = useState(APP_CONFIG.receipt);

  // Background Customization State
  const [bgType, setBgType] = useState<'color' | 'image'>(APP_CONFIG.bgType || 'color');
  const [bgColor, setBgColor] = useState(APP_CONFIG.bgColor || '#f1f5f9');
  const [bgImage, setBgImage] = useState(APP_CONFIG.bgImage || '');

  // Promotions State
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<Partial<Promotion>>({
      type: 'percentage',
      targetType: 'category',
      targetIds: [],
      isActive: true,
      value: 0
  });
  const [promoSearchTerm, setPromoSearchTerm] = useState('');

  // Check for changes
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  useEffect(() => {
    loadPromoData();
    // Keep a snapshot of original values
    const configSnapshot = {
        storeName: APP_CONFIG.storeName,
        address: APP_CONFIG.address || '',
        phone: APP_CONFIG.phone || '',
        taxRate: APP_CONFIG.taxRateDefault * 100,
        enableTax: APP_CONFIG.enableTaxCalculation ?? true,
        wholesalePass: APP_CONFIG.wholesalePassword || '',
        refundPass: APP_CONFIG.refundPassword || '',
        allowCashierInventory: APP_CONFIG.allowCashierInventory ?? false,
        allowManualPriceEdit: APP_CONFIG.allowManualPriceEdit ?? false,
        logoPreview: APP_CONFIG.logo,
        autoPrint: APP_CONFIG.printer.autoPrint,
        silentPrint: APP_CONFIG.printer.silentPrint,
        receiptConfig: JSON.stringify(APP_CONFIG.receipt),
        bgType: APP_CONFIG.bgType || 'color',
        bgColor: APP_CONFIG.bgColor || '#f1f5f9',
        bgImage: APP_CONFIG.bgImage || ''
    };
    setInitialConfig(configSnapshot);

    // Listen for remote updates
    const handleRemoteUpdate = () => {
        const newSnap = {
            storeName: APP_CONFIG.storeName,
            address: APP_CONFIG.address || '',
            phone: APP_CONFIG.phone || '',
            taxRate: APP_CONFIG.taxRateDefault * 100,
            enableTax: APP_CONFIG.enableTaxCalculation ?? true,
            wholesalePass: APP_CONFIG.wholesalePassword || '',
            refundPass: APP_CONFIG.refundPassword || '',
            allowCashierInventory: APP_CONFIG.allowCashierInventory ?? false,
            allowManualPriceEdit: APP_CONFIG.allowManualPriceEdit ?? false,
            logoPreview: APP_CONFIG.logo,
            autoPrint: APP_CONFIG.printer.autoPrint,
            silentPrint: APP_CONFIG.printer.silentPrint,
            receiptConfig: JSON.stringify(APP_CONFIG.receipt),
            bgType: APP_CONFIG.bgType || 'color',
            bgColor: APP_CONFIG.bgColor || '#f1f5f9',
            bgImage: APP_CONFIG.bgImage || ''
        };
        setInitialConfig(newSnap);

        // Update local state ONLY if there are no unsaved changes to avoid overwriting user edits
        // Or if the user really wants "Real Time" behavior as requested
        setStoreName(APP_CONFIG.storeName);
        setAddress(APP_CONFIG.address || '');
        setPhone(APP_CONFIG.phone || '');
        setTaxRate(APP_CONFIG.taxRateDefault * 100);
        setEnableTax(APP_CONFIG.enableTaxCalculation ?? true);
        setWholesalePass(APP_CONFIG.wholesalePassword || '');
        setRefundPass(APP_CONFIG.refundPassword || '');
        setAllowCashierInventory(APP_CONFIG.allowCashierInventory ?? false);
        setAllowManualPriceEdit(APP_CONFIG.allowManualPriceEdit ?? false);
        setLogoPreview(APP_CONFIG.logo);
        setAutoPrint(APP_CONFIG.printer.autoPrint);
        setSilentPrint(APP_CONFIG.printer.silentPrint);
        setReceiptConfig(APP_CONFIG.receipt);
        setBgType(APP_CONFIG.bgType || 'color');
        setBgColor(APP_CONFIG.bgColor || '#f1f5f9');
        setBgImage(APP_CONFIG.bgImage || '');
    };

    window.addEventListener('settings-updated', handleRemoteUpdate);
    return () => window.removeEventListener('settings-updated', handleRemoteUpdate);
  }, []);

  useEffect(() => {
    if (!initialConfig) return;
    
    const currentConfig = {
        storeName,
        address,
        phone,
        taxRate,
        enableTax,
        wholesalePass,
        refundPass,
        allowCashierInventory,
        allowManualPriceEdit,
        logoPreview,
        autoPrint,
        silentPrint,
        receiptConfig: JSON.stringify(receiptConfig),
        bgType,
        bgColor,
        bgImage
    };

    const changed = Object.keys(currentConfig).some(key => 
        (currentConfig as any)[key] !== (initialConfig as any)[key]
    );

    setHasUnsavedChanges(changed || logoFile !== null);
  }, [
      storeName, address, phone, taxRate, enableTax, wholesalePass, refundPass,
      allowCashierInventory, allowManualPriceEdit, logoPreview, logoFile,
      autoPrint, silentPrint, receiptConfig, initialConfig,
      bgType, bgColor, bgImage
  ]);

  const handleTabChange = async (tab: TabType) => {
      if (hasUnsavedChanges && activeTab !== tab) {
          const save = await notification.confirm({
              title: 'Cambios sin guardar',
              message: 'Tienes cambios pendientes. ¿Deseas guardarlos antes de continuar?',
              type: 'warning',
              // Custom prompt as user requested it inside the app
          });
          
          if (save) {
              await handleSaveGeneral();
          } else {
              // If user cancels, we still let them switch? Or return?
              // The user said "salga una ventana que diga hay cambios sin guardar desea guardarlos"
              const discard = await notification.confirm({
                  title: 'Confirmar salida',
                  message: '¿Estás seguro de que quieres descartar los cambios?',
                  type: 'error'
              });
              if (!discard) return;
          }
      }
      setActiveTab(tab);
  };

  const loadPromoData = async () => {
      const promos = await StorageService.getPromotions();
      const prods = await StorageService.getProducts();
      const cats = await StorageService.getAllCategoriesMerged();
      setPromotions(promos);
      setProducts(prods);
      setCategories(cats);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          setLogoFile(file);
          const reader = new FileReader();
          reader.onloadend = () => {
              setLogoPreview(reader.result as string);
          };
          reader.readAsDataURL(file);
      }
  };

  const handleRemoveLogo = () => {
      setLogoPreview(undefined);
      setLogoFile(null);
  };

  const handleSaveGeneral = async () => {
      setIsSaving(true);
      try {
          let finalLogoUrl = logoPreview;

          if (logoFile) {
              const uploadedUrl = await StorageService.uploadLogo(logoFile);
              if (uploadedUrl) {
                  finalLogoUrl = uploadedUrl;
              } else {
                  notification.alert({ title: 'Error de Logo', message: 'No se pudo subir la imagen. Se mantendrá el logo anterior.', type: 'warning' });
              }
          }

          const newConfig: AppConfig = {
              storeName,
              address,
              phone,
              taxRateDefault: taxRate / 100,
              enableTaxCalculation: enableTax,
              currencySymbol: APP_CONFIG.currencySymbol,
              wholesalePassword: wholesalePass,
              refundPassword: refundPass,
              allowCashierInventory,
              allowManualPriceEdit,
              logo: finalLogoUrl,
              printer: { autoPrint, silentPrint },
              receipt: receiptConfig,
              bgType,
              bgColor,
              bgImage
          };

          await StorageService.saveSettings(newConfig);
          Object.assign(APP_CONFIG, newConfig);
          
          // Update local state to match saved config (Crucial for comparison to work)
          setLogoPreview(finalLogoUrl);
          setLogoFile(null);
          
          // Update initial config to match new state
          const savedSnap = {
             storeName: newConfig.storeName,
             address: newConfig.address,
             phone: newConfig.phone,
             taxRate: newConfig.taxRateDefault * 100,
             enableTax: newConfig.enableTaxCalculation,
             wholesalePass: newConfig.wholesalePassword,
             refundPass: newConfig.refundPassword,
             allowCashierInventory: newConfig.allowCashierInventory,
             allowManualPriceEdit: newConfig.allowManualPriceEdit,
             logoPreview: newConfig.logo,
             autoPrint: newConfig.printer.autoPrint,
             silentPrint: newConfig.printer.silentPrint,
             receiptConfig: JSON.stringify(newConfig.receipt),
             bgType: newConfig.bgType || 'color',
             bgColor: newConfig.bgColor || '#f1f5f9',
             bgImage: newConfig.bgImage || ''
          };
          
          setInitialConfig(savedSnap);
          setHasUnsavedChanges(false);

          window.dispatchEvent(new Event('settings-updated'));
          notification.alert({ title: 'Configuración Guardada', message: 'Los ajustes se han sincronizado con la nube correctamente.', type: 'success' });
      } catch (error) {
          console.error(error);
          notification.alert({ title: 'Error', message: 'No se pudieron guardar los ajustes.', type: 'error' });
      } finally {
          setIsSaving(false);
      }
  };

  const handleSavePromo = async () => {
      if (!editingPromo.name) {
          notification.alert({ title: 'Dato Faltante', message: 'El nombre de la promoción es obligatorio.', type: 'error' });
          return;
      }
      if (!editingPromo.value || editingPromo.value <= 0) {
          notification.alert({ title: 'Valor Inválido', message: 'El valor del descuento debe ser mayor a cero.', type: 'error' });
          return;
      }
      if (!editingPromo.targetIds || editingPromo.targetIds.length === 0) {
          notification.alert({ title: 'Sin Selección', message: 'Debe elegir al menos un producto o categoría para aplicar la promoción.', type: 'warning' });
          return;
      }

      const newPromo: Promotion = {
          id: editingPromo.id || Date.now().toString(),
          name: editingPromo.name!,
          type: editingPromo.type || 'percentage',
          value: parseFloat(editingPromo.value.toString()),
          targetType: editingPromo.targetType || 'category',
          targetIds: editingPromo.targetIds,
          isActive: editingPromo.isActive ?? true
      };

      await StorageService.savePromotion(newPromo);
      loadPromoData();
      setIsPromoModalOpen(false);
      notification.alert({ title: 'Promoción Guardada', message: 'La promoción se ha guardado correctamente.', type: 'success' });
  };

  const handleDeletePromo = async (id: string) => {
      const confirmed = await notification.confirm({
          title: '¿Eliminar Promoción?',
          message: 'Esta acción no se puede deshacer.',
          type: 'warning'
      });
      if(confirmed) {
          await StorageService.deletePromotion(id);
          loadPromoData();
      }
  };

  const toggleTargetId = (id: string) => {
      const current = editingPromo.targetIds || [];
      if (current.includes(id)) {
          setEditingPromo({...editingPromo, targetIds: current.filter(x => x !== id)});
      } else {
          setEditingPromo({...editingPromo, targetIds: [...current, id]});
      }
  };

  const filteredProductsForPromo = products.filter(p => 
      p.name.toLowerCase().includes(promoSearchTerm.toLowerCase()) || 
      p.barcode.includes(promoSearchTerm)
  );

  return (
    <div className="flex flex-col md:flex-row h-full bg-transparent overflow-hidden">
      {/* Sidebar / Topbar */}
      <div className="w-full md:w-72 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col p-3 sm:p-4 md:p-8 gap-3 md:gap-4 shrink-0 shadow-sm md:shadow-none z-10">
         <h2 className="hidden md:block text-2xl font-black text-slate-800 mb-8 uppercase tracking-tighter">Configuración</h2>
         
         {/* Adaptive Menu Grid */}
         <div className="grid grid-cols-3 md:flex md:flex-col gap-2 md:gap-3">
            <button 
              onClick={() => handleTabChange('general')}
              className={`flex flex-col md:flex-row items-center gap-2 md:gap-4 p-2.5 sm:p-4 md:p-5 rounded-2xl transition-all ${activeTab === 'general' ? 'bg-pos-accent text-white shadow-xl shadow-emerald-500/20 md:scale-105' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-700 bg-slate-50/50 md:bg-transparent border border-slate-100 md:border-transparent'}`}
            >
              <div className={`p-2 transition-colors rounded-xl ${activeTab === 'general' ? 'bg-white/20' : 'bg-white shadow-[0_2px_10px_-3px_rgba(0,0,0,0.07)] md:bg-slate-100 md:shadow-none'}`}>
                <Store size={18} className="sm:w-5 sm:h-5 shrink-0" />
              </div>
              <div className="flex flex-col md:flex-row md:items-center md:justify-between flex-1 min-w-0">
                  <span className="font-black uppercase tracking-[0.05em] sm:tracking-[0.1em] text-[9px] sm:text-[10px] md:text-xs truncate">Empresa</span>
                  {activeTab !== 'general' && hasUnsavedChanges && <div className="w-2 h-2 rounded-full bg-amber-500 mx-auto md:mx-0 mt-1 md:mt-0 shadow-[0_0_8px_rgba(245,158,11,0.5)] animate-pulse"></div>}
              </div>
            </button>

            <button 
              onClick={() => handleTabChange('devices')}
              className={`flex flex-col md:flex-row items-center gap-2 md:gap-4 p-2.5 sm:p-4 md:p-5 rounded-2xl transition-all ${activeTab === 'devices' ? 'bg-pos-accent text-white shadow-xl shadow-emerald-500/20 md:scale-105' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-700 bg-slate-50/50 md:bg-transparent border border-slate-100 md:border-transparent'}`}
            >
              <div className={`p-2 transition-colors rounded-xl ${activeTab === 'devices' ? 'bg-white/20' : 'bg-white shadow-[0_2px_10px_-3px_rgba(0,0,0,0.07)] md:bg-slate-100 md:shadow-none'}`}>
                <Monitor size={18} className="sm:w-5 sm:h-5 shrink-0" />
              </div>
              <span className="font-black uppercase tracking-[0.05em] sm:tracking-[0.1em] text-[9px] sm:text-[10px] md:text-xs truncate">Tickets</span>
            </button>

            <button 
              onClick={() => handleTabChange('promotions')}
              className={`flex flex-col md:flex-row items-center gap-2 md:gap-4 p-2.5 sm:p-4 md:p-5 rounded-2xl transition-all ${activeTab === 'promotions' ? 'bg-pos-accent text-white shadow-xl shadow-emerald-500/20 md:scale-105' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-700 bg-slate-50/50 md:bg-transparent border border-slate-100 md:border-transparent'}`}
            >
              <div className={`p-2 transition-colors rounded-xl ${activeTab === 'promotions' ? 'bg-white/20' : 'bg-white shadow-[0_2px_10px_-3px_rgba(0,0,0,0.07)] md:bg-slate-100 md:shadow-none'}`}>
                <Tag size={18} className="sm:w-5 sm:h-5 shrink-0" />
              </div>
              <span className="font-black uppercase tracking-[0.05em] sm:tracking-[0.1em] text-[9px] sm:text-[10px] md:text-xs truncate">Ofertas</span>
            </button>
         </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 md:p-8">
          {activeTab === 'general' && (
              <GeneralSettingsTab 
                storeName={storeName} setStoreName={setStoreName}
                address={address} setAddress={setAddress}
                phone={phone} setPhone={setPhone}
                taxRate={taxRate} setTaxRate={setTaxRate}
                enableTax={enableTax} setEnableTax={setEnableTax}
                wholesalePass={wholesalePass} setWholesalePass={setWholesalePass}
                refundPass={refundPass} setRefundPass={setRefundPass}
                allowCashierInventory={allowCashierInventory} setAllowCashierInventory={setAllowCashierInventory}
                allowManualPriceEdit={allowManualPriceEdit} setAllowManualPriceEdit={setAllowManualPriceEdit}
                logoPreview={logoPreview} handleLogoUpload={handleLogoUpload} handleRemoveLogo={handleRemoveLogo}
                receiptConfig={receiptConfig} setReceiptConfig={setReceiptConfig}
                handleSaveGeneral={handleSaveGeneral} isSaving={isSaving} hasUnsavedChanges={hasUnsavedChanges}
                bgType={bgType} setBgType={setBgType}
                bgColor={bgColor} setBgColor={setBgColor}
                bgImage={bgImage} setBgImage={setBgImage}
              />
          )}

          {activeTab === 'devices' && (
              <DeviceSettingsTab 
                autoPrint={autoPrint} setAutoPrint={setAutoPrint}
                silentPrint={silentPrint} setSilentPrint={setSilentPrint}
                handleSaveGeneral={handleSaveGeneral} hasUnsavedChanges={hasUnsavedChanges} isSaving={isSaving}
              />
          )}

          {activeTab === 'promotions' && (
              <PromotionsTab 
                 promotions={promotions}
                 products={products}
                 setEditingPromo={setEditingPromo}
                 setPromoSearchTerm={setPromoSearchTerm}
                 setIsPromoModalOpen={setIsPromoModalOpen}
                 handleDeletePromo={handleDeletePromo}
              />
          )}
      </div>

      {isPromoModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[90%]">
                  <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50 rounded-t-2xl">
                      <h2 className="text-xl font-bold text-pos-text">{editingPromo.id ? 'Editar Promoción' : 'Nueva Promoción'}</h2>
                      <button onClick={() => setIsPromoModalOpen(false)}><X size={24} className="text-slate-400 hover:text-pos-text" /></button>
                  </div>
                  
                  <div 
                    ref={promoModalScrollRef}
                    className="p-6 overflow-y-auto space-y-6"
                  >
                      <div className="grid grid-cols-2 gap-4">
                          <div className="col-span-2">
                              <label className="text-sm font-bold text-slate-500">Nombre de la Promoción</label>
                              <input 
                                  value={editingPromo.name || ''} 
                                  onChange={e => setEditingPromo({...editingPromo, name: e.target.value})}
                                  placeholder="Ej: Descuento Lácteos"
                                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-pos-text mt-1"
                              />
                          </div>
                          <div>
                              <label className="text-sm font-bold text-slate-500">Tipo de Descuento</label>
                              <SearchableSelect 
                                  options={[
                                      { label: 'Porcentaje (%)', value: 'percentage' },
                                      { label: 'Monto Fijo ($)', value: 'fixed' }
                                  ]}
                                  value={editingPromo.type || 'percentage'}
                                  onChange={val => setEditingPromo({...editingPromo, type: val as 'percentage' | 'fixed'})}
                                  className="mt-1"
                              />
                          </div>
                          <div>
                              <label className="text-sm font-bold text-slate-500">Valor</label>
                              <input 
                                  type="number"
                                  value={editingPromo.value || ''} 
                                  onChange={e => setEditingPromo({...editingPromo, value: parseFloat(e.target.value)})}
                                  placeholder="0"
                                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-pos-text mt-1"
                                  onWheel={(e) => e.currentTarget.blur()}
                                  onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }}
                              />
                          </div>
                      </div>

                      <div>
                          <div className="flex gap-4 mb-3 border-b border-slate-100 pb-2">
                              <button 
                                  onClick={() => setEditingPromo({...editingPromo, targetType: 'category', targetIds: []})}
                                  className={`font-bold pb-2 px-2 transition-all ${editingPromo.targetType === 'category' ? 'text-pos-accent border-b-2 border-pos-accent' : 'text-slate-400'}`}
                              >
                                  Por Categoría
                              </button>
                              <button 
                                  onClick={() => setEditingPromo({...editingPromo, targetType: 'product', targetIds: []})}
                                  className={`font-bold pb-2 px-2 transition-all ${editingPromo.targetType === 'product' ? 'text-pos-accent border-b-2 border-pos-accent' : 'text-slate-400'}`}
                              >
                                  Por Producto
                              </button>
                          </div>
                          
                          {editingPromo.targetType === 'product' ? (
                              <div className="space-y-4">
                                  <label className="text-sm font-bold text-slate-500">Agregar Productos</label>
                                  <SearchableSelect 
                                      options={products
                                          .filter(p => !(editingPromo.targetIds || []).includes(p.id))
                                          .map(p => ({
                                              label: p.name,
                                              value: p.id,
                                              description: `${p.barcode} | ${formatCurrency(p.price)}`
                                          }))}
                                      value=""
                                      onChange={(val) => val && toggleTargetId(val)}
                                      placeholder="Buscar producto para agregar..."
                                      searchPlaceholder="Escribe el nombre o código..."
                                      icon={<Plus size={16} />}
                                      onOpen={() => {
                                          setTimeout(() => {
                                              if (promoModalScrollRef.current) {
                                                  promoModalScrollRef.current.scrollTo({
                                                      top: promoModalScrollRef.current.scrollHeight,
                                                      behavior: 'smooth'
                                                  });
                                              }
                                          }, 150);
                                      }}
                                  />
                              </div>
                          ) : (
                              <div className="space-y-4">
                                  <label className="text-sm font-bold text-slate-500">Agregar Categorías</label>
                                  <SearchableSelect 
                                      options={categories
                                          .filter(cat => !(editingPromo.targetIds || []).includes(cat))
                                          .map(cat => ({
                                              label: cat,
                                              value: cat
                                          }))}
                                      value=""
                                      onChange={(val) => val && toggleTargetId(val)}
                                      placeholder="Seleccionar categoría para agregar..."
                                      searchPlaceholder="Filtrar categorías..."
                                      icon={<Plus size={16} />}
                                      onOpen={() => {
                                          setTimeout(() => {
                                              if (promoModalScrollRef.current) {
                                                  promoModalScrollRef.current.scrollTo({
                                                      top: promoModalScrollRef.current.scrollHeight,
                                                      behavior: 'smooth'
                                                  });
                                              }
                                          }, 150);
                                      }}
                                  />
                              </div>
                          )}

                          <div className="mt-4">
                              <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 block">
                                  {editingPromo.targetType === 'category' ? 'Categorías Seleccionadas' : 'Productos Seleccionados'}
                              </label>
                              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 min-h-[100px] max-h-60 overflow-y-auto space-y-2">
                                  {(editingPromo.targetIds || []).length === 0 ? (
                                      <div className="h-full flex flex-col items-center justify-center text-slate-300 py-6">
                                          <Tag size={32} className="opacity-20 mb-2" />
                                          <p className="text-xs italic">Ningún item seleccionado todavía</p>
                                      </div>
                                  ) : (
                                      (editingPromo.targetIds || []).map(id => {
                                          const label = editingPromo.targetType === 'category' 
                                              ? id 
                                              : products.find(p => p.id === id)?.name || id;
                                          return (
                                              <div 
                                                  key={id} 
                                                  className="bg-white border border-slate-200 rounded-lg p-3 flex items-center justify-between group hover:border-pos-accent transition-colors"
                                              >
                                                  <div className="flex items-center gap-2">
                                                      <div className="w-1.5 h-1.5 rounded-full bg-pos-accent"></div>
                                                      <span className="text-sm font-bold text-slate-700">{label}</span>
                                                  </div>
                                                  <button 
                                                      onClick={() => toggleTargetId(id)}
                                                      className="text-slate-300 hover:text-red-500 transition-colors p-1"
                                                  >
                                                      <X size={14} />
                                                  </button>
                                              </div>
                                          );
                                      })
                                  )}
                              </div>
                              <p className="text-[10px] text-slate-400 mt-2 text-right font-bold uppercase tracking-widest">
                                  Total: {editingPromo.targetIds?.length || 0} items
                              </p>
                          </div>
                      </div>

                      <div className="flex items-center gap-3">
                          <input 
                              type="checkbox" 
                              id="activePromo"
                              checked={editingPromo.isActive}
                              onChange={e => setEditingPromo({...editingPromo, isActive: e.target.checked})}
                              className="w-5 h-5 accent-pos-accent"
                          />
                          <label htmlFor="activePromo" className="text-pos-text font-medium cursor-pointer">Promoción Activa</label>
                      </div>
                  </div>

                  <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3 rounded-b-2xl">
                       <button onClick={() => setIsPromoModalOpen(false)} className="px-6 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-200 transition-colors">Cancelar</button>
                       <button onClick={handleSavePromo} className="px-6 py-3 rounded-xl font-bold bg-pos-accent hover:bg-teal-600 text-white flex items-center gap-2 shadow-lg">
                           <Save size={20} /> Guardar Promoción
                       </button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};