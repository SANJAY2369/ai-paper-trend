const state = {
  papers: [],
  activeSection: 'dashboard',
  currentFilters: { query: '', year: '', category: '', author: '' },
  bookmarks: new Set(JSON.parse(localStorage.getItem('bookmarks') || '[]')),
  searchHistory: JSON.parse(localStorage.getItem('searchHistory') || '[]'),
  recentlyViewed: JSON.parse(localStorage.getItem('recentViewed') || '[]'),
};

const titleSeeds = [
  'Adaptive', 'Neural', 'Multimodal', 'Generative', 'Federated', 'Self-Supervised', 'Graph', 'Diffusion', 'Efficient', 'Robust', 'Causal', 'Open-World', 'Temporal', 'Transfer', 'Quantum', 'Explainable'
];
const nounSeeds = [
  'Reasoning', 'Optimization', 'Inference', 'Compression', 'Synthesis', 'Planning', 'Learning', 'Detection', 'Forecasting', 'Memory', 'Navigation', 'Control', 'Attention', 'Alignment', 'Segmentation', 'Interpretation'
];
const authorSeeds = [
  'Dr. Maya Chen', 'Prof. Elias Moreno', 'Dr. Nia Shah', 'Ava Patel', 'Jordan Liu', 'Mina Alvarez', 'Theo Brooks', 'Sara Kim', 'Noah Singh', 'Lina Ortiz', 'Ravi Desai', 'Iris Zhang', 'Kai Watson', 'Selene Cruz', 'Owen Hall', 'Priya Nair'
];
const categorySeeds = ['Computer Vision', 'NLP', 'Robotics', 'Graph ML', 'Reinforcement Learning', 'Healthcare AI', 'Bioinformatics', 'Security AI', 'Speech Tech', 'Edge AI'];

function generateFallbackPapers() {
  const papers = [];
  const years = Array.from({ length: 10 }, (_, index) => 2015 + index);
  for (let i = 0; i < 100; i += 1) {
    const year = years[i % years.length];
    const title = `${titleSeeds[i % titleSeeds.length]} ${nounSeeds[(i * 3) % nounSeeds.length]} for ${categorySeeds[i % categorySeeds.length]}`;
    const author = authorSeeds[(i * 2) % authorSeeds.length];
    const category = categorySeeds[i % categorySeeds.length];
    const keywords = [category.toLowerCase().replace(/\s+/g, '-'), `${titleSeeds[i % titleSeeds.length].toLowerCase()}`, `study-${(i % 9) + 1}`];
    papers.push({ id: i + 1, title, author, year, category, keywords });
  }
  return papers;
}

