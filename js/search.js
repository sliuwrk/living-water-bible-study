// search.js (ES module)

import {
    appState,
    addSearch,
} from "./app-state.js"

import {
    dom,
    convertFhlTags,
    highlightBeforeStrong,
    highlightKeyword,
    parseCrossRefs
} from "./dom-helpers.js";

const { viewContent } = dom;

let _viewEventsBound = false;
let _viewContainer = null;
let view = null;

// Cache HTML (NOT DOM)
const strongCache = new Map();
const strongVersesCache = new Map();
const strongVersesRequests = new Map();
const keywordCache = new Map();
const converters = new Map();

// ============================
// ENTRY (ALWAYS FULL REBUILD)
// ============================
function initSearchView(container) {
    if (!_viewContainer) {
        _viewContainer = container;
    }

    // refresh dom
    view = getDom();

    viewContent.innerHTML = "";

    if (appState.version === "net" && appState.searchHistory.some(item => item.type === "keyword")) {
        viewContent.insertAdjacentHTML("beforeend", `
            <div class="alert alert-warning alert-dismissible fade show mb-2" role="alert">
                NET API 不支持關鍵詞搜索，以下結果改用和合本。
                <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="關閉"></button>
            </div>
        `);
    }

    for (const item of appState.searchHistory) {
        if (item.type === "strong") {
            renderStrong(item.value);
        } else {
            renderKeyword(item.value);
        }
    }

    registerEvents();
}

function getDom() {
    return {
        searchInput: _viewContainer.querySelector("#search-input"),
        searchButton: _viewContainer.querySelector("#search-btn")
    };
}

// ============================
// PUBLIC API (STATE → RENDER)
// ============================

function searchStrongDefinition(sn) {
    addSearch("strong", sn);
    initSearchView();   // always rebuild
}

function searchKeyword(q) {
    if (!q) return;

    addSearch("keyword", q);
    initSearchView();   // always rebuild
}

// ============================
// helpers
// ============================
function insertPlaceholder(id) {
    viewContent.insertAdjacentHTML("beforeend", `
        <div id="${id}" class="text-muted p-2">
            加載中...
        </div>
    `);
    return viewContent.lastElementChild;
}

function replacePlaceholder(el, html) {
    if (el.isConnected && viewContent.contains(el)) el.outerHTML = html;
}

// ============================
// RENDER STRONG CARD
// ============================

function renderStrong(sn) {
    const gb = appState.fhlGb;
    const cacheKey = `${gb}:${sn}`;

    // cache hit
    if (strongCache.has(cacheKey)) {
        viewContent.insertAdjacentHTML("beforeend", strongCache.get(cacheKey));
        const card = viewContent.querySelector(`[data-sn="${sn}"]`);
        if (strongVersesCache.has(cacheKey)) {
            card.querySelector(`#sn-verses-${sn}`).innerHTML = strongVersesCache.get(cacheKey);
            card.dataset.verseLoaded = "true";
        }
        return;
    }

    const placeholder = insertPlaceholder(`placeholder-${sn}`);

    const isGreek = sn.toUpperCase().includes("G");
    const N = isGreek ? 0 : 1;
    const k = sn.replace(/[A-Z]/gi, "");

    fetch(`https://bible.fhl.net/json/sd.php?gb=${gb}&N=${N}&k=${k}`)
        .then(r => {
            if (!r.ok) throw new Error(`Dictionary request failed: ${r.status}`);
            return r.json();
        })
        .then(data => {

            let html = "";

            if (!data.record || data.record.length === 0) {
                html = `
                    <div class="alert alert-warning mb-2" data-sn="${sn}">
                        未找到 Strong ${sn} 的字典資料。
                    </div>
                `;
            } else {
                const rec = data.record[0];

                html = `
                    <div class="card shadow-sm border-top-1 mb-3" data-sn="${sn}" data-gb="${gb}" data-verse-loaded="false">
                        <div class="card-header d-flex justify-content-between">
                            <h6>${sn} <bdi class="original-word" lang="${isGreek ? "grc" : "he"}" dir="${isGreek ? "ltr" : "rtl"}">${rec.orig || ""}</bdi></h6>
                            <button class="btn btn-sm btn-outline-secondary"
                                data-sn-toggle="${sn}"
                                data-bs-toggle="collapse"
                                data-bs-target="#sn-verses-${sn}"
                                aria-controls="sn-verses-${sn}" aria-expanded="false" aria-label="展開或收起經文">
                                <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>
                            </button>
                        </div>
                        <div class="card-body">
                            ${rec.dic_text ? `<p>${rec.dic_text}</p>` : ""}
                            ${rec.edic_text ? `<p class="text-muted">${rec.edic_text}</p>` : ""}
                            <div id="sn-verses-${sn}" class="collapse mt-3"></div>
                        </div>
                    </div>
                `;
            }

            strongCache.set(cacheKey, html);

            // replace placeholder IN POSITION
            replacePlaceholder(placeholder, html);
        })
        .catch(error => {
            console.error(`Unable to load dictionary for ${sn}:`, error);
            replacePlaceholder(placeholder, `
                <div class="alert alert-danger mb-2" role="alert">
                    字典資料加載失敗，請稍後再試。
                </div>
            `);
        });
}

// ============================
// STRONG VERSES (CACHED)
// ============================

