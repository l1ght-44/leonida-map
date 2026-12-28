import React, { useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { Lang } from '../types/map';

interface CustomPinModalProps {
  coords: { lat: number; lng: number } | null;
  lang: Lang;
  onSave: (title: string, note: string, color: string) => void;
  onClose: () => void;
}

const PIN_COLORS = ['#10b981', '#38bdf8', '#f59e0b', '#ec4899', '#a855f7', '#ef4444'];

export const CustomPinModal: React.FC<CustomPinModalProps> = ({
  coords,
  lang,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [color, setColor] = useState(PIN_COLORS[0]);

  if (!coords) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim() || (lang === 'ru' ? 'Моя метка' : 'My Pin');
    onSave(cleanTitle, note.trim(), color);
    setTitle('');
    setNote('');
  };

  return (
    <div className="modal-backdrop ui-overlay" onClick={onClose}>
      <form
        className="custom-pin-dialog"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="modal-header">
          <div className="modal-title-row">
            <MapPin size={18} color={color} />
            <span>{lang === 'ru' ? 'Новая личная метка' : 'New Personal Pin'}</span>
          </div>
          <button type="button" className="btn-close-circle sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="dialog-fields">
          <input
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={lang === 'ru' ? 'Название точки...' : 'Pin title...'}
          />
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={lang === 'ru' ? 'Описание или заметка...' : 'Note (optional)...'}
          />
          <div className="color-picker-row">
            {PIN_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={`color-swatch ${color === c ? 'selected' : ''}`}
                style={{ backgroundColor: c }}
                onClick={() => setColor(c)}
                aria-label={c}
              />
            ))}
          </div>
        </div>

        <div className="dialog-actions">
          <button type="button" className="btn-cancel-sm" onClick={onClose}>
            {lang === 'ru' ? 'Отмена' : 'Cancel'}
          </button>
          <button type="submit" className="btn-primary-save">
            {lang === 'ru' ? 'Сохранить метку' : 'Save Pin'}
          </button>
        </div>
      </form>
    </div>
  );
};