async function loadPapers() {
  try {
    const response = await fetch('data.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('Unable to load data');
    const data = await response.json();
    const normalized = Array.isArray(data) && data.length ? data : [];
    state.papers = normalized.length >= 100 ? normalized.slice(0, 100) : [...normalized, ...generateFallbackPapers().slice(normalized.length)];
  } catch (error) {
    console.warn('Falling back to generated data', error);
    state.papers = generateFallbackPapers();
  }
}

function hydrateFilters() {
  const yearFilter = document.getElementById('yearFilter');
  const categoryFilter = document.getElementById('categoryFilter');
  const authorFilter = document.getElementById('authorFilter');

  const years = [...new Set(state.papers.map((paper) => paper.year))].sort((a, b) => b - a);
  const categories = [...new Set(state.papers.map((paper) => paper.category))].sort();
  const authors = [...new Set(state.papers.map((paper) => paper.author))].sort();

  years.forEach((year) => {
    const option = document.createElement('option');
    option.value = year;
    option.textContent = year;
    yearFilter.appendChild(option);
  });
  categories.forEach((category) => {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    categoryFilter.appendChild(option);
  });
  authors.forEach((author) => {
    const option = document.createElement('option');
    option.value = author;
    option.textContent = author;
    authorFilter.appendChild(option);
  });
}

function getFilteredPapers() {
  const { query, year, category, author } = state.currentFilters;
  const needle = query.toLowerCase();
  return state.papers.filter((paper) => {
    const matchesQuery = !needle || `${paper.title} ${paper.author} ${paper.keywords.join(' ')}`.toLowerCase().includes(needle);
    const matchesYear = !year || paper.year === Number(year);
    const matchesCategory = !category || paper.category === category;
    const matchesAuthor = !author || paper.author === author;
    return matchesQuery && matchesYear && matchesCategory && matchesAuthor;
  });
}

function renderSuggestions(query) {
  const suggestions = document.getElementById('suggestions');
  if (!query) {
    suggestions.innerHTML = '';
    suggestions.classList.remove('show');
    return;
  }

  const matches = state.papers.filter((paper) => `${paper.title} ${paper.author}`.toLowerCase().includes(query.toLowerCase())).slice(0, 5);
  if (!matches.length) {
    suggestions.innerHTML = '<button class="suggestion-item">No matches yet</button>';
    suggestions.classList.add('show');
    return;
  }
  suggestions.innerHTML = matches.map((paper) => `<button class="suggestion-item" data-title="${paper.title}">${paper.title}</button>`).join('');
  suggestions.classList.add('show');
}

function renderSearchHistory() {
  const history = document.getElementById('searchHistory');
  if (!history) return;
  if (!state.searchHistory.length) {
    history.innerHTML = '<div class="history-item empty">No searches yet</div>';
    return;
  }
  history.innerHTML = state.searchHistory.map((item) => `<button class="history-item" data-history-query="${item}">${item}</button>`).join('');
}

function renderDashboardInsights() {
  const paperOfDay = document.getElementById('paperOfDay');
  const trendingTopics = document.getElementById('trendingTopics');
  const recentViews = document.getElementById('recentViews');
  const savedPapers = document.getElementById('savedPapers');
  if (!paperOfDay || !trendingTopics || !recentViews || !savedPapers) return;

  const featured = state.papers[0] || {};
  const topicPills = [...new Set(state.papers.flatMap((paper) => paper.keywords || []).slice(0, 8))].slice(0, 6);
  const recentList = state.recentlyViewed.slice(0, 3).map((id) => state.papers.find((paper) => paper.id === id)).filter(Boolean);

  paperOfDay.innerHTML = `
    <h3>Paper of the Day</h3>
    <p><strong>${featured.title || 'Insight Guide'}</strong></p>
    <p>Impact score: <strong>94/100</strong> · ${featured.category || 'AI Systems'}</p>
    <div class="pill-row"><span class="pill">Fresh signal</span><span class="pill">High attention</span></div>
  `;

  trendingTopics.innerHTML = `
    <h3>Trending Topics</h3>
    <div class="pill-row">${topicPills.map((topic) => `<span class="pill">${topic}</span>`).join('')}</div>
  `;

  recentViews.innerHTML = `
    <h3>Recently Viewed</h3>
    ${recentList.length ? recentList.map((paper) => `<p>${paper.title}</p>`).join('') : '<p>No recent views yet</p>'}
  `;

  savedPapers.innerHTML = `
    <h3>Saved Papers</h3>
    <p><strong>${state.bookmarks.size}</strong> papers saved locally</p>
    <p>Bookmarks sync instantly for quick revisit.</p>
  `;
}

function saveSearchHistory(value) {
  const trimmed = value.trim();
  if (!trimmed) return;
  const unique = [trimmed, ...state.searchHistory.filter((item) => item !== trimmed)].slice(0, 6);
  state.searchHistory = unique;
  localStorage.setItem('searchHistory', JSON.stringify(unique));
  renderSearchHistory();
}

function addRecentViewed(paperId) {
  const next = [paperId, ...state.recentlyViewed.filter((id) => id !== paperId)].slice(0, 5);
  state.recentlyViewed = next;
  localStorage.setItem('recentViewed', JSON.stringify(next));
  renderDashboardInsights();
}

function applyQuickFilter(type) {
  const quickButtons = document.querySelectorAll('.chip-btn');
  quickButtons.forEach((button) => button.classList.toggle('active', button.dataset.quick === type));
  if (type === 'saved') {
    const saved = [...state.bookmarks];
    const papers = saved.length ? state.papers.filter((paper) => saved.includes(paper.id)) : [];
    const grid = document.getElementById('resultsGrid');
    if (!papers.length) {
      grid.innerHTML = '<div class="glass-panel result-card"><h3>No saved papers</h3><p>Bookmark a paper to keep it here.</p></div>';
      return;
    }
    state.currentFilters.query = '';
    grid.innerHTML = papers.slice(0, 12).map((paper) => `
      <article class="glass-panel result-card">
        <h3>${paper.title}</h3>
        <p><strong>${paper.author}</strong> · ${paper.year}</p>
        <div class="tags">${(paper.keywords || []).slice(0, 3).map((tag) => `<span class="tag">${tag}</span>`).join('')}</div>
        <div class="actions-row">
          <button class="secondary-btn" data-paper-id="${paper.id}">View Insights</button>
          <button class="secondary-btn icon-btn-small" data-share-id="${paper.id}"><i class="fa-solid fa-share-nodes"></i></button>
          <button class="secondary-btn icon-btn-small" data-download-id="${paper.id}"><i class="fa-solid fa-download"></i></button>
        </div>
      </article>
    `).join('');
    return;
  }
  if (type === 'recent') {
    const papers = state.recentlyViewed.map((id) => state.papers.find((paper) => paper.id === id)).filter(Boolean);
    const grid = document.getElementById('resultsGrid');
    if (!papers.length) {
      grid.innerHTML = '<div class="glass-panel result-card"><h3>No recent views</h3><p>Open a paper to see it here.</p></div>';
      return;
    }
    grid.innerHTML = papers.slice(0, 12).map((paper) => `
      <article class="glass-panel result-card">
        <h3>${paper.title}</h3>
        <p><strong>${paper.author}</strong> · ${paper.year}</p>
        <div class="tags">${(paper.keywords || []).slice(0, 3).map((tag) => `<span class="tag">${tag}</span>`).join('')}</div>
        <div class="actions-row">
          <button class="secondary-btn" data-paper-id="${paper.id}">View Insights</button>
          <button class="secondary-btn icon-btn-small" data-share-id="${paper.id}"><i class="fa-solid fa-share-nodes"></i></button>
          <button class="secondary-btn icon-btn-small" data-download-id="${paper.id}"><i class="fa-solid fa-download"></i></button>
        </div>
      </article>
    `).join('');
    return;
  }
  if (type === 'multimodal') {
    state.currentFilters.query = 'multimodal';
    renderResults();
    return;
  }
  state.currentFilters.query = '';
  renderResults();
}

async function sharePaper(paper) {
  const text = `${paper.title} — ${paper.author} (${paper.year})\n${paper.category}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: paper.title, text });
      return;
    } catch (error) {
      console.warn('Share canceled', error);
    }
  }
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    alert('Paper details copied to clipboard.');
  }
}

function downloadPaper(paper) {
  const blob = new Blob([`${paper.title}\n${paper.author}\n${paper.category}\n${paper.year}`], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${paper.title.replace(/\s+/g, '-').toLowerCase()}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}

function renderResults() {
  const grid = document.getElementById('resultsGrid');
  const papers = getFilteredPapers();
  if (!papers.length) {
    grid.innerHTML = '<div class="glass-panel result-card"><h3>No papers found</h3><p>Try another keyword or broaden the filters.</p></div>';
    return;
  }

  grid.innerHTML = papers.slice(0, 12).map((paper) => {
    const query = state.currentFilters.query.toLowerCase();
    const matchedTags = (paper.keywords || []).filter((tag) => tag.includes(query));
    return `
      <article class="glass-panel result-card">
        <h3>${paper.title}</h3>
        <p><strong>${paper.author}</strong> · ${paper.year}</p>
        <div class="tags">
          ${(paper.keywords || []).slice(0, 4).map((tag) => `<span class="tag ${matchedTags.includes(tag) ? 'match' : ''}">${tag}</span>`).join('')}
        </div>
        <div class="actions-row">
          <button class="secondary-btn" data-paper-id="${paper.id}">View Insights</button>
          <button class="secondary-btn icon-btn-small" data-share-id="${paper.id}"><i class="fa-solid fa-share-nodes"></i></button>
          <button class="secondary-btn icon-btn-small" data-download-id="${paper.id}"><i class="fa-solid fa-download"></i></button>
          <button class="bookmark-btn ${state.bookmarks.has(paper.id) ? 'active' : ''}" data-bookmark-id="${paper.id}" aria-label="Bookmark paper"><i class="fa-solid fa-bookmark"></i></button>
        </div>
      </article>
    `;
  }).join('');
}

function renderRecommendations() {
  const feed = document.getElementById('recommendationFeed');
  const picks = state.papers.slice(0, 6).map((paper, index) => ({
    ...paper,
    score: (paper.year % 5) + index,
  })).sort((a, b) => b.score - a.score);
  feed.innerHTML = picks.map((paper) => `
    <article class="glass-panel recommendation-card">
      <p class="eyebrow">Recommended for you</p>
      <h3>${paper.title}</h3>
      <p>${paper.author} · ${paper.category}</p>
      <p>Why it fits: high novelty overlap with recent multimodal and retrieval systems.</p>
      <button class="secondary-btn" data-paper-id="${paper.id}">Open summary</button>
    </article>
  `).join('');
}

function renderGaps() {
  const container = document.getElementById('gapGrid');
  const counts = state.papers.reduce((acc, paper) => {
    acc[paper.category] = (acc[paper.category] || 0) + 1;
    return acc;
  }, {});
  const sorted = Object.entries(counts).sort((a, b) => a[1] - b[1]).slice(0, 4);
  container.innerHTML = sorted.map(([category, count]) => `
    <div class="glass-panel gap-card">
      <h3>${category}</h3>
      <p>${count} papers detected · low saturation compared to adjacent clusters</p>
      <div class="progress-track"><div class="progress-fill" style="width:${Math.max(20, count / 2)}%"></div></div>
    </div>
  `).join('');
}

function renderAuthors() {
  const container = document.getElementById('authorsGrid');
  const counts = state.papers.reduce((acc, paper) => {
    acc[paper.author] = (acc[paper.author] || 0) + 1;
    return acc;
  }, {});
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  container.innerHTML = sorted.map(([author, count], index) => {
    const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '✨';
    const badgeClass = index === 0 ? 'gold' : index === 1 ? 'silver' : index === 2 ? 'bronze' : '';
    return `
      <article class="glass-panel author-card">
        <div class="badge ${badgeClass}">${medal} Rank ${index + 1}</div>
        <h3>${author}</h3>
        <p>${count} papers · high citation momentum</p>
      </article>
    `;
  }).join('');
}

function animateCounters() {
  const counters = document.querySelectorAll('[data-counter]');
  counters.forEach((counter) => {
    const key = counter.dataset.counter;
    let target = 0;
    if (key === 'papers') target = state.papers.length;
    if (key === 'authors') target = new Set(state.papers.map((paper) => paper.author)).size;
    if (key === 'categories') target = new Set(state.papers.map((paper) => paper.category)).size;
    if (key === 'growth') target = 29;

    const duration = 900;
    const startTime = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const value = Math.floor(progress * target);
      counter.textContent = key === 'growth' ? `${value}%` : value.toLocaleString();
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  const similarity = document.getElementById('similarityScore');
  if (similarity) {
    let value = 0;
    const step = () => {
      value = Math.min(96, value + 2);
      similarity.textContent = `${value}%`;
      if (value < 96) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

function renderHeatmap() {
  const container = document.getElementById('heatmap');
  if (!container) return;
  const cells = Array.from({ length: 40 }, (_, index) => {
    const intensity = (index % 7) + 1;
    return `<div class="heat-cell ${intensity > 4 ? 'active' : ''}" title="Research activity ${intensity}"></div>`;
  }).join('');
  container.innerHTML = cells;
}

function createCharts() {
  const yearCounts = state.papers.reduce((acc, paper) => {
    acc[paper.year] = (acc[paper.year] || 0) + 1;
    return acc;
  }, {});
  const years = Object.keys(yearCounts).sort((a, b) => Number(a) - Number(b));
  const yearData = years.map((year) => yearCounts[year]);

  const categoryCounts = state.papers.reduce((acc, paper) => {
    acc[paper.category] = (acc[paper.category] || 0) + 1;
    return acc;
  }, {});
  const categories = Object.keys(categoryCounts);
  const categoryData = categories.map((category) => categoryCounts[category]);

  const chartColors = ['#6d7cff', '#19d6c8', '#ff8b4d', '#6ee7f9', '#f472b6', '#a78bfa'];

  const renderFallbackChart = (canvas, type) => {
    const context = canvas.getContext('2d');
    const width = canvas.width = canvas.clientWidth;
    const height = canvas.height = canvas.clientHeight;
    context.clearRect(0, 0, width, height);
    context.fillStyle = 'rgba(255,255,255,0.04)';
    context.fillRect(0, 0, width, height);

    if (type === 'line') {
      const max = Math.max(...yearData, 1);
      context.strokeStyle = '#6d7cff';
      context.lineWidth = 3;
      context.beginPath();
      yearData.forEach((value, index) => {
        const x = (index / Math.max(yearData.length - 1, 1)) * (width - 24) + 12;
        const y = height - 24 - (value / max) * (height - 48);
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.stroke();
      yearData.forEach((value, index) => {
        const x = (index / Math.max(yearData.length - 1, 1)) * (width - 24) + 12;
        const y = height - 24 - (value / max) * (height - 48);
        context.beginPath();
        context.arc(x, y, 4, 0, Math.PI * 2);
        context.fillStyle = '#19d6c8';
        context.fill();
      });
      return;
    }

    if (type === 'bar') {
      const max = Math.max(...categoryData, 1);
      const gap = 16;
      const barWidth = (width - 24 - gap * (categoryData.length - 1)) / categoryData.length;
      categoryData.forEach((value, index) => {
        const x = 12 + index * (barWidth + gap);
        const barHeight = (value / max) * (height - 48);
        const y = height - 24 - barHeight;
        context.fillStyle = chartColors[index % chartColors.length];
        context.fillRect(x, y, barWidth, barHeight);
      });
      return;
    }

    const total = categoryData.reduce((sum, value) => sum + value, 0);
    let startAngle = -Math.PI / 2;
    categoryData.forEach((value, index) => {
      const slice = (value / total) * Math.PI * 2;
      context.beginPath();
      context.moveTo(width / 2, height / 2);
      context.arc(width / 2, height / 2, Math.min(width, height) * 0.28, startAngle, startAngle + slice);
      context.closePath();
      context.fillStyle = chartColors[index % chartColors.length];
      context.fill();
      startAngle += slice;
    });
  };

  if (typeof Chart === 'function') {
    try {
      new Chart(document.getElementById('lineChart'), {
        type: 'line',
        data: {
          labels: years,
          datasets: [{ label: 'Papers by year', data: yearData, borderColor: '#6d7cff', backgroundColor: 'rgba(109,124,255,0.18)', tension: 0.35, fill: true }],
        },
        options: { responsive: true, maintainAspectRatio: false, animation: { duration: 1200 } },
      });

      new Chart(document.getElementById('barChart'), {
        type: 'bar',
        data: {
          labels: categories,
          datasets: [{ label: 'Category distribution', data: categoryData, backgroundColor: chartColors }],
        },
        options: { responsive: true, maintainAspectRatio: false, animation: { duration: 1400 } },
      });

      new Chart(document.getElementById('pieChart'), {
        type: 'pie',
        data: {
          labels: categories,
          datasets: [{ data: categoryData, backgroundColor: chartColors }],
        },
        options: { responsive: true, maintainAspectRatio: false, animation: { duration: 1400 } },
      });
      return;
    } catch (error) {
      console.warn('Chart.js failed to initialize, falling back to local renderer', error);
    }
  }

  renderFallbackChart(document.getElementById('lineChart'), 'line');
  renderFallbackChart(document.getElementById('barChart'), 'bar');
  renderFallbackChart(document.getElementById('pieChart'), 'pie');
}

function openPaperModal(paperId) {
  const paper = state.papers.find((item) => item.id === Number(paperId));
  if (!paper) return;
  addRecentViewed(paper.id);
  const modal = document.getElementById('paperModal');
  const modalBody = document.getElementById('modalBody');
  modal.classList.add('open');
  modalBody.innerHTML = '<div class="loading-card"><div class="loading-spinner"></div><p>Loading insight summary...</p></div>';
  setTimeout(() => {
    const related = state.papers.filter((item) => item.category === paper.category && item.id !== paper.id).slice(0, 3);
    modalBody.innerHTML = `
      <h2>${paper.title}</h2>
      <p><strong>${paper.author}</strong> · ${paper.year} · ${paper.category}</p>
      <p>${paper.title} reflects a high-signal trend within ${paper.category.toLowerCase()}, combining multi-step reasoning with strong cross-domain transfer properties.</p>
      <div class="tags">
        ${(paper.keywords || []).slice(0, 4).map((tag) => `<span class="tag">${tag}</span>`).join('')}
      </div>
      <p><strong>Impact score:</strong> 91/100 · <strong>AI summary:</strong> Strong novelty with broad transfer potential.</p>
      <div class="actions-row">
        <button class="secondary-btn" data-paper-id="${paper.id}">Explain simply</button>
        <button class="secondary-btn" data-paper-id="${paper.id}">Ask AI</button>
      </div>
      <h3>Recommended papers</h3>
      <div class="recommendation-grid">
        ${related.map((item) => `<article class="glass-panel recommendation-card"><h4>${item.title}</h4><p>${item.author}</p><button class="secondary-btn" data-paper-id="${item.id}">Explore</button></article>`).join('')}
      </div>
    `;
  }, 900);
}

function setActiveSection(sectionId) {
  const target = sectionId || 'dashboard';
  document.querySelectorAll('.nav-item').forEach((button) => button.classList.toggle('active', button.dataset.target === target));
  document.querySelectorAll('.page-section').forEach((section) => section.classList.toggle('active', section.id === target));
  state.activeSection = target;
  const nextHash = `#${target}`;
  if (window.location.hash !== nextHash) {
    window.history.replaceState(null, '', nextHash);
  }
}

function syncSectionFromHash() {
  const hashSection = window.location.hash.replace('#', '').trim();
  setActiveSection(hashSection || 'dashboard');
}

function toggleTheme() {
  const isLight = document.body.classList.toggle('light');
  localStorage.setItem('theme', isLight ? 'light' : 'dark');
  const icon = document.querySelector('#themeToggle i');
  if (icon) {
    icon.className = isLight ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
  }
}

function setupEvents() {
  document.getElementById('sidebarToggle').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('collapsed'));
  document.querySelectorAll('.nav-item').forEach((button) => button.addEventListener('click', () => {
    setActiveSection(button.dataset.target);
  }));
  document.querySelectorAll('[data-target="search"]').forEach((button) => button.addEventListener('click', () => setActiveSection('search')));
  window.addEventListener('hashchange', syncSectionFromHash);

  document.getElementById('searchInput').addEventListener('input', (event) => {
    state.currentFilters.query = event.target.value;
    renderResults();
    renderSuggestions(event.target.value);
    if (event.target.value.trim()) {
      saveSearchHistory(event.target.value);
    }
  });

  document.getElementById('yearFilter').addEventListener('change', (event) => {
    state.currentFilters.year = event.target.value;
    renderResults();
  });
  document.getElementById('categoryFilter').addEventListener('change', (event) => {
    state.currentFilters.category = event.target.value;
    renderResults();
  });
  document.getElementById('authorFilter').addEventListener('change', (event) => {
    state.currentFilters.author = event.target.value;
    renderResults();
  });

  document.getElementById('suggestions').addEventListener('click', (event) => {
    const button = event.target.closest('.suggestion-item');
    if (!button) return;
    const value = button.dataset.title || button.textContent;
    document.getElementById('searchInput').value = value;
    state.currentFilters.query = value;
    renderResults();
    renderSuggestions(value);
    saveSearchHistory(value);
  });

  document.querySelectorAll('.chip-btn').forEach((button) => button.addEventListener('click', () => applyQuickFilter(button.dataset.quick)));
  document.getElementById('searchHistory').addEventListener('click', (event) => {
    const button = event.target.closest('.history-item');
    if (!button) return;
    const value = button.dataset.historyQuery;
    document.getElementById('searchInput').value = value;
    state.currentFilters.query = value;
    renderResults();
    renderSuggestions(value);
    saveSearchHistory(value);
  });

  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-paper-id]');
    if (button) {
      openPaperModal(button.dataset.paperId);
    }
    const share = event.target.closest('[data-share-id]');
    if (share) {
      const paper = state.papers.find((item) => item.id === Number(share.dataset.shareId));
      if (paper) sharePaper(paper);
    }
    const download = event.target.closest('[data-download-id]');
    if (download) {
      const paper = state.papers.find((item) => item.id === Number(download.dataset.downloadId));
      if (paper) downloadPaper(paper);
    }
    const bookmark = event.target.closest('[data-bookmark-id]');
    if (bookmark) {
      const id = Number(bookmark.dataset.bookmarkId);
      if (state.bookmarks.has(id)) state.bookmarks.delete(id);
      else state.bookmarks.add(id);
      localStorage.setItem('bookmarks', JSON.stringify([...state.bookmarks]));
      renderResults();
      renderDashboardInsights();
    }
  });

  document.getElementById('themeToggle').addEventListener('click', toggleTheme);
  document.getElementById('settingsThemeBtn').addEventListener('click', toggleTheme);
  document.getElementById('notifyToggle').addEventListener('click', () => document.getElementById('notificationPanel').parentElement.classList.toggle('active'));
  document.getElementById('modalClose').addEventListener('click', () => document.getElementById('paperModal').classList.remove('open'));
  document.getElementById('paperModal').addEventListener('click', (event) => {
    if (event.target.id === 'paperModal') event.currentTarget.classList.remove('open');
  });

  document.getElementById('chatToggle').addEventListener('click', () => document.getElementById('chatWidget').classList.toggle('open'));
  document.getElementById('chatSend').addEventListener('click', () => {
    const input = document.getElementById('chatInput');
    const value = input.value.trim();
    if (!value) return;
    const body = document.getElementById('chatBody');
    body.insertAdjacentHTML('beforeend', `<div class="chat-bubble user">${value}</div>`);
    input.value = '';
    setTimeout(() => {
      body.insertAdjacentHTML('beforeend', '<div class="chat-bubble bot">I’m simulating a response based on your current topic focus.</div>');
      body.scrollTop = body.scrollHeight;
    }, 600);
  });

  document.getElementById('voiceSearchBtn').addEventListener('click', () => {
    const recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!recognition) {
      alert('Voice search is not available in this browser.');
      return;
    }
    const rec = new recognition();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      document.getElementById('searchInput').value = transcript;
      state.currentFilters.query = transcript;
      renderResults();
      renderSuggestions(transcript);
    };
    rec.start();
  });

  document.getElementById('settingsVoiceBtn').addEventListener('click', () => {
    document.getElementById('voiceSearchBtn').click();
  });

  document.addEventListener('mousemove', (event) => {
    const glow = document.querySelector('.cursor-glow');
    glow.style.left = `${event.clientX}px`;
    glow.style.top = `${event.clientY}px`;
  });
}

