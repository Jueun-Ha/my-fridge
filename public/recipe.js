// 5주차: 식품안전나라 CSV 기반 레시피 추천
// recipes.json은 식품의약품안전처 조리식품 레시피 DB를 가공한 파일입니다.
// main.html에서 main.js보다 먼저 불러옵니다.
(function () {
  const ingredientsBox = document.querySelector("#recipe-ingredients");
  const button = document.querySelector("#recipe-button");
  const list = document.querySelector("#recipe-list");
  if (!ingredientsBox || !button || !list) return;

  let recipeCache = null;
  let previousIngredients = "";

  // 표기가 다른 동일 재료를 비교하기 위한 이름 정리
  function normalizeName(name) {
    const key = String(name).trim().replace(/\s+/g, "").toLowerCase();
    const aliases = {
      "계란": "달걀", "계란노른자": "달걀노른자", "계란흰자": "달걀흰자",
      "요구르트": "요거트", "플레인요거트": "요거트",
      "플레인요구르트": "요거트",
      "쇠고기": "소고기", "우육": "소고기", "양송이": "양송이버섯",
      "마늘다진것": "마늘", "다진마늘": "마늘", "다진양파": "양파",
      "쭈꾸미": "주꾸미"
    };
    return Object.prototype.hasOwnProperty.call(aliases, key) ? aliases[key] : key;
  }

  // 물과 기본 양념은 구비되어 있다고 가정하여 일치율에서 제외
  const basics = new Set([
    "물", "소금", "저염소금", "천일염", "설탕", "황설탕", "흑설탕",
    "식용유", "올리브유", "올리브오일", "카놀라유", "포도씨유",
    "튀김기름", "참기름", "들기름", "후추", "후춧가루", "흰후추",
    "흰후춧가루", "통후추", "간장", "저염간장", "국간장", "진간장",
    "식초", "통깨", "참깨", "깨"
  ].map(normalizeName));

  function makeElement(tag, className, value) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (value !== undefined) el.textContent = value;
    return el;
  }

  // 기존 main.js의 foods와 getDaysRemaining()을 사용
  function availableFoods() {
    return foods.filter(function (food) {
      return food.expiry && Number(food.quantity) > 0 &&
        getDaysRemaining(food.expiry) >= 0;
    });
  }

  function showMessage(message) {
    list.replaceChildren(makeElement("p", "recipe-empty", message));
  }

  // renderFoods()가 호출할 함수
  window.updateRecipeIngredients = function () {
    const names = [...new Set(availableFoods().map(function (food) {
      return food.name;
    }))];
    ingredientsBox.replaceChildren();
    if (!names.length) {
      ingredientsBox.textContent = "사용 가능한 식재료가 없습니다.";
    } else {
      names.forEach(function (name) {
        ingredientsBox.appendChild(makeElement("span", "ingredient-tag", name));
      });
    }

    const current = JSON.stringify(availableFoods().map(function (food) {
      return [normalizeName(food.name), food.expiry];
    }).sort());
    if (previousIngredients !== current) {
      previousIngredients = current;
      showMessage("내 식재료로 레시피를 찾아보세요.");
    }
  };

  // 첫 추천 때 JSON 다운로드, 이후에는 메모리의 데이터를 재사용
  async function loadRecipes() {
    if (recipeCache !== null) return recipeCache;
    const response = await fetch("recipes.json");
    if (response.status === 401 ||
        (response.redirected && new URL(response.url).pathname === "/login")) {
     const error = new Error("로그인 세션이 만료되었습니다.");
     error.name = "SessionExpiredError";
     throw error;
    }
    if (!response.ok) throw new Error("recipes.json을 불러오지 못했습니다.");
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("레시피 데이터 형식이 올바르지 않습니다.");
    recipeCache = data;
    return recipeCache;
  }

  function compareRecipes(recipes) {
    const available = availableFoods();
    const keys = new Set(available.map(function (food) {
      return normalizeName(food.name);
    }));
    const soon = new Set(available.filter(function (food) {
      return getDaysRemaining(food.expiry) <= 3;
    }).map(function (food) {
      return normalizeName(food.name);
    }));

    return recipes.map(function (recipe) {
      // 같은 재료의 표기 변형이 중복 집계되는 것을 방지
      const required = new Map();
      recipe.ingredients.forEach(function (name) {
        const key = normalizeName(name);
        if (key && !basics.has(key) && !required.has(key)) required.set(key, name);
      });
      const needed = Array.from(required.values());
      const owned = needed.filter(function (name) {
        return keys.has(normalizeName(name));
      });
      const missing = needed.filter(function (name) {
        return !keys.has(normalizeName(name));
      });
      const match = needed.length ? Math.round(owned.length / needed.length * 100) : 0;
      const urgent = owned.filter(function (name) {
        return soon.has(normalizeName(name));
      }).length;
      return { recipe, owned, missing, match, urgent };
    }).filter(function (result) {
      return result.owned.length > 0;
    }).sort(function (a, b) {
      return b.match - a.match || b.urgent - a.urgent ||
        b.owned.length - a.owned.length || a.recipe.name.localeCompare(b.recipe.name, "ko");
    }).slice(0, 10);
  }

  function renderRecipes(results) {
    list.replaceChildren();
    if (!results.length) {
      showMessage("보유 식재료와 일치하는 레시피가 없습니다.");
      return;
    }
    list.appendChild(makeElement("p", "recipe-info", "추천 " + results.length + "개 · 기본 양념 제외, 재료 종류 기준"));
    results.forEach(function (result) {
      const recipe = result.recipe;
      const card = makeElement("div", "recipe-card");
      const top = makeElement("div", "recipe-top");
      const content = makeElement("div", "recipe-content");

      const fallback = function () {
        return makeElement("div", "recipe-image recipe-image-empty", "사진 없음");
      };
      if (recipe.image) {
        const img = makeElement("img", "recipe-image");
        img.alt = recipe.name;
        img.loading = "lazy";
        img.addEventListener("error", function () { img.replaceWith(fallback()); }, {once: true});
        img.src = recipe.image;
        top.appendChild(img);
      } else {
        top.appendChild(fallback());
      }
      top.appendChild(content);

      const title = makeElement("h3", "", recipe.name);
      const calories = String(recipe.calories || "").trim();
      const info = makeElement("p", "recipe-info",
        "재료 일치율 " + result.match + "%" +
        (calories && Number.isFinite(Number(calories)) && Number(calories) > 0 ? " · 열량 " + calories + " kcal" : ""));
      const progress = makeElement("div", "recipe-progress");
      progress.setAttribute("role", "progressbar");
      progress.setAttribute("aria-label", "재료 일치율");
      progress.setAttribute("aria-valuemin", "0");
      progress.setAttribute("aria-valuemax", "100");
      progress.setAttribute("aria-valuenow", String(result.match));
      const fill = makeElement("div", "recipe-progress-fill");
      fill.style.width = result.match + "%";
      progress.appendChild(fill);

      content.append(title, info, progress,
        makeElement("p", "recipe-owned", "현재 보유: " + result.owned.join(", ")));
      if (result.missing.length) {
        content.appendChild(makeElement("p", "recipe-missing", "부족한 재료: " + result.missing.join(", ")));
      }
      card.appendChild(top);

      // 원본 재료 및 조리 방법 보기
      const view = makeElement("button", "recipe-view-button", "레시피 보기");
      view.type = "button";
      view.setAttribute("aria-expanded", "false");
      const detail = makeElement("div", "recipe-detail");
      detail.hidden = true;
      detail.append(
        makeElement("strong", "", "필요 재료 (원본)"),
        makeElement("p", "", recipe.rawIngredients),
        makeElement("strong", "", "조리 방법")
      );
      if (recipe.steps.length) {
        recipe.steps.forEach(function (step) {
          detail.appendChild(makeElement("p", "", step));
        });
      } else {
        detail.appendChild(makeElement("p", "", "제공된 조리 방법이 없습니다."));
      }
      view.addEventListener("click", function () {
        detail.hidden = !detail.hidden;
        view.textContent = detail.hidden ? "레시피 보기" : "레시피 접기";
        view.setAttribute("aria-expanded", String(!detail.hidden));
      });
      card.append(view, detail);

      // 기존 장보기 목록과 연결 (중복 방지)
      if (result.missing.length) {
        const shopping = makeElement("button", "recipe-shopping-button", "부족한 재료 장보기 목록에 추가 +");
        shopping.type = "button";
        shopping.addEventListener("click", function () {
          result.missing.forEach(function (name) {
            const existing = shoppingItems.find(function (item) {
              return normalizeName(item.name) === normalizeName(name);
            });
            if (!existing) addShoppingItem(name);
            else existing.checked = false;
          });
          saveData();
          renderShopping();
          shopping.textContent = "장보기 목록에 추가 완료";
          shopping.disabled = true;
        });
        card.appendChild(shopping);
      }
      list.appendChild(card);
    });
  }

  button.addEventListener("click", async function () {
    if (!availableFoods().length) {
      showMessage("소비기한이 지나지 않은 식재료를 먼저 등록해 주세요.");
      return;
    }
    button.disabled = true;
    button.textContent = "레시피 찾는 중...";
    showMessage("레시피 데이터를 불러오고 있습니다.");
    try {
      const recipes = await loadRecipes();
      renderRecipes(compareRecipes(recipes));
    } catch (error) {
      console.error(error);

      if (error.name === "SessionExpiredError") {
        alert("로그인 시간이 만료되었습니다. 다시 로그인해 주세요.");
        window.location.replace("/login");
        return;
      }

      showMessage("레시피를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      button.disabled = false;
      button.textContent = "내 식재료로 레시피 찾기";
    }
  });

  // 공공데이터 출처 표시 (HTML에 이미 있다면 중복 추가하지 않음)
  const panel = list.closest(".recipe-panel");
  if (panel && !panel.querySelector(".recipe-source")) {
    const source = makeElement("p", "recipe-source", "레시피 출처: ");
    const link = makeElement("a", "", "식품의약품안전처 식품안전나라");
    link.href = "https://www.foodsafetykorea.go.kr/api/newDatasetDetail.do?svc_no=COOKRCP01";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    source.appendChild(link);
    panel.appendChild(source);
  }
})();
