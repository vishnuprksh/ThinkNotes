
import React, { useState, useEffect, useRef } from 'react';
import { Search, ChevronUp, ChevronDown, X } from 'lucide-react';

interface DocumentSearchBarProps {
  query: string;
  currentIndex: number;
  totalMatches: number;
  onSearch: (query: string) => void;
  onNext: () => void;
  onPrev: () => void;
  onClear: () => void;
}

export const DocumentSearchBar: React.FC<DocumentSearchBarProps> = ({
  query,
  currentIndex,
  totalMatches,
  onSearch,
  onNext,
  onPrev,
  onClear
}) => {
  const [localQuery, setLocalQuery] = useState(query);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocalQuery(query);
  }, [query]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setLocalQuery(value);
    onSearch(value);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (e.shiftKey) {
        onPrev();
      } else {
        onNext();
      }
    } else if (e.key === 'Escape') {
      onClear();
      inputRef.current?.blur();
    }
  };

  return (
    <div className="flex items-center gap-2 px-4 py-2 bg-white/80 backdrop-blur-sm border-b border-brand-lightGrey/40 sticky top-0 z-50">
      <div className="relative flex-1 max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-brand-grey" />
        <input
          ref={inputRef}
          type="text"
          placeholder="Find in document..."
          value={localQuery}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          className="w-full pl-10 pr-10 py-1.5 text-sm rounded-xl border border-brand-lightGrey/60 bg-white text-brand-teal placeholder:text-brand-grey/60 focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all"
        />
        {localQuery && (
          <button
            onClick={onClear}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 hover:bg-brand-lightGrey/40 rounded-full transition-colors"
          >
            <X className="h-3.5 w-3.5 text-brand-grey" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-1">
        <div className="flex items-center gap-1 px-2 py-1 bg-brand-lightGrey/20 rounded-lg mr-1">
          <span className="text-[10px] font-medium text-brand-grey uppercase tracking-wider">
            {totalMatches > 0 ? `${currentIndex + 1} / ${totalMatches}` : '0 / 0'}
          </span>
        </div>
        
        <button
          onClick={onPrev}
          disabled={totalMatches === 0}
          className="p-1.5 hover:bg-brand-lightGrey/40 rounded-lg text-brand-grey disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          title="Previous (Shift+Enter)"
        >
          <ChevronUp className="h-4 w-4" />
        </button>
        <button
          onClick={onNext}
          disabled={totalMatches === 0}
          className="p-1.5 hover:bg-brand-lightGrey/40 rounded-lg text-brand-grey disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          title="Next (Enter)"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
