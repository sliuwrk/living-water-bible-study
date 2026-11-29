// site.js (ES Module)

import { bibleBooks, bookSections, sectionTitles } from "./bible-books.js";
import { dom, selectHighlightColor, HIGHLIGHTS } from "./dom-helpers.js";
import { appState, addSearch, setCurrentBook, loadSavedBook, popBibleView, getNoteInfo } from "./app-state.js";
import { initBibleView, cancelBibleChapterLoad } from "./bible.js";
import { resetBiblePlayer } from "./bible-player.js";
import { initBookmarkView } from "./bookmark.js";
import { initSearchView } from "./search.js";
import { initNoteView, showNoteFor } from "./note.js";
import { loadHistory } from "./store.js";

const { viewContainer, viewContent, viewActions, viewTitle, bookChapterPanel, sidePanel, selectorOT, selectorNT } = dom;
const sidebarToggle = document.getElementById("sidebar-toggle");
const sidePanelToggle = document.getElementById("menu-toggle");

// ============================
// STATE
// ============================
let currentView = "";
let sidebarPinned = false;
const desktopSidebar = window.matchMedia("(min-width: 768px)");

// ============================
// VIEW functions
// ============================
const scrollPositions = {};
const viewTemplates = new Map();
let viewLoadId = 0;

function navigate(page) {
    if (page != currentView) {
        const state = page === "bible"
            ? { page, bookId: appState.currentBook.id, chapter: appState.currentChapter, version: appState.version }
            : { page };
        history.pushState(state, "", `#${page}`);
    }

    loadView(page);
}

// LOAD VIEW (CORE SPA)
async function loadView(page, { fromPopState = false } = {}) {
    const loadId = ++viewLoadId;
    if (page !== "bible") cancelBibleChapterLoad();
    if (page === currentView && page !== "bible") return;

    // save outgoing view scroll position
    if (currentView) {
        scrollPositions[currentView] = window.scrollY;
    }

    if (!viewTemplates.has(page)) {
        const template = fetch(`/views/${page}.html?v=20261128.5`)
            .then(response => {
                if (!response.ok) throw new Error(`View request failed: ${response.status}`);
                return response.text();
            })
            .catch(error => {
                viewTemplates.delete(page);
                throw error;
            });
        viewTemplates.set(page, template);
    }

    let html;
    try {
        html = await viewTemplates.get(page);
    } catch (error) {
        if (loadId !== viewLoadId) return;
        console.error(`Unable to load ${page} view:`, error);
        if (page === "bible") cancelBibleChapterLoad();
        currentView = "";
        updateCurrentNavigation("");
        document.getElementById("content-navbar").hidden = true;
        setSidebarOpen(false);
        sidebarToggle.hidden = true;
        viewTitle.textContent = "";
        viewActions.replaceChildren();
        viewContent.innerHTML = '<p role="alert">頁面加載失敗，請檢查網絡連接後使用上方導航重試。</p>';
        return;
    }
    if (loadId !== viewLoadId) return;

    currentView = page;
    updateCurrentNavigation(page);
    document.getElementById("content-navbar").hidden = page === "home";
    if (page !== "bible" && page !== "note") setSidebarOpen(false);
    sidebarToggle.hidden = page !== "bible" && page !== "note";

    const vw = document.createElement("div");
    vw.innerHTML = html;

    // extract sections
    const title = vw.querySelector(`section[name="view-title"]`);
    const menu = vw.querySelector(`section[name="view-actions"]`);
    const body = vw.querySelector(`section[name="view-content"]`);

    // inject into layout
    viewTitle.textContent = title ? title.textContent.trim() : "";
    viewActions.innerHTML = menu ? menu.innerHTML : "";
    viewContent.innerHTML = body ? body.innerHTML : "";

    // init view AFTER DOM injection
    initView(page, fromPopState);

    // restore saved scroll; bible manages its own via scrollToCurrentVerse()
    if (page !== "bible") {
        window.scrollTo(0, scrollPositions[page] ?? 0);
    }
}

