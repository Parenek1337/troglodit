import os
import json
import base64
import random
from typing import List
import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from google import genai
from google.genai import types

load_dotenv()

API_KEY = os.getenv("GEMINI_API_KEY")
if not API_KEY:
    raise RuntimeError("Не найден GEMINI_API_KEY в файле backend/.env")

client = genai.Client(api_key=API_KEY)
TEXT_MODEL = "gemini-3.5-flash-lite"

# Все актуальные модели генерации картинок Gemini (сначала самые быстрые/доступные)
IMAGE_MODELS = [
    "gemini-3.1-flash-lite-image",
    "gemini-nano-banana-2.1",
    "gemini-nano-banana-3",
    "gemini-3.1-flash-image",
    "gemini-3-pro-image",
]

# Чтобы запасной поиск никогда не выдавал одинаковые фотки двум разным рецептам
used_fallback_urls = set()

app = FastAPI(title="Троглодит AI Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ===== СХЕМЫ ДАННЫХ =====
class RecognizedProducts(BaseModel):
    ingredients: List[str]


class IngredientItem(BaseModel):
    id: str
    name: str
    amount: str


class NutritionInfo(BaseModel):
    calories: int
    protein: int
    fat: int
    carbs: int


class RecipeItem(BaseModel):
    id: str
    title: str
    badge: str
    timeMinutes: int
    difficulty: str
    appliances: List[str]
    matchPercent: int
    description: str
    nutrition: NutritionInfo
    imagePrompt: str
    ingredients: List[IngredientItem]
    steps: List[str]


class RecipesResponse(BaseModel):
    recipes: List[RecipeItem]


class GenerateRequest(BaseModel):
    ingredients: List[str]
    appliances: List[str]
    difficultyTitle: str
    difficultySub: str


class ImageRequest(BaseModel):
    prompt: str


class ReplaceRequest(BaseModel):
    recipe: dict
    ingredientId: str


class ReplaceResponse(BaseModel):
    newName: str
    newAmount: str
    note: str
    updatedSteps: List[str]


# ===== 1. РАСПОЗНАВАНИЕ ПРОДУКТОВ ПО ФОТО =====
@app.post("/api/recognize")
async def recognize_photo(file: UploadFile = File(...)):
    try:
        image_bytes = await file.read()
        mime_type = file.content_type or "image/jpeg"

        prompt = (
            "Посмотри на фото холодильника или продуктов на столе. "
            "Перечисли все съедобные продукты, которые ты видишь, короткими простыми словами "
            "на русском языке в нижнем регистре (например: 'куриное филе', 'сметана', 'яйца', 'сыр'). "
            "Не выдумывай продукты, которых нет на фото."
        )

        response = client.models.generate_content(
            model=TEXT_MODEL,
            contents=[
                types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
                prompt,
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=RecognizedProducts,
                temperature=0.2,
            ),
        )

        data = json.loads(response.text)
        return {"ingredients": data.get("ingredients", [])}
    except Exception as e:
        print(f"[Recognize ERROR]: {e}")
        raise HTTPException(status_code=500, detail=f"Ошибка распознавания фото: {str(e)}")


# ===== 2. ГЕНЕРАЦИЯ 3 РЕЦЕПТОВ =====
@app.post("/api/generate")
async def generate_recipes(req: GenerateRequest):
    used_fallback_urls.clear()
    try:
        appliances_map = {
            "pan": "Сковорода",
            "microwave": "Микроволновка",
            "pot": "Кастрюля",
            "oven": "Духовка",
            "kettle": "Чайник",
        }
        appliances_ru = [appliances_map.get(a, a) for a in req.appliances]

        prompt = f"""
Ты — умный и практичный су-шеф для приложения «Троглодит».
Придумай ровно 3 разных, вкусных и реалистичных рецепта на русском языке строго под условия пользователя:
- Продукты в наличии: {", ".join(req.ingredients)}
- Доступная посуда и техника: {", ".join(appliances_ru)}
- Желаемое время и сложность: {req.difficultyTitle} {req.difficultySub}

ЖЁСТКИЕ ПРАВИЛА:
1. Запрещено использовать посуду/технику, которой нет в списке доступной! Например, если выбрана только Сковорода, готовь всё в одной сковороде.
2. Базовые вещи вроде соли, перца, воды и масла можно считать доступными по умолчанию.
3. Поле `badge` — короткий ярлык из 1–2 слов капсом (например: 'ХИТ ЗА 10 МИН', 'СЫТНЫЙ УЖИН', 'МИНИМУМ ПОСУДЫ').
4. Поле `nutrition` — реалистичный расчёт КБЖУ на 1 порцию (целые числа: calories, protein, fat, carbs).
5. Поле `imagePrompt` — точное описание готового блюда на английском из 3–6 слов (например: 'creamy chicken pasta in skillet', 'chicken pieces in sour cream onion sauce', 'baked pasta with sausage in ceramic bowl').
6. У каждого рецепта и каждого ингредиента должен быть уникальный латинский `id`.
7. В шагах обязательно указывай конкретное время приготовления в минутах или секундах (например, «Обжарь 5 минут», «Туши 8 минут»), чтобы пользователь мог запускать таймеры.
"""

        response = client.models.generate_content(
            model=TEXT_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=RecipesResponse,
                temperature=0.7,
            ),
        )

        data = json.loads(response.text)
        recipes = data.get("recipes", [])
        for r in recipes:
            r["image"] = None

        return {"recipes": recipes}
    except Exception as e:
        print(f"[Generate ERROR]: {e}")
        raise HTTPException(status_code=500, detail=f"Ошибка генерации рецептов: {str(e)}")


