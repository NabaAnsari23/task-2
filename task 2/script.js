(function(){
  const STORAGE_KEY = 'pantryBoxRecipes';
  const THEME_KEY = 'pantryBoxTheme';
  const CATEGORIES = ['Breakfast','Lunch','Dinner','Dessert','Snack'];

  const seedData = [
    { id: crypto.randomUUID(), title:"Waffles and Pancakes", category:"Breakfast", time:20, ingredients:["2 eggs","1 cup flour","1 tsp baking powder","1 cup milk","a pinch of salt"], fav:true },
    { id: crypto.randomUUID(), title:"Butter Chicken", category:"Dinner", time:35, ingredients:["2 chicken breasts","1 lemon","2 cloves garlic","1 tbsp olive oil","fresh thyme"], fav:false },
    { id: crypto.randomUUID(), title:"Chicken Salad Wrap", category:"Lunch", time:15, ingredients:["1 can chickpeas","2 tbsp yogurt","1 tortilla","handful spinach","1/2 cucumber"], fav:false },
    { id: crypto.randomUUID(), title:"Dark Chocolate ", category:"Dessert", time:10, ingredients:["200g dark chocolate","1/4 cup almonds","sea salt flakes"], fav:true },
    { id: crypto.randomUUID(), title:"Spiced Roasted Chicken", category:"Snack", time:25, ingredients:["1 can chickpeas","1 tsp paprika","1 tsp cumin","1 tbsp olive oil"], fav:false }
  ];

  // ---------- State ----------
  let recipes = loadRecipes();
  let activeFilter = 'All';
  let searchTerm = '';
  let sortBy = 'newest';
  let editingId = null;

  function loadRecipes(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      if(!raw) { return seedData; }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length ? parsed : seedData;
    }catch(e){
      console.error('Could not read saved recipes', e);
      return seedData;
    }
  }

  function saveRecipes(){
    try{
      localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes));
    }catch(e){
      console.error('Could not save recipes', e);
    }
  }

  // ---------- Elements ----------
  const grid = document.getElementById('grid');
  const cardCount = document.getElementById('cardCount');
  const form = document.getElementById('recipeForm');
  const formMsg = document.getElementById('formMsg');
  const searchInput = document.getElementById('searchInput');
  const tabs = document.getElementById('tabs');
  const sortSelect = document.getElementById('sortSelect');
  const themeToggle = document.getElementById('themeToggle');
  const toastContainer = document.getElementById('toastContainer');
  const printArea = document.getElementById('printArea');
  const statTotal = document.getElementById('statTotal');
  const statAvgTime = document.getElementById('statAvgTime');
  const statFav = document.getElementById('statFav');

  // ---------- Theme ----------
  function applyTheme(theme){
    document.documentElement.setAttribute('data-theme', theme);
    themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
  }
  let theme = localStorage.getItem(THEME_KEY) || 'light';
  applyTheme(theme);
  themeToggle.addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, theme);
    applyTheme(theme);
  });

  // ---------- Toasts ----------
  function showToast(message){
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = message;
    toastContainer.appendChild(t);
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 250);
    }, 2500);
  }

  // ---------- Stats ----------
  function setStat(el, val){
    if(el.textContent !== String(val)){
      el.textContent = val;
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    }
  }

  function updateStats(){
    const total = recipes.length;
    const avg = total ? Math.round(recipes.reduce((sum, r) => sum + Number(r.time), 0) / total) : 0;
    const favCount = recipes.filter(r => r.fav).length;
    setStat(statTotal, total);
    setStat(statAvgTime, avg);
    setStat(statFav, favCount);
  }

  // ---------- Filtering + sorting ----------
  function getVisibleRecipes(){
    const filtered = recipes.filter(r => {
      const matchesFilter =
        activeFilter === 'All' ? true :
        activeFilter === 'Favorites' ? r.fav :
        r.category === activeFilter;

      const matchesSearch = searchTerm === '' ||
        r.title.toLowerCase().includes(searchTerm) ||
        r.ingredients.join(' ').toLowerCase().includes(searchTerm);

      return matchesFilter && matchesSearch;
    });

    const sorted = [...filtered];
    if(sortBy === 'az'){
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    } else if(sortBy === 'time'){
      sorted.sort((a, b) => a.time - b.time);
    } else if(sortBy === 'fav'){
      sorted.sort((a, b) => (b.fav === a.fav) ? 0 : (b.fav ? 1 : -1));
    }
    return sorted;
  }

  // ---------- Rendering ----------
  function escapeHtml(str){
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
  function escapeAttr(str){
    return escapeHtml(str).replace(/"/g, '&quot;');
  }

  function renderCard(r, index){
    if(editingId === r.id){
      return `
        <article class="card editing" data-id="${r.id}" style="animation-delay:${index * 40}ms">
          <span class="card-tag">Editing</span>
          <div class="edit-form">
            <input type="text" class="edit-title" value="${escapeAttr(r.title)}" placeholder="Recipe name">
            <div class="edit-row">
              <select class="edit-category">
                ${CATEGORIES.map(c => `<option value="${c}" ${c === r.category ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
              <input type="number" class="edit-time" value="${r.time}" min="1" placeholder="Minutes">
            </div>
            <textarea class="edit-ingredients" rows="3">${escapeHtml(r.ingredients.join(', '))}</textarea>
            <div class="edit-actions">
              <button type="button" class="primary small" data-action="save-edit">Save</button>
              <button type="button" class="ghost small" data-action="cancel-edit">Cancel</button>
            </div>
          </div>
        </article>
      `;
    }

    return `
      <article class="card" data-id="${r.id}" style="animation-delay:${index * 40}ms">
        <span class="card-tag">${escapeHtml(r.category)}</span>
        <h3>${escapeHtml(r.title)}</h3>
        <div class="card-meta">
          <span>⏱ ${r.time} min</span>
          <span>${r.ingredients.length} ingredients</span>
        </div>
        <div class="card-ingredients">${r.ingredients.map(i => `• ${escapeHtml(i)}`).join('<br>')}</div>
        <div class="card-footer">
          <button class="icon-btn fav ${r.fav ? 'active' : ''}" data-action="fav" title="Toggle favorite">★</button>
          <div class="footer-actions">
            <button class="icon-btn edit" data-action="edit" title="Edit recipe">✎</button>
            <button class="icon-btn print" data-action="print" title="Print recipe">🖨</button>
            <button class="icon-btn del" data-action="del" title="Delete recipe">✕</button>
          </div>
        </div>
      </article>
    `;
  }

  function render(){
    updateStats();
    const visible = getVisibleRecipes();
    cardCount.textContent = `${visible.length} card${visible.length !== 1 ? 's' : ''} in view · ${recipes.length} total`;

    if(visible.length === 0){
      grid.innerHTML = `<div class="empty-state">No recipes match. Try a different search or filter — or file a new card above.</div>`;
      return;
    }

    grid.innerHTML = visible.map((r, i) => renderCard(r, i)).join('');
  }

  // ---------- Print ----------
  function printRecipe(r){
    printArea.innerHTML = `
      <h1>${escapeHtml(r.title)}</h1>
      <p><strong>Category:</strong> ${escapeHtml(r.category)} &nbsp; <strong>Time:</strong> ${r.time} min</p>
      <h2>Ingredients</h2>
      <ul>${r.ingredients.map(i => `<li>${escapeHtml(i)}</li>`).join('')}</ul>
    `;
    document.body.classList.add('printing');
    window.print();
  }
  window.addEventListener('afterprint', () => {
    document.body.classList.remove('printing');
    printArea.innerHTML = '';
  });

  // ---------- Event delegation on the grid ----------
  grid.addEventListener('click', (e) => {
    const actionBtn = e.target.closest('[data-action]');
    const card = e.target.closest('.card');
    if(!card) return;
    const id = card.dataset.id;

    if(actionBtn){
      e.stopPropagation();
      const action = actionBtn.dataset.action;

      if(action === 'fav'){
        recipes = recipes.map(r => r.id === id ? {...r, fav: !r.fav} : r);
        saveRecipes();
        render();
      } else if(action === 'del'){
        recipes = recipes.filter(r => r.id !== id);
        saveRecipes();
        showToast('Recipe deleted.');
        render();
      } else if(action === 'edit'){
        editingId = id;
        render();
        const titleInput = grid.querySelector(`[data-id="${id}"] .edit-title`);
        if(titleInput) titleInput.focus();
      } else if(action === 'cancel-edit'){
        editingId = null;
        render();
      } else if(action === 'save-edit'){
        const titleVal = card.querySelector('.edit-title').value.trim();
        const categoryVal = card.querySelector('.edit-category').value;
        const timeVal = parseInt(card.querySelector('.edit-time').value, 10);
        const ingredientsVal = card.querySelector('.edit-ingredients').value.trim();

        if(!titleVal || !ingredientsVal || !timeVal || timeVal <= 0){
          showToast('Please fill in all fields correctly.');
          return;
        }
        const ingredientsArr = ingredientsVal.split(',').map(s => s.trim()).filter(Boolean);
        recipes = recipes.map(r => r.id === id ? {...r, title: titleVal, category: categoryVal, time: timeVal, ingredients: ingredientsArr} : r);
        editingId = null;
        saveRecipes();
        showToast('Recipe updated.');
        render();
      } else if(action === 'print'){
        const r = recipes.find(x => x.id === id);
        if(r) printRecipe(r);
      }
      return;
    }

    if(card.classList.contains('editing')) return;
    card.classList.toggle('expanded');
  });

  // ---------- Filter tabs ----------
  tabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.tab');
    if(!btn) return;
    tabs.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    activeFilter = btn.dataset.filter;
    render();
  });

  // ---------- Sort ----------
  sortSelect.addEventListener('change', (e) => {
    sortBy = e.target.value;
    render();
  });

  // ---------- Search ----------
  searchInput.addEventListener('input', (e) => {
    searchTerm = e.target.value.trim().toLowerCase();
    render();
  });

  // ---------- Keyboard shortcuts ----------
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if(e.key === '/' && !typing){
      e.preventDefault();
      searchInput.focus();
    }
    if(e.key === 'Escape' && editingId){
      editingId = null;
      render();
    }
  });

  // ---------- Add recipe form ----------
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('titleInput').value.trim();
    const category = document.getElementById('categoryInput').value;
    const time = parseInt(document.getElementById('timeInput').value, 10);
    const ingredientsRaw = document.getElementById('ingredientsInput').value.trim();

    if(!title || !ingredientsRaw || !time || time <= 0){
      formMsg.textContent = 'Please fill in a name, a positive time, and at least one ingredient.';
      return;
    }

    const ingredients = ingredientsRaw.split(',').map(s => s.trim()).filter(Boolean);

    recipes.unshift({
      id: crypto.randomUUID(),
      title, category, time, ingredients, fav:false
    });

    saveRecipes();
    form.reset();
    formMsg.textContent = '';
    showToast(`Added "${title}" to the box.`);
    render();
  });

  render();
})();