async function loadStrongVerses(sn, btn) {
    const card = btn.closest("[data-sn]");
    const verses = card.querySelector(`#sn-verses-${sn}`);
    const gb = Number(card.dataset.gb);
    const cacheKey = `${gb}:${sn}`;

    if (card.dataset.verseLoaded === "true" || card.dataset.verseLoading === "true") return;
    if (strongVersesCache.has(cacheKey)) {
        verses.innerHTML = strongVersesCache.get(cacheKey);
        card.dataset.verseLoaded = "true";
        return;
    }

    card.dataset.verseLoading = "true";
    verses.innerHTML = `<div class="text-muted">加載中經文...</div>`;

    const isGreek = sn.includes("G");
    const orig = isGreek ? 1 : 2;
    const k = sn.replace(/[A-Z]/gi, "");

    if (!strongVersesRequests.has(cacheKey)) {
        const request = fetch(`https://bible.fhl.net/json/se.php?orig=${orig}&q=${k}&gb=${gb}`)
            .then(r => {
                if (!r.ok) throw new Error(`Verse request failed: ${r.status}`);
                return r.json();
            })
            .then(data => {
                let html = "";
                if (!data.record || data.record.length === 0) {
                    html = `<div class="alert alert-info">沒有找到經文。</div>`;
                } else {
                    html = `<ol>`;

                    for (const v of data.record) {
                        let text = convertFhlTags(v.bible_text);
                        text = highlightBeforeStrong(text, sn);

                        html += `
                            <li>
                                <div class="hide-strong">
                                    (${v.chineses} ${v.chap}:${v.sec})
                                    <span>${text}</span>
                                </div>
                            </li>
                        `;
                    }

                    html += `</ol>`;
                    html = parseCrossRefs(html);
                }
                strongVersesCache.set(cacheKey, html);
                return html;
            })
            .finally(() => strongVersesRequests.delete(cacheKey));
        strongVersesRequests.set(cacheKey, request);
    }

    try {
        verses.innerHTML = await strongVersesRequests.get(cacheKey);
        card.dataset.verseLoaded = "true";
    } catch (error) {
        console.error(`Unable to load verses for ${sn}:`, error);
        verses.innerHTML = `<div class="alert alert-danger" role="alert">經文加載失敗，請收起後重新展開以重試。</div>`;
    } finally {
        delete card.dataset.verseLoading;
    }
}

// ============================
// RENDER KEYWORD
// ============================

async function renderKeyword(input) {

    const gb = appState.fhlGb;
    const version = appState.version === "net" ? "unv" : appState.version;
    const placeholder = insertPlaceholder(`placeholder-kw-${input}`);

    try {
        if (!converters.has(gb)) {
            const { Converter } = gb === 1
                ? await import("opencc-js/t2cn")
                : await import("opencc-js/cn2t");
            converters.set(gb, gb === 1
                ? Converter({ from: "tw", to: "cn" })
                : Converter({ from: "cn", to: "tw" }));
        }
        if (!placeholder.isConnected) return;
        const q = converters.get(gb)(input);
        const cacheKey = `${gb}:${version}:${q}`;
        if (keywordCache.has(cacheKey)) {
            replacePlaceholder(placeholder, keywordCache.get(cacheKey));
            return;
        }

        const response = await fetch(`https://bible.fhl.net/json/se.php?orig=0&q=${encodeURIComponent(q)}&gb=${gb}&VERSION=${version}`);
        if (!response.ok) throw new Error(`Keyword request failed: ${response.status}`);
        const data = await response.json();
        let bodyHtml = "";

        for (const v of data.record || []) {

            let text = convertFhlTags(v.bible_text);
            text = highlightKeyword(text, q);

            bodyHtml += `
                    <li>
                        <div class="hide-strong">
                            (${v.chineses} ${v.chap}:${v.sec})
                            <span class="ms-2">${text}</span>
                        </div>
                    </li>
                `;
        }

        bodyHtml = parseCrossRefs(bodyHtml);

        const html = `
                <div class="card shadow-sm border-top-1 mb-3" data-kw="${q}">
                    <div class="card-header d-flex justify-content-between">
                        <h6>「${q}」 (共 ${data.record_count || 0} 節)</h6>
                        <button class="btn btn-sm btn-outline-secondary"
                            data-bs-toggle="collapse"
                            data-bs-target="#kw-body-${q}">
                            <i class="fa-solid fa-chevron-up"></i>
                        </button>
                    </div>

                    <div id="kw-body-${q}" class="card-body collapse show">
                        <ol>${bodyHtml}</ol>
                    </div>
                </div>
            `;

        keywordCache.set(cacheKey, html);
        replacePlaceholder(placeholder, html);
    } catch (error) {
        console.error("Unable to search for keyword:", error);
        replacePlaceholder(placeholder, `
            <div class="alert alert-danger mb-2" role="alert">
                搜索失敗，請稍後再試。
            </div>
        `);
    }
}

// ============================
// EVENTS
// ============================

function handleSearch() {
    const el = view.searchInput;
    const value = el.value.trim();
    if (!value) return;

    if (/^(?:W?[GH]|W)\d/i.test(value)) {
        searchStrongDefinition(value.toUpperCase());
    } else {
        searchKeyword(value);
    }
}

function registerEvents() {
    if (!_viewEventsBound) {
        _viewEventsBound = true; // prevent multiple bindings

        viewContent.addEventListener("show.bs.collapse", (e) => {
            const card = e.target.closest("[data-sn]");
            const btn = card && card.querySelector("[data-sn-toggle]");
            if (btn && e.target.id === `sn-verses-${btn.dataset.snToggle}`) {
                loadStrongVerses(btn.dataset.snToggle, btn);
            }
        });

        _viewContainer.addEventListener("click", (e) => {
            if (e.target.id === "search-btn") {
                handleSearch();
            }
        });

        _viewContainer.addEventListener("keydown", (e) => {
            if (e.target.id === "search-input" && e.key === "Enter") {
                handleSearch();
            }
        });
    }
}

export { initSearchView, searchStrongDefinition };