# ===== 3. РЕАЛЬНЫЕ ФОТКИ БЛЮД БЕЗ КЛЮЧЕЙ И ЛИМИТОВ (THEMEALDB С ПРИОРИТЕТОМ) =====
PRIORITY_WORDS = [
    "pasta", "macaroni", "spaghetti", "noodle", "lasagna",
    "chicken", "sausage", "bacon", "pork", "beef", "meat", "steak", "cutlet",
    "omelet", "omelette", "egg", "pancake", "sandwich", "burger", "pizza",
    "soup", "stew", "curry", "casserole", "bake", "rice", "pilaf", "risotto",
    "potato", "salad", "fish", "salmon", "shrimp", "cheese",
]

STOP_WORDS = {
    "fried", "creamy", "crispy", "quick", "easy", "lazy", "spicy", "sweet",
    "sour", "warm", "hot", "tasty", "delicious", "simple", "homemade", "rustic",
    "with", "and", "the", "in", "on", "of", "for", "sauce", "dish", "meal",
    "bowl", "skillet", "pan", "plate", "microwave", "onion", "garlic", "cream",
}

CATEGORY_MAP = {
    "pasta": "Pasta",
    "macaroni": "Pasta",
    "spaghetti": "Pasta",
    "noodle": "Pasta",
    "chicken": "Chicken",
    "pork": "Pork",
    "sausage": "Pork",
    "bacon": "Pork",
    "beef": "Beef",
    "meat": "Beef",
    "egg": "Breakfast",
    "omelet": "Breakfast",
    "omelette": "Breakfast",
    "pancake": "Breakfast",
    "fish": "Seafood",
    "salmon": "Seafood",
    "shrimp": "Seafood",
    "salad": "Vegetarian",
    "vegetable": "Vegetarian",
    "potato": "Side",
    "rice": "Miscellaneous",
    "soup": "Starter",
}