function initializeTypingPlaceholder() {
  const input = document.getElementById('searchInput');
  const phrases = ['Search for diffusion models', 'Find alignment papers', 'Explore graph neural networks', 'Locate medical AI studies'];
  let index = 0;
  let charIndex = 0;
  let deleting = false;
  const type = () => {
    const phrase = phrases[index];
    input.placeholder = phrase.slice(0, charIndex) + (deleting ? '' : '|');
    if (!deleting && charIndex < phrase.length) {
      charIndex += 1;
    } else if (!deleting && charIndex === phrase.length) {
      deleting = true;
      setTimeout(type, 900);
      return;
    } else if (deleting && charIndex > 0) {
      charIndex -= 1;
    } else {
      deleting = false;
      index = (index + 1) % phrases.length;
    }
    setTimeout(type, deleting ? 60 : 90);
  };
  type();
}

async function init() {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'dark') {
    document.body.classList.remove('light');
  } else {
    document.body.classList.add('light');
  }
  const icon = document.querySelector('#themeToggle i');
  if (icon) {
    icon.className = document.body.classList.contains('light') ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
  }
  await loadPapers();
  hydrateFilters();
  renderResults();
  renderRecommendations();
  renderGaps();
  renderAuthors();
  renderSearchHistory();
  renderDashboardInsights();
  animateCounters();
  renderHeatmap();
  createCharts();
  setupEvents();
  syncSectionFromHash();
  initializeTypingPlaceholder();
  document.getElementById('loadingScreen').classList.add('hidden');
  setTimeout(() => {
    document.getElementById('loadingScreen').style.display = 'none';
  }, 450);
}

init();
