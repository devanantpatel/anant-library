import React, { useState, useEffect } from 'react';
import {
  DEFAULT_BOOK_CATEGORIES,
  CUSTOM_CATEGORY_VALUE,
  isPredefinedCategory,
} from '../../config/bookCategories';

export default function CategorySelector({
  value,
  onChange,
  extraCategories = [],
  label = 'Category',
  className = '',
  inputClassName = '',
}) {
  const allOptions = React.useMemo(() => {
    const merged = new Set([...DEFAULT_BOOK_CATEGORIES]);
    extraCategories.forEach((cat) => {
      const c = String(cat || '').trim();
      if (c) merged.add(c);
    });
    return Array.from(merged);
  }, [extraCategories]);

  const [isCustomMode, setIsCustomMode] = useState(() => {
    const val = String(value || '').trim();
    return Boolean(val) && !allOptions.some((opt) => opt.toLowerCase() === val.toLowerCase());
  });

  useEffect(() => {
    const val = String(value || '').trim();
    if (!val) {
      setIsCustomMode(false);
    } else if (!allOptions.some((opt) => opt.toLowerCase() === val.toLowerCase())) {
      setIsCustomMode(true);
    }
  }, [value, allOptions]);

  const selectedDropdownValue = isCustomMode
    ? CUSTOM_CATEGORY_VALUE
    : allOptions.find((opt) => opt.toLowerCase() === String(value || 'Other').trim().toLowerCase()) ||
      'Other';

  const handleSelectChange = (e) => {
    const chosen = e.target.value;
    if (chosen === CUSTOM_CATEGORY_VALUE) {
      setIsCustomMode(true);
      if (isPredefinedCategory(value)) {
        onChange('');
      }
    } else {
      setIsCustomMode(false);
      onChange(chosen);
    }
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && <label className="block text-xs font-semibold opacity-80">{label}</label>}
      <select
        value={selectedDropdownValue}
        onChange={handleSelectChange}
        className={`w-full px-3 py-2 rounded-lg border text-sm bg-transparent focus:outline-none ${inputClassName}`}
      >
        {allOptions.map((cat) => (
          <option key={cat} value={cat} className="text-zinc-900 bg-white">
            {cat}
          </option>
        ))}
        <option value={CUSTOM_CATEGORY_VALUE} className="text-amber-800 font-semibold bg-amber-50">
          + Custom Category...
        </option>
      </select>

      {isCustomMode && (
        <div className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Type custom category name (e.g. Hindi Sahitya)"
            autoFocus
            className={`flex-1 px-3 py-1.5 rounded-lg border text-sm bg-transparent focus:outline-none ${inputClassName}`}
          />
          <button
            type="button"
            onClick={() => {
              setIsCustomMode(false);
              onChange('Other');
            }}
            className="text-xs px-2.5 py-1.5 rounded-lg border opacity-75 hover:opacity-100 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}