@app.post("/api/image")
async def generate_dish_image_endpoint(req: ImageRequest):
    raw_words = [
        w.strip(".,!?:;\"'()").lower()
        for w in req.prompt.split()
        if len(w.strip(".,!?:;\"'()")) >= 3
    ]

    # 1. Сначала ставим главные продуктовые слова, потом остальные (выкидывая мусор вроде fried/onion)
    clean_words = [w for w in raw_words if w not in STOP_WORDS]
    ordered_words = [
        w for w in clean_words if any(p in w for p in PRIORITY_WORDS)
    ] + [
        w for w in clean_words if not any(p in w for p in PRIORITY_WORDS)
    ]

    # Маппинг синонимов, которых нет в базе TheMealDB напрямую
    search_terms = []
    for w in ordered_words:
        if "macaroni" in w or "penne" in w:
            search_terms.append("pasta")
        elif "omelet" in w:
            search_terms.append("omelette")
        else:
            search_terms.append(w)

    async with httpx.AsyncClient(timeout=10.0) as http:
        candidates = []

        # Попытка 1: поиск по названию блюда
        for term in search_terms:
            try:
                res = await http.get(
                    "https://www.themealdb.com/api/json/v1/1/search.php",
                    params={"s": term},
                )
                meals = res.json().get("meals") or []
                for m in meals:
                    thumb = m.get("strMealThumb")
                    if thumb and thumb not in used_fallback_urls:
                        candidates.append(thumb)
                if candidates:
                    print(f"[Image] TheMealDB search OK: '{term}' (из '{req.prompt}')")
                    break
            except Exception as e:
                print(f"[Image] TheMealDB search ошибка: {e}")

        # Попытка 2: поиск по главному ингредиенту
        if not candidates:
            for term in search_terms:
                try:
                    res = await http.get(
                        "https://www.themealdb.com/api/json/v1/1/filter.php",
                        params={"i": term},
                    )
                    meals = res.json().get("meals") or []
                    for m in meals:
                        thumb = m.get("strMealThumb")
                        if thumb and thumb not in used_fallback_urls:
                            candidates.append(thumb)
                    if candidates:
                        print(f"[Image] TheMealDB ingredient OK: '{term}'")
                        break
                except Exception as e:
                    print(f"[Image] TheMealDB ingredient ошибка: {e}")

        # Попытка 3: поиск по категории блюда
        if not candidates:
            category = "Miscellaneous"
            for word in search_terms:
                for key, cat in CATEGORY_MAP.items():
                    if key in word:
                        category = cat
                        break
            try:
                res = await http.get(
                    "https://www.themealdb.com/api/json/v1/1/filter.php",
                    params={"c": category},
                )
                meals = res.json().get("meals") or []
                for m in meals:
                    thumb = m.get("strMealThumb")
                    if thumb and thumb not in used_fallback_urls:
                        candidates.append(thumb)
            except Exception as e:
                print(f"[Image] TheMealDB category ошибка: {e}")

        if candidates:
            chosen = random.choice(candidates[:8])
            used_fallback_urls.add(chosen)
            return {"image": chosen}

    return {"image": None}


# ===== 4. УМНАЯ ЗАМЕНА ИНГРЕДИЕНТА =====
@app.post("/api/replace")
async def replace_ingredient(req: ReplaceRequest):
    try:
        recipe = req.recipe
        target = next(
            (i for i in recipe.get("ingredients", []) if i["id"] == req.ingredientId),
            None,
        )
        if not target:
            raise HTTPException(status_code=404, detail="Ингредиент не найден")

        prompt = f"""
Пользователь готовит блюдо «{recipe['title']}», но у него нет ингредиента: «{target['name']}» ({target['amount']}).

Текущие ингредиенты: {json.dumps(recipe['ingredients'], ensure_ascii=False)}
Текущие шаги: {json.dumps(recipe['steps'], ensure_ascii=False)}
Доступная посуда: {", ".join(recipe.get('appliances', []))}

Задача:
1. Подбери самую реалистичную и доступную замену для «{target['name']}».
2. Пересчитай точную граммовку (`newAmount`) для этой замены.
3. В `note` напиши коротко, например: "вместо {target['name'].lower()}".
4. В `updatedSteps` верни ПОЛНЫЙ обновлённый список шагов приготовления с учётом замены (указывай время в минутах/секундах для таймеров).
"""

        response = client.models.generate_content(
            model=TEXT_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=ReplaceResponse,
                temperature=0.5,
            ),
        )

        return json.loads(response.text)
    except Exception as e:
        print(f"[Replace ERROR]: {e}")
        raise HTTPException(status_code=500, detail=f"Ошибка замены ингредиента: {str(e)}")