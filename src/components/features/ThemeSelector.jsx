import React from 'react';
import { READER_THEMES } from '../../config/themes';

export default function ThemeSelector({ currentThemeId, onSelectTheme }) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {Object.values(READER_THEMES).map((theme) => {
        const isActive = currentThemeId === theme.id;
        return (
          <button
            key={theme.id}
            onClick={() => onSelectTheme(theme.id)}
            style={{
              backgroundColor: theme.pageBg,
              color: theme.text,
              borderColor: isActive ? theme.accent : theme.border,
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border-2 transition flex items-center gap-1.5 cursor-pointer ${
              isActive ? 'scale-105 shadow-md' : 'opacity-80 hover:opacity-100'
            }`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: theme.accent }}
            />
            {theme.badge}
          </button>
        );
      })}
    </div>
  );
}