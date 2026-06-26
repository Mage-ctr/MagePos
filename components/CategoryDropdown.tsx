
import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search, Layers, Check, X } from 'lucide-react';

interface CategoryDropdownProps {
  categories: string[];
  selectedCategory: string;
  onSelect: (category: string) => void;
  className?: string;
}

const CategoryDropdown: React.FC<CategoryDropdownProps> = ({ 
  categories, 
  selectedCategory, 
  onSelect,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Focus search input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 100);
    } else {
        setSearchTerm(''); // Reset search on close
    }
  }, [isOpen]);

  const filteredCategories = ['Todos', ...categories].filter(cat => 
    cat.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSelect = (cat: string) => {
      onSelect(cat);
      setIsOpen(false);
  };

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl border transition-all text-left ${
            isOpen 
            ? 'bg-slate-100 border-pos-accent text-pos-text ring-2 ring-pos-accent/20' 
            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:text-pos-text'
        }`}
      >
        <div className="flex items-center gap-2 overflow-hidden">
            <Layers size={18} className={selectedCategory !== 'Todos' ? 'text-pos-accent' : 'text-slate-400'} />
            <span className="font-bold truncate">
                {selectedCategory === 'Todos' ? 'Todas las Categorías' : selectedCategory}
            </span>
        </div>
        <ChevronDown size={18} className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-2xl z-50 flex flex-col max-h-80 animate-in fade-in zoom-in-95 duration-100 origin-top">
            
            {/* Search Header */}
            <div className="p-2 border-b border-slate-100 sticky top-0 bg-white rounded-t-xl z-10">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                    <input 
                        ref={searchInputRef}
                        type="text" 
                        placeholder="Filtrar categorías..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg py-2 pl-9 pr-8 text-sm text-pos-text focus:border-pos-accent outline-none"
                    />
                    {searchTerm && (
                        <button 
                            onClick={() => setSearchTerm('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-pos-text"
                        >
                            <X size={14} />
                        </button>
                    )}
                </div>
            </div>

            {/* List */}
            <div className="overflow-y-auto p-1 custom-scrollbar">
                {filteredCategories.length === 0 ? (
                    <div className="p-4 text-center text-slate-400 text-sm">
                        No se encontraron resultados
                    </div>
                ) : (
                    filteredCategories.map(cat => (
                        <button
                            key={cat}
                            onClick={() => handleSelect(cat)}
                            className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between group transition-colors ${
                                selectedCategory === cat 
                                ? 'bg-pos-accent text-white' 
                                : 'text-slate-600 hover:bg-slate-100 hover:text-pos-text'
                            }`}
                        >
                            <span>{cat === 'Todos' ? 'Todas las Categorías' : cat}</span>
                            {selectedCategory === cat && <Check size={16} />}
                        </button>
                    ))
                )}
            </div>
        </div>
      )}
    </div>
  );
};

export default CategoryDropdown;
