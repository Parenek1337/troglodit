import { useState, useRef } from 'react';
import { recognizePhotoApi } from '../api/recipes';

const APPLIANCES = [
  { id: 'pan', label: 'Сковорода', icon: '🍳' },
  { id: 'microwave', label: 'Микроволновка', icon: '⚡' },
  { id: 'pot', label: 'Кастрюля', icon: '🍲' },
  { id: 'oven', label: 'Духовка', icon: '🔥' },
  { id: 'kettle', label: 'Чайник', icon: '🫖' },
];

const DIFFICULTY_LEVELS = [
  { value: 0, title: '5 минут', sub: '(быстро)' },
  { value: 1, title: '15–20 минут', sub: '(средне)' },
  { value: 2, title: '30+ минут', sub: '(сложно)' },
];

export default function RecipeForm({ onSubmit }) {
  const [photoPreview, setPhotoPreview] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isRecognizing, setIsRecognizing] = useState(false);

  const [ingredients, setIngredients] = useState([
    'курица',
    'макароны',
    'сметана',
    'лук',
  ]);
  const [inputValue, setInputValue] = useState('');

  const [selectedAppliances, setSelectedAppliances] = useState([
    'pan',
    'microwave',
  ]);
  const [difficulty, setDifficulty] = useState(1);
  const [error, setError] = useState('');

  const fileInputRef = useRef(null);

  // Загрузка фото + авто-распознавание через Gemini Vision
  const handleFile = async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    setPhotoPreview(URL.createObjectURL(file));
    setError('');
    setIsRecognizing(true);

    try {
      const data = await recognizePhotoApi(file);
      if (data.ingredients && data.ingredients.length > 0) {
        setIngredients((prev) => {
          const merged = [...prev];
          data.ingredients.forEach((item) => {
            const clean = item.trim().toLowerCase();
            if (clean && !merged.includes(clean)) merged.push(clean);
          });
          return merged;
        });
      } else {
        setError('ИИ не нашёл продуктов на этом фото — попробуйте другое или впишите вручную.');
      }
    } catch (err) {
      setError(`Фото загружено, но ИИ не ответил: ${err.message}`);
    } finally {
      setIsRecognizing(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const removePhoto = (e) => {
    e.stopPropagation();
    setPhotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const addIngredient = () => {
    const cleaned = inputValue.trim().toLowerCase();
    if (!cleaned) return;
    if (!ingredients.includes(cleaned)) {
      setIngredients([...ingredients, cleaned]);
    }
    setInputValue('');
    setError('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addIngredient();
    }
  };

  const removeIngredient = (itemToRemove) => {
    setIngredients(ingredients.filter((item) => item !== itemToRemove));
  };

  const toggleAppliance = (id) => {
    setSelectedAppliances((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (ingredients.length === 0) {
      setError('Добавьте хотя бы один продукт или загрузите фото.');
      return;
    }
    if (selectedAppliances.length === 0) {
      setError('Выберите хотя бы один вариант посуды или техники.');
      return;
    }

    setError('');
    onSubmit({
      ingredients,
      appliances: selectedAppliances,
      difficulty: DIFFICULTY_LEVELS[difficulty],
    });
  };

  return (
    <form className="recipe-form" onSubmit={handleSubmit}>
      <div className="form-section">
        <h2 className="section-title">1. ДОБАВЬТЕ ПРОДУКТЫ</h2>

        <div className="products-grid">
          <div className="input-col">
            <div className="col-label">
              {isRecognizing ? 'ИИ СКАНИРУЕТ ФОТО... ⏳' : 'ЗАГРУЗИТЬ ФОТО 📷'}
            </div>
            <div
              className={`photo-dropzone ${isDragging ? 'dragging' : ''}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => handleFile(e.target.files?.[0])}
              />

              {photoPreview ? (
                <div className="photo-preview-wrap">
                  <img
                    src={photoPreview}
                    alt="Загруженные продукты"
                    className="photo-preview"
                  />
                  <button
                    type="button"
                    className="photo-remove-btn"
                    onClick={removePhoto}
                    title="Удалить фото"
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <div className="dropzone-placeholder">
                  <div className="camera-badge">📷</div>
                  <span>Загрузите фото холодильника или продуктов</span>
                </div>
              )}
            </div>
          </div>

          <div className="input-col">
            <div className="col-label">ВВЕСТИ ВРУЧНУЮ ✏️</div>
            <div className="manual-input-row">
              <input
                type="text"
                className="pixel-input"
                placeholder="Например: сыр, яйца..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
              />
              <button
                type="button"
                className="add-tag-btn"
                onClick={addIngredient}
                title="Добавить продукт"
              >
                +
              </button>
            </div>

            <div className="tags-list">
              {ingredients.map((item) => (
                <span key={item} className="ingredient-tag">
                  {item}
                  <button
                    type="button"
                    className="tag-remove"
                    onClick={() => removeIngredient(item)}
                  >
                    ×
                  </button>
                </span>
              ))}
              {ingredients.length === 0 && (
                <span className="tags-empty">Список пуст — впишите продукт выше</span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="form-section">
        <h2 className="section-title">2. ДОСТУПНАЯ ПОСУДА И ТЕХНИКА</h2>
        <div className="appliances-list">
          {APPLIANCES.map((item) => {
            const checked = selectedAppliances.includes(item.id);
            return (
              <label key={item.id} className="pixel-checkbox">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleAppliance(item.id)}
                />
                <span className={`checkbox-box ${checked ? 'checked' : ''}`}>
                  {checked ? '✕' : ''}
                </span>
                <span className="checkbox-text">
                  {item.label} {item.icon}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="form-section">
        <h2 className="section-title">3. ВРЕМЯ И СЛОЖНОСТЬ ПРИГОТОВЛЕНИЯ</h2>
        <div className="slider-wrap">
          <input
            type="range"
            min="0"
            max="2"
            step="1"
            value={difficulty}
            onChange={(e) => setDifficulty(Number(e.target.value))}
            className="pixel-slider"
            style={{ '--progress': `${difficulty * 50}%` }}
          />
          <div className="slider-labels">
            {DIFFICULTY_LEVELS.map((lvl) => (
              <button
                key={lvl.value}
                type="button"
                className={`slider-label-btn ${
                  difficulty === lvl.value ? 'active' : ''
                }`}
                onClick={() => setDifficulty(lvl.value)}
              >
                <strong>{lvl.title}</strong>
                <span>{lvl.sub}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <div className="form-error">{error}</div>}

      <div className="submit-wrap">
        <button
          type="submit"
          className="pixel-submit-btn"
          disabled={isRecognizing}
        >
          {isRecognizing ? 'ЖДЁМ ФОТО...' : 'ПОДОБРАТЬ РЕЦЕПТЫ 🍲'}
        </button>
      </div>
    </form>
  );
}