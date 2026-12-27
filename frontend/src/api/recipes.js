const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export async function recognizePhotoApi(file) {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${API_URL}/api/recognize`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Не удалось распознать фото');
  }
  return res.json();
}

export async function generateRecipesApi(payload) {
  const res = await fetch(`${API_URL}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Не удалось подобрать рецепты');
  }
  return res.json();
}

export async function replaceIngredientApi(recipe, ingredientId) {
  const res = await fetch(`${API_URL}/api/replace`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipe, ingredientId }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Не удалось заменить ингредиент');
  }
  return res.json();
}

export async function generateImageApi(prompt) {
  const res = await fetch(`${API_URL}/api/image`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });
  if (!res.ok) return { image: null };
  return res.json();
}