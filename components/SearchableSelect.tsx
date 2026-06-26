
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, X, Check, Plus } from 'lucide-react';

interface Option {
    label: string;
    value: string;
    description?: string;
}

interface SearchableSelectProps {
    options: Option[];
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    searchPlaceholder?: string;
    className?: string;
    icon?: React.ReactNode;
    emptyMessage?: string;
    containerClassName?: string;
    onCreateOption?: (name: string) => void;
    createLabel?: string;
    onOpen?: () => void;
}

const SearchableSelect: React.FC<SearchableSelectProps> = ({
    options,
    value,
    onChange,
    placeholder = 'Seleccionar...',
    searchPlaceholder = 'Buscar...',
    className = '',
    icon,
    emptyMessage = 'No se encontraron resultados',
    containerClassName = '',
    onCreateOption,
    createLabel = 'Crear',
    onOpen
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
    const dropdownRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
        }, 200);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    const selectedOption = options.find(opt => opt.value === value);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (isOpen) {
            setTimeout(() => searchInputRef.current?.focus(), 100);
        } else {
            setSearchTerm('');
        }
    }, [isOpen]);

    const filteredOptions = useMemo(() => {
        if (!debouncedSearchTerm) return options;
        
        const tokens = debouncedSearchTerm.toLowerCase().split(/\s+/).filter(Boolean);
        return options.filter(opt => {
            const searchableStr = `${opt.label} ${opt.description || ''}`.toLowerCase();
            return tokens.every(token => searchableStr.includes(token));
        });
    }, [options, debouncedSearchTerm]);

    const handleSelect = (val: string) => {
        onChange(val);
        setIsOpen(false);
    };

    return (
        <div className={`relative ${containerClassName}`} ref={dropdownRef}>
            <button
                type="button"
                onClick={() => {
                    const nextState = !isOpen;
                    setIsOpen(nextState);
                    if (nextState && onOpen) onOpen();
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-3 bg-white border rounded-xl transition-all text-left ${
                    isOpen 
                    ? 'border-pos-accent ring-2 ring-pos-accent/10 shadow-sm' 
                    : 'border-slate-200 hover:border-slate-300'
                } ${className}`}
            >
                <div className="flex items-center gap-2 overflow-hidden flex-1">
                    {icon && <div className="text-slate-400 flex-shrink-0">{icon}</div>}
                    <span className={`truncate font-medium ${!selectedOption ? 'text-slate-400' : 'text-pos-text'}`}>
                        {selectedOption ? selectedOption.label : placeholder}
                    </span>
                </div>
                <ChevronDown size={18} className={`text-slate-400 transition-transform duration-200 flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-2xl z-[100] flex flex-col max-h-80 overflow-hidden animate-in fade-in zoom-in-95 duration-100 origin-top">
                    <div className="p-2 border-b border-slate-100 sticky top-0 bg-white z-10">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                            <input 
                                ref={searchInputRef}
                                type="text" 
                                placeholder={searchPlaceholder}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded-lg py-2 pl-9 pr-8 text-sm text-pos-text focus:border-pos-accent outline-none"
                            />
                            {searchTerm && (
                                <button 
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-pos-text"
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="overflow-y-auto p-1 custom-scrollbar max-h-60">
                        {onCreateOption && searchTerm.trim() && !options.some(opt => opt.label.toLowerCase() === searchTerm.toLowerCase()) && (
                            <button
                                type="button"
                                onClick={() => {
                                    onCreateOption(searchTerm.trim());
                                    setSearchTerm('');
                                }}
                                className="w-full flex items-center gap-2 px-3 py-3 text-pos-accent hover:bg-pos-accent/5 rounded-lg text-sm font-bold transition-all border border-dashed border-pos-accent/30 mb-1"
                            >
                                <Plus size={16} />
                                <span>{createLabel} "{searchTerm.trim()}"</span>
                            </button>
                        )}

                        {filteredOptions.length === 0 ? (
                            (searchTerm.trim() && onCreateOption) ? null : (
                                <div className="p-4 text-center text-slate-400 text-sm">
                                    {emptyMessage}
                                </div>
                            )
                        ) : (
                            <>
                                {filteredOptions.map(opt => (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => handleSelect(opt.value)}
                                        className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-all flex items-center justify-between group ${
                                            value === opt.value 
                                            ? 'bg-pos-accent text-white shadow-md shadow-pos-accent/20' 
                                            : 'text-slate-600 hover:bg-slate-100 hover:text-pos-text hover:pl-4'
                                        }`}
                                    >
                                        <div className="flex flex-col min-w-0" title={opt.label}>
                                            <span className="font-bold truncate">{opt.label}</span>
                                            {opt.description && (
                                                <span className={`text-[10px] truncate ${value === opt.value ? 'text-white/80' : 'text-slate-400'}`}>
                                                    {opt.description}
                                                </span>
                                            )}
                                        </div>
                                        {value === opt.value && <Check size={16} />}
                                    </button>
                                ))}
                                {onCreateOption && searchTerm.trim() && !options.some(o => o.label.toLowerCase() === searchTerm.toLowerCase()) && (
                                    <div className="border-t border-slate-100 mt-1 pt-1">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                onCreateOption(searchTerm.trim());
                                                setSearchTerm('');
                                            }}
                                            className="w-full flex items-center gap-2 px-3 py-3 text-pos-accent hover:bg-pos-accent/5 rounded-lg text-sm font-bold transition-all"
                                        >
                                            <Plus size={16} />
                                            <span>{createLabel} "{searchTerm}"</span>
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default SearchableSelect;