function updateCurrentNavigation(page) {
    document.querySelectorAll(".app-navbar [data-action='load-content']").forEach(link => {
        if (link.getAttribute("href") === `#${page}`) {
            link.setAttribute("aria-current", "page");
        } else {
            link.removeAttribute("aria-current");
        }
    });
}

function initView(page, fromPopState) {
    switch (page) {
        case "bible":
            initBibleView(viewContainer, { fromPopState });
            break;

        case "search":
            initSearchView(viewContainer);
            break;

        case "note":
            initNoteView(viewContainer);
            break;

        case "home":
        default:
            break;
    }
}


// ============================
// ACTION HANDLER (NAVBAR)
// ============================

const actions = {

    "load-content": (e) => {
        // prevent collapse-triggered clicks from navigating
        if (!e.isTrusted) return;  // only real user clicks

        e.preventDefault();
        collapseUI();

        const link = e.target.closest("[data-action]");
        const page = (link.getAttribute("href") || "").replace(/^#/, "").trim();

        if (page) navigate(page);
    },

    "toggle-sidebar": (e) => {
        e.preventDefault();
        const open = bookChapterPanel.classList.contains("collapsed") || !sidebarPinned;
        setSidebarOpen(open, { pinned: open });
    },

    "toggle-menu": (e) => {
        e.preventDefault();
        const open = sidePanel.classList.contains("collapsed");
        setMenuOpen(open);
        if (open && !desktopSidebar.matches) setSidebarOpen(false);
    }
};

//
// sidebar
//
function populateBooks() {

    // Clear containers
    selectorOT.innerHTML = "";
    selectorNT.innerHTML = "";

    // Build OT sections
    ["law", "history", "poetry", "major", "minor"].forEach(section => {
        const books = bookSections[section];

        const html = `
            <div class="selector-section mb-3">
                <h6>${sectionTitles[section]}</h6>
                <div class="selector-books">
                    ${books.map(id => createBookBlock(bibleBooks[id - 1])).join("")}
                </div>
            </div>
        `;

        selectorOT.insertAdjacentHTML("beforeend", html);
    });

    // Build NT sections
    ["gospel", "acts", "paul", "general", "jude", "revelation"].forEach(section => {
        const books = bookSections[section];

        const html = `
            <div class="selector-section mb-3">
                <h6>${sectionTitles[section]}</h6>
                <div class="selector-books">
                    ${books.map(id => createBookBlock(bibleBooks[id - 1])).join("")}
                </div>
            </div>
        `;

        selectorNT.insertAdjacentHTML("beforeend", html);
    });
}

function createBookBlock(book) {
    const chapters = Array.from(
        { length: book.chapters },
        (_, i) => `<button type="button" data-chapter="${i + 1}" data-book="${book.id}" aria-label="${book.name} 第 ${i + 1} 章">${i + 1}</button>`
    ).join("");

    return `
        <div class="book-wrapper">
            <button type="button" class="book-item" data-book="${book.id}" aria-controls="chapters-${book.id}" aria-expanded="false">${book.name}</button>
            <div class="chapter-box" id="chapters-${book.id}">
                ${chapters}
            </div>
        </div>
    `;
}

// 
// helpers
// 
function collapseUI() {
    setSidebarOpen(false);
    // on desktop the menu stays pinned beside the content until its button is clicked
    if (!desktopSidebar.matches) setMenuOpen(false);
}

function setMenuOpen(open) {
    sidePanel.classList.toggle("collapsed", !open);
    document.body.classList.toggle("menu-open", open);
    sidePanelToggle.setAttribute("aria-expanded", String(open));
}

function setSidebarOpen(open, { pinned = false } = {}) {
    if (!open && bookChapterPanel.contains(document.activeElement)) {
        sidebarToggle.focus({ preventScroll: true });
    }
    sidebarPinned = open && pinned;
    bookChapterPanel.classList.toggle("collapsed", !open);
    bookChapterPanel.inert = !open;
    sidebarToggle.setAttribute("aria-expanded", String(open));
    if (open && !desktopSidebar.matches) setMenuOpen(false);
}

function registerEvents() {
    let sidebarCloseTimer;

    document.querySelector(".skip-link").addEventListener("click", (e) => {
        e.preventDefault();
        const main = document.getElementById("main-content");
        main.focus({ preventScroll: true });
        main.scrollIntoView();
    });

    [sidebarToggle, bookChapterPanel].forEach(element => {
        element.addEventListener("pointerenter", (e) => {
            if (!desktopSidebar.matches || e.pointerType !== "mouse") return;
            window.clearTimeout(sidebarCloseTimer);
            if (bookChapterPanel.classList.contains("collapsed")) setSidebarOpen(true);
        });

        element.addEventListener("pointerleave", (e) => {
            if (!desktopSidebar.matches || e.pointerType !== "mouse") return;
            window.clearTimeout(sidebarCloseTimer);
            sidebarCloseTimer = window.setTimeout(() => {
                if (desktopSidebar.matches && !sidebarPinned && !bookChapterPanel.contains(document.activeElement) &&
                    document.activeElement !== sidebarToggle) collapseUI();
            }, 180);
        });
    });

    desktopSidebar.addEventListener("change", () => {
        window.clearTimeout(sidebarCloseTimer);
        collapseUI();
    });

    // 
    // BIND NAVBAR ACTIONS
    // 
    document.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-action]");
        if (!btn) return;

        const action = btn.dataset.action;
        if (actions[action]) {
            actions[action](e);
        }
    });

    // 
    // SPA NAVIGATION EVENTS
    // 
    document.addEventListener("go-to-search", (e) => {
        navigate("search");

        const { sn } = e.detail || {};

        if (sn) {
            addSearch('strong', sn);
        }
    });

    document.addEventListener("go-to-bible", (e) => {
        if (e.detail?.fromPopState) {
            loadView("bible", { fromPopState: true });
        } else {
            navigate("bible");
        }
        collapseUI();
    });

    document.getElementById('fontRange').addEventListener('input', e => {
        const size = e.target.value + "px";
        viewContent.style.fontSize = size;

        localStorage.setItem("fontSize", size);
    });

    document.getElementById("fhl-script").addEventListener("change", e => {
        const gb = Number(e.target.value);
        if (gb !== 0 && gb !== 1) {
            console.error("Invalid FHL script setting:", e.target.value);
            e.target.value = String(appState.fhlGb);
            return;
        }
        if (gb === appState.fhlGb) return;
        appState.fhlGb = gb;
        localStorage.setItem("fhl-gb", String(gb));
        resetBiblePlayer();
        if (currentView === "bible") initBibleView(viewContainer, { fromPopState: true });
        if (currentView === "search") initSearchView(viewContainer);
    });

    //
    // SIDEBAR BIBLE SELECTOR EVENTS
    //
    bookChapterPanel.addEventListener("click", (e) => {

        // BOOK CLICK → toggle chapter box
        const selBook = e.target.closest(".book-item");
        if (selBook) {
            const idx = Number(selBook.dataset.book);

            // close all other chapter boxes
            document.querySelectorAll(".chapter-box").forEach(box => {
                if (box.id !== `chapters-${idx}`) {
                    box.style.display = "none";
                    document.querySelector(`[aria-controls="${box.id}"]`).setAttribute("aria-expanded", "false");
                }
            });

            // toggle this one
            const box = document.getElementById(`chapters-${idx}`);
            const open = box.style.display !== "flex";
            box.style.display = open ? "flex" : "none";
            selBook.setAttribute("aria-expanded", String(open));
            return;
        }

        // CHAPTER CLICK → navigate
        const selChap = e.target.closest(".chapter-box button[data-chapter]");
        if (selChap) {
            const bookId = Number(selChap.dataset.book);
            const book = bibleBooks.find(b => b.id === bookId);
            const chapter = Number(selChap.dataset.chapter);

            if (currentView === "note") {
                showNoteFor(book, chapter);
                collapseUI();
                return;
            }

            setCurrentBook(book, chapter);
            document.dispatchEvent(new CustomEvent("go-to-bible"));
            return;
        }
    });

    //
    // bs events
    //
    document.addEventListener('shown.bs.collapse', e => {
        const btn = document.querySelector(`[data-bs-target="#${e.target.id}"]`);
        if (!btn) return;

        // Only modify buttons that contain ONLY an <i> tag
        if (btn.children.length === 1 && btn.children[0].tagName === 'I') {
            btn.children[0].className = "fa-solid fa-chevron-up";
        }
    });

    document.addEventListener('hidden.bs.collapse', e => {
        const btn = document.querySelector(`[data-bs-target="#${e.target.id}"]`);
        if (!btn) return;

        // Only modify buttons that contain ONLY an <i> tag
        if (btn.children.length === 1 && btn.children[0].tagName === 'I') {
            btn.children[0].className = "fa-solid fa-chevron-down";
        }
    });

    // 
    // viewContainer XREF CLICK
    // 
    viewContainer.addEventListener("click", e => {
        const link = e.target.closest(".xref-link");
        if (!link) return;

        const book = bibleBooks.find(b => b.id == link.dataset.bookId);
        const chapter = parseInt(link.dataset.chapter, 10);
        const start = parseInt(link.dataset.verseStart, 10);
        const end = link.dataset.verseEnd ? parseInt(link.dataset.verseEnd, 10) : null;
        const highlight = 'reverse';

        setCurrentBook(book, chapter, start, { start: start, end: end, highlight: highlight });
        document.dispatchEvent(new CustomEvent("go-to-bible"));
    });

    viewContent.addEventListener("click", e => {
        collapseUI();
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !bookChapterPanel.classList.contains("collapsed")) {
            setSidebarOpen(false);
            sidebarToggle.focus();
            return;
        }
        // Ignore shortcuts when typing
        const tag = document.activeElement?.tagName;
        if (
            tag === "INPUT" ||
            tag === "TEXTAREA" ||
            tag === "SELECT" ||
            document.activeElement?.isContentEditable
        ) {
            return;
        }

        const key = e.key.toLowerCase();

        // Highlight colors
        const keyToHighlight = Object.fromEntries(
            Object.entries(HIGHLIGHTS).map(([name, h]) => [h.key, name])
        );
        const code = keyToHighlight[key];
        if (code) {
            selectHighlightColor(code);
            return;
        }

        switch (key) {
            // Sidebar tabs


            // Main views
            case "b":
                const info = getNoteInfo();
                setCurrentBook(info.book, info.chapter);
                navigate("bible")
                break;

            case "r":
                navigate("note")
                break;
        }
    });

    window.addEventListener("popstate", (e) => {

        const state = e.state;
        if (!state) return;

        collapseUI();
        if (state.page !== "bible") {
            loadView(state.page);
            return;
        }

        popBibleView(state);
    });
}

// ============================
// INITIAL LOAD
// ============================
function restoreSettings() {
    const savedFontSize = localStorage.getItem("fontSize");

    if (savedFontSize) {
        viewContent.style.fontSize = savedFontSize;
        // Sync slider position (strip "px")
    }
    document.getElementById('fontRange').value = parseInt(viewContent.style.fontSize);
    document.getElementById("fhl-script").value = String(appState.fhlGb);
}

populateBooks();
initBookmarkView();
loadSavedBook();
const initialPage = (window.location.hash.match(/^#(home|bible|search|note)(?:\/|$)/) || [])[1] || "home";
navigate(initialPage);
registerEvents();
restoreSettings();