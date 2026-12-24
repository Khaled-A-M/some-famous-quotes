(() => {
  "use strict";

  const state = {
    author: "",
    category: "",
    currentQuote: null,
    matchingQuotes: [],
    totalQuotes: 100,
    browseExpanded: false,
    requestSeq: 0,
    copyTimer: null,
    debounceTimer: null,
  };

  const dom = {
    totalCountLabel: document.getElementById("total-count-label"),
    spotlightStatus: document.getElementById("spotlight-status"),
    quoteNumber: document.getElementById("quote-number"),
    spotlightContent: document.getElementById("spotlight-content"),
    spotlightEmpty: document.getElementById("spotlight-empty"),
    spotlightEmptyDetail: document.getElementById("spotlight-empty-detail"),
    quoteText: document.getElementById("quote-text"),
    quoteAuthor: document.getElementById("quote-author"),
    quoteCategories: document.getElementById("quote-categories"),
    btnRandom: document.getElementById("btn-random"),
    btnCopy: document.getElementById("btn-copy"),
    copyLabel: document.getElementById("copy-label"),
    btnReset: document.getElementById("btn-reset"),
    btnEmptyReset: document.getElementById("btn-empty-reset"),
    btnResultsReset: document.getElementById("btn-results-reset"),
    authorInput: document.getElementById("author-input"),
    btnClearAuthor: document.getElementById("btn-clear-author"),
    authorsDatalist: document.getElementById("authors-datalist"),
    categoryList: document.getElementById("category-list"),
    resultsTitle: document.getElementById("results-title"),
    resultsCount: document.getElementById("results-count"),
    btnToggleBrowse: document.getElementById("btn-toggle-browse"),
    resultsGrid: document.getElementById("results-grid"),
    resultsEmpty: document.getElementById("results-empty"),
  };

  function hasActiveFilters() {
    return Boolean(state.author.trim() || state.category);
  }

  function buildFilterParams(extra = {}) {
    const params = new URLSearchParams();
    if (state.author.trim()) {
      params.set("author", state.author.trim());
    }
    if (state.category) {
      params.set("category", state.category);
    }
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined && value !== null && value !== "") {
        params.set(key, String(value));
      }
    }
    return params.toString();
  }

  async function fetchJson(url) {
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    const data = await response.json();
    return { ok: response.ok, status: response.status, data };
  }

  function renderCategoryPills(categories, totalQuotes) {
    dom.categoryList.replaceChildren();

    const items = [{ name: "", label: "All", count: totalQuotes }].concat(
      categories.map((cat) => ({ name: cat.name, label: cat.name, count: cat.count }))
    );

    for (const item of items) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "category-pill";
      btn.dataset.category = item.name;
      btn.setAttribute("aria-pressed", String(state.category === item.name));
      if (state.category === item.name) {
        btn.classList.add("is-active");
      }

      const labelSpan = document.createElement("span");
      labelSpan.textContent = item.label;

      const countSpan = document.createElement("span");
      countSpan.className = "pill-count";
      countSpan.textContent = String(item.count);

      btn.append(labelSpan, countSpan);
      btn.addEventListener("click", () => {
        const nextCategory =
          item.name && state.category === item.name ? "" : item.name;
        setFilters({ category: nextCategory });
      });

      dom.categoryList.appendChild(btn);
    }
  }

  function updateActiveCategoryPill() {
    const pills = dom.categoryList.querySelectorAll(".category-pill");
    pills.forEach((pill) => {
      const isActive = (pill.dataset.category || "") === state.category;
      pill.classList.toggle("is-active", isActive);
      pill.setAttribute("aria-pressed", String(isActive));
    });
  }

  function renderAuthorDatalist(authors) {
    dom.authorsDatalist.replaceChildren();
    for (const author of authors) {
      const option = document.createElement("option");
      option.value = author.name;
      dom.authorsDatalist.appendChild(option);
    }
  }

  function updateSpotlightStatus(totalMatching) {
    const active = hasActiveFilters();
    dom.btnReset.classList.toggle("hidden", !active);
    dom.btnClearAuthor.classList.toggle("hidden", !state.author);

    if (!active) {
      dom.spotlightStatus.textContent = `Random from all ${state.totalQuotes} quotes`;
      return;
    }

    const parts = [];
    if (state.author.trim()) {
      parts.push(`author "${state.author.trim()}"`);
    }
    if (state.category) {
      parts.push(`category ${state.category}`);
    }
    const noun = totalMatching === 1 ? "quote" : "quotes";
    dom.spotlightStatus.textContent = `${totalMatching} matching ${noun} (${parts.join(" · ")})`;
  }

  function renderSpotlightQuote(quote, totalMatching) {
    state.currentQuote = quote;
    updateSpotlightStatus(totalMatching);

    if (!quote) {
      dom.spotlightContent.classList.add("hidden");
      dom.spotlightEmpty.classList.remove("hidden");
      dom.quoteNumber.textContent = "";
      dom.btnRandom.disabled = true;
      dom.btnCopy.disabled = true;

      const filters = [];
      if (state.author.trim()) filters.push(`author "${state.author.trim()}"`);
      if (state.category) filters.push(`category "${state.category}"`);
      dom.spotlightEmptyDetail.textContent =
        filters.length > 0
          ? `No quotes matched ${filters.join(" in ")}. Try broadening your search.`
          : "No quotes available.";
      return;
    }

    dom.spotlightEmpty.classList.add("hidden");
    dom.spotlightContent.classList.remove("hidden");
    dom.btnRandom.disabled = false;
    dom.btnCopy.disabled = false;

    dom.spotlightContent.classList.add("is-transitioning");
    window.requestAnimationFrame(() => {
      dom.quoteText.textContent = quote.text;
      dom.quoteAuthor.textContent = quote.author;
      dom.quoteAuthor.title = `Filter quotes by ${quote.author}`;
      dom.quoteNumber.textContent = `#${quote.id} of ${state.totalQuotes}`;

      dom.quoteCategories.replaceChildren();
      for (const cat of quote.categories) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "tag-chip";
        chip.textContent = cat;
        chip.title = `Filter by ${cat}`;
        chip.addEventListener("click", () => {
          setFilters({ category: state.category === cat ? "" : cat });
        });
        dom.quoteCategories.appendChild(chip);
      }

      window.requestAnimationFrame(() => {
        dom.spotlightContent.classList.remove("is-transitioning");
      });
    });

    highlightSelectedResultCard();
  }

  function highlightSelectedResultCard() {
    const selectedId = state.currentQuote ? String(state.currentQuote.id) : "";
    const cards = dom.resultsGrid.querySelectorAll(".quote-card");
    cards.forEach((card) => {
      card.classList.toggle("is-selected", card.dataset.quoteId === selectedId);
    });
  }

  function renderResultsSection() {
    const active = hasActiveFilters();
    const count = state.matchingQuotes.length;
    dom.resultsCount.textContent = String(count);

    if (active) {
      dom.resultsTitle.textContent = "Matching Quotes";
      dom.btnToggleBrowse.classList.add("hidden");
    } else {
      dom.resultsTitle.textContent = "Full Collection";
      dom.btnToggleBrowse.classList.remove("hidden");
      dom.btnToggleBrowse.textContent = state.browseExpanded
        ? "Hide Collection"
        : `Browse All ${state.totalQuotes} Quotes`;
    }

    const shouldShowGrid = active || state.browseExpanded;
    if (!shouldShowGrid) {
      dom.resultsGrid.classList.add("hidden");
      dom.resultsEmpty.classList.add("hidden");
      return;
    }

    if (count === 0) {
      dom.resultsGrid.classList.add("hidden");
      dom.resultsEmpty.classList.remove("hidden");
      return;
    }

    dom.resultsEmpty.classList.add("hidden");
    dom.resultsGrid.classList.remove("hidden");
    dom.resultsGrid.replaceChildren();

    const fragment = document.createDocumentFragment();
    for (const quote of state.matchingQuotes) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "quote-card";
      card.dataset.quoteId = String(quote.id);
      if (state.currentQuote && state.currentQuote.id === quote.id) {
        card.classList.add("is-selected");
      }

      const textEl = document.createElement("p");
      textEl.className = "quote-card-text";
      textEl.textContent = `"${quote.text}"`;

      const footer = document.createElement("div");
      footer.className = "quote-card-footer";

      const authorEl = document.createElement("span");
      authorEl.className = "quote-card-author";
      authorEl.textContent = `— ${quote.author}`;

      const tagsWrap = document.createElement("div");
      tagsWrap.className = "quote-card-tags";
      for (const cat of quote.categories) {
        const tag = document.createElement("span");
        tag.className = "mini-tag";
        tag.textContent = cat;
        tagsWrap.appendChild(tag);
      }

      footer.append(authorEl, tagsWrap);
      card.append(textEl, footer);

      card.addEventListener("click", () => {
        renderSpotlightQuote(quote, state.matchingQuotes.length);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });

      fragment.appendChild(card);
    }

    dom.resultsGrid.appendChild(fragment);
  }

  async function loadRandomQuoteOnly() {
    const seq = ++state.requestSeq;
    const excludeId = state.currentQuote ? state.currentQuote.id : "";
    const query = buildFilterParams({ exclude_id: excludeId });
    const url = query ? `/api/quotes/random?${query}` : "/api/quotes/random";

    try {
      const res = await fetchJson(url);
      if (seq !== state.requestSeq) return;
      if (res.ok) {
        renderSpotlightQuote(res.data.quote, res.data.total_matching);
      } else {
        renderSpotlightQuote(null, 0);
      }
    } catch (err) {
      if (seq !== state.requestSeq) return;
      dom.spotlightStatus.textContent = "Unable to reach quote server";
      console.error("Failed to fetch random quote:", err);
    }
  }

  async function refreshFilteredView() {
    const seq = ++state.requestSeq;
    const listQuery = buildFilterParams();
    const excludeId = state.currentQuote ? state.currentQuote.id : "";
    const randomQuery = buildFilterParams({ exclude_id: excludeId });

    const listUrl = listQuery ? `/api/quotes?${listQuery}` : "/api/quotes";
    const randomUrl = randomQuery
      ? `/api/quotes/random?${randomQuery}`
      : "/api/quotes/random";

    try {
      const [listRes, randomRes] = await Promise.all([
        fetchJson(listUrl),
        fetchJson(randomUrl),
      ]);
      if (seq !== state.requestSeq) return;

      state.matchingQuotes = listRes.ok ? listRes.data.quotes : [];
      if (randomRes.ok) {
        renderSpotlightQuote(randomRes.data.quote, randomRes.data.total_matching);
      } else {
        renderSpotlightQuote(null, 0);
      }
      renderResultsSection();
    } catch (err) {
      if (seq !== state.requestSeq) return;
      dom.spotlightStatus.textContent = "Unable to load quotes";
      console.error("Failed to refresh quotes:", err);
    }
  }

  function setFilters({ author, category } = {}) {
    if (author !== undefined) {
      state.author = author;
      if (dom.authorInput.value !== author) {
        dom.authorInput.value = author;
      }
    }
    if (category !== undefined) {
      state.category = category;
      updateActiveCategoryPill();
    }
    refreshFilteredView();
  }

  function resetFilters() {
    if (state.debounceTimer) {
      window.clearTimeout(state.debounceTimer);
      state.debounceTimer = null;
    }
    setFilters({ author: "", category: "" });
  }

  async function copyCurrentQuote() {
    if (!state.currentQuote) return;
    const formatted = `"${state.currentQuote.text}" — ${state.currentQuote.author}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(formatted);
      } else {
        const temp = document.createElement("textarea");
        temp.value = formatted;
        temp.setAttribute("readonly", "");
        temp.style.position = "absolute";
        temp.style.left = "-9999px";
        document.body.appendChild(temp);
        temp.select();
        document.execCommand("copy");
        document.body.removeChild(temp);
      }
      dom.copyLabel.textContent = "Copied!";
      if (state.copyTimer) window.clearTimeout(state.copyTimer);
      state.copyTimer = window.setTimeout(() => {
        dom.copyLabel.textContent = "Copy Quote";
      }, 1800);
    } catch (err) {
      console.error("Clipboard copy failed:", err);
    }
  }

  function wireEvents() {
    dom.btnRandom.addEventListener("click", () => {
      loadRandomQuoteOnly();
    });

    dom.btnCopy.addEventListener("click", () => {
      copyCurrentQuote();
    });

    dom.quoteAuthor.addEventListener("click", () => {
      if (state.currentQuote) {
        setFilters({ author: state.currentQuote.author });
      }
    });

    dom.btnReset.addEventListener("click", resetFilters);
    dom.btnEmptyReset.addEventListener("click", resetFilters);
    dom.btnResultsReset.addEventListener("click", resetFilters);

    dom.btnClearAuthor.addEventListener("click", () => {
      if (state.debounceTimer) {
        window.clearTimeout(state.debounceTimer);
        state.debounceTimer = null;
      }
      setFilters({ author: "" });
      dom.authorInput.focus();
    });

    dom.authorInput.addEventListener("input", () => {
      const value = dom.authorInput.value;
      dom.btnClearAuthor.classList.toggle("hidden", !value);
      if (state.debounceTimer) {
        window.clearTimeout(state.debounceTimer);
      }
      state.debounceTimer = window.setTimeout(() => {
        state.debounceTimer = null;
        if (state.author !== value) {
          state.author = value;
          refreshFilteredView();
        }
      }, 220);
    });

    dom.authorInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        if (state.debounceTimer) {
          window.clearTimeout(state.debounceTimer);
          state.debounceTimer = null;
        }
        state.author = dom.authorInput.value;
        refreshFilteredView();
      } else if (event.key === "Escape" && dom.authorInput.value) {
        event.preventDefault();
        setFilters({ author: "" });
      }
    });

    dom.btnToggleBrowse.addEventListener("click", () => {
      state.browseExpanded = !state.browseExpanded;
      renderResultsSection();
    });

    document.addEventListener("keydown", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      const tag = target ? target.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (target && target.isContentEditable)) {
        return;
      }
      if (event.code === "Space" && tag !== "BUTTON" && tag !== "A") {
        event.preventDefault();
        if (!dom.btnRandom.disabled) {
          loadRandomQuoteOnly();
        }
      } else if ((event.key === "r" || event.key === "R") && !dom.btnRandom.disabled) {
        event.preventDefault();
        loadRandomQuoteOnly();
      }
    });
  }

  async function init() {
    wireEvents();
    try {
      const metaRes = await fetchJson("/api/metadata");
      if (metaRes.ok) {
        state.totalQuotes = metaRes.data.total_quotes;
        dom.totalCountLabel.textContent = String(state.totalQuotes);
        renderCategoryPills(metaRes.data.categories, state.totalQuotes);
        renderAuthorDatalist(metaRes.data.authors);
      }
    } catch (err) {
      console.error("Failed to fetch metadata:", err);
    }

    await refreshFilteredView();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
