// bookmark.js (ES module)

import { bibleBooks } from "./bible-books.js";
import { appState, setCurrentBook } from "./app-state.js";
import { dom, HIGHLIGHTS } from "./dom-helpers.js";
import {
    loadHighlights,
    saveHighlights,
    getAllHighlights,
    removeHighlightChapter,
    addHistory,
    removeHistory,
    loadHistory
} from "./store.js";

const { highlightBox, historyBox } = dom;

let _viewEventBound = false;
const highlightPrintColors = {
    stress: "#9b7b12",
    gist: "#c53030",
    reference: "#365acb",
    keyword: "#7b3fc6"
};

// ==============================
// Highlight
// ==============================

function renderBoxHighlight() {
    const highlights = getAllHighlights();

    if (highlights.length === 0) {
        highlightBox.innerHTML = `<p class="text-muted">暫無書籤</p>`;
        return;
    }

    highlightBox.innerHTML = highlights.map(b => {
        const book = bibleBooks.find(x => x.id === Number(b.bookId));

        return `
        <div class="list-group-item d-flex justify-content-between align-items-center border-0 px-0 bookmark-item"
             data-book="${book.id}"
             data-chapter="${b.chapter}"
             data-verse="${b.verse}">

            <a class="text-decoration-none flex-grow-1 bookmark-link ${b.color}">
                ${book.name} ${b.chapter}:${b.verse}
            </a>
            <button class="btn btn-sm btn-outline-secondary border-0 delete-bookmark ms-3">
                <i class="fa-solid fa-trash"></i>
            </button>
        </div>
    `;
    }).join("");

    highlightBox.onclick = (e) => {
        const item = e.target.closest(".bookmark-item");
        if (!item) return;

        const bookId = Number(item.dataset.book);
        const chapter = Number(item.dataset.chapter);
        const verse = Number(item.dataset.verse);

        //  DELETE highlight
        if (e.target.closest(".delete-bookmark")) {

            let arr = loadHighlights(bookId, chapter);
            arr = arr.filter(v => v.verse !== verse);

            if (arr.length === 0) {
                removeHighlightChapter(bookId, chapter);
            } else {
                saveHighlights(bookId, chapter, arr);
            }

            renderBoxHighlight();
            return;
        }

        // NAVIGATE to verse
        if (e.target.closest(".bookmark-link")) {
            const book = bibleBooks.find(b => b.id === bookId);
            if (!book) return;

            setCurrentBook(book, chapter, verse);
            document.dispatchEvent(new CustomEvent("go-to-bible"));
        }
    };
}

// ==============================
// History
// ==============================

function renderBoxHistory() {
    const items = loadHistory().slice().reverse();

    if (items.length === 0) {
        historyBox.innerHTML = `<p class="text-muted">暫無閱讀記錄。</p>`;
        return;
    }

    historyBox.innerHTML = items.map(h => `
        <div class="list-group-item d-flex justify-content-between align-items-center border-0 px-0 history-item"
             data-book="${h.bookId}"
             data-chapter="${h.chapter}">
            
            <a class="flex-grow-1 history-link">
                ${bibleBooks.find(book => book.id === Number(h.bookId))?.name || h.bookName} ${h.chapter}
            </a>

            <button class="btn btn-sm btn-outline-secondary delete-history ms-3 border-0">
                <i class="fa-solid fa-trash"></i>
            </button>
        </div>
    `).join("");

    historyBox.onclick = (e) => {
        const item = e.target.closest(".history-item");
        if (!item) return;

        const bookId = Number(item.dataset.book);
        const chapter = Number(item.dataset.chapter);

        // DELETE history
        if (e.target.closest(".delete-history")) {
            removeHistory(bookId, chapter);
            renderBoxHistory();
            return;
        }

        // NAVIGATE
        if (e.target.closest(".history-link")) {
            const book = bibleBooks.find(b => b.id === bookId);
            if (!book) return;

            setCurrentBook(book, chapter);
            document.dispatchEvent(new CustomEvent("go-to-bible"));
        }
    };
}

// ==============================
// Public
// ==============================

function initBookmarkView() {
    renderBoxHighlight();
    renderBoxHistory();

    const clearButton = document.getElementById("clear-all");
    const exportButton = document.getElementById("export-bookmarks");

    if (clearButton) {
        clearButton.onclick = () => {
            clearAllHighlights();
            clearAllHistory();

            renderBoxHighlight();
            renderBoxHistory();
        };
    }

    if (exportButton) {
        exportButton.onclick = exportBookmarks;
    }
}

function exportBookmarks() {
    const printWindow = window.open("", "_blank", "width=900,height=700");

    if (!printWindow) {
        window.alert("無法開啟列印頁面，請允許此網站開啟彈出視窗後再試一次。");
        return;
    }

    const sections = buildPrintableBookmarkSections(getAllHighlights());
    const generatedAt = new Intl.DateTimeFormat("zh-TW", {
        year: "numeric",
        month: "long",
        day: "numeric"
    }).format(new Date());
    const content = sections.length
        ? sections.map(section => `
            <section class="bookmark-section" style="--highlight-color: ${section.color};">
                <h2><span class="color-mark"></span>${section.label}</h2>
                <ul>
                    ${section.references.map(reference => `<li>${reference}</li>`).join("")}
                </ul>
            </section>
        `).join("")
        : '<p class="empty">暫無書籤。</p>';

    printWindow.document.open();
    printWindow.document.write(`<!DOCTYPE html>
<html lang="zh-Hant">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>活水查經書籤</title>
    <style>
        :root { color-scheme: light; }
        * { box-sizing: border-box; }
        body {
            max-width: 760px;
            margin: 0 auto;
            padding: 48px 32px;
            color: #222;
            background: #fff;
            font-family: "Noto Serif TC", "Times New Roman", serif;
            line-height: 1.7;
        }
        header {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 24px;
            margin-bottom: 36px;
            padding-bottom: 18px;
            border-bottom: 2px solid #d4af37;
        }
        h1 { margin: 0; font-size: 2rem; letter-spacing: .08em; }
        .date { margin: 6px 0 0; color: #666; }
        button {
            padding: 9px 16px;
            border: 1px solid #8a741f;
            border-radius: 4px;
            color: #17182a;
            background: #d4af37;
            font: inherit;
            cursor: pointer;
        }
        .bookmark-section { break-inside: avoid; margin: 0 0 28px; }
        .bookmark-section h2 {
            display: flex;
            align-items: center;
            gap: 10px;
            margin: 0 0 10px;
            font-size: 1.25rem;
        }
        .color-mark {
            width: 5px;
            height: 1.25em;
            border-radius: 2px;
            background: var(--highlight-color);
            print-color-adjust: exact;
        }
        ul {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px 32px;
            margin: 0;
            padding: 0;
            list-style: none;
        }
        li { break-inside: avoid; }
        .empty { color: #666; text-align: center; }
        @media (max-width: 560px) {
            body { padding: 24px 18px; }
            ul { grid-template-columns: 1fr; }
        }
        @media print {
            @page { margin: 18mm; }
            body { max-width: none; padding: 0; }
            header { margin-bottom: 24px; }
            button { display: none; }
        }
    </style>
</head>
<body>
    <header>
        <div>
            <h1>活水查經書籤</h1>
            <p class="date">${generatedAt}</p>
        </div>
        <button type="button" onclick="window.print()">列印</button>
    </header>
    <main>${content}</main>
</body>
</html>`);
    printWindow.document.close();
    printWindow.focus();
    printWindow.opener = null;
}

function buildPrintableBookmarkSections(highlights) {
    const sections = [];

    for (const [color, highlight] of Object.entries(HIGHLIGHTS)) {
        if (highlight.transient) continue;

        const chapters = new Map();
        for (const item of highlights) {
            if (item.color !== color) continue;

            const book = bibleBooks.find(candidate => candidate.id === item.bookId);
            const chapter = Number(item.chapter);
            const verse = Number(item.verse);
            if (!book || !Number.isInteger(chapter) || !Number.isInteger(verse) ||
                chapter < 1 || verse < 1) continue;

            const key = `${book.id}-${chapter}`;
            if (!chapters.has(key)) {
                chapters.set(key, { book, chapter, verses: new Set() });
            }
            chapters.get(key).verses.add(verse);
        }

        if (chapters.size === 0) continue;

        const references = [...chapters.values()]
            .sort((a, b) => a.book.id - b.book.id || a.chapter - b.chapter)
            .map(({ book, chapter, verses }) =>
                `(${book.abbr2} ${chapter}:${formatVerseRanges([...verses].sort((a, b) => a - b))})`
            );

        sections.push({
            label: highlight.label,
            color: highlightPrintColors[color],
            references
        });
    }

    return sections;
}

function formatVerseRanges(verses) {
    const ranges = [];

    for (const verse of verses) {
        const lastRange = ranges[ranges.length - 1];
        if (lastRange && verse === lastRange.end + 1) {
            lastRange.end = verse;
        } else {
            ranges.push({ start: verse, end: verse });
        }
    }

    return ranges
        .map(({ start, end }) => start === end ? String(start) : `${start}–${end}`)
        .join(", ");
}

// ==============================
// Clear Functions
// ==============================

function clearAllHighlights() {
    Object.keys(localStorage).forEach(key => {
        if (key.startsWith("highlight-")) {
            localStorage.removeItem(key);
        }
    });
}

function clearAllHistory() {
    localStorage.removeItem("bible-history");
}

// ==============================
// Events
// ==============================
function registerNotesEvents() {
    if (!_viewEventBound) {
        _viewEventBound = true; // prevent multiple bindings

        document.addEventListener("add-history", (e) => {
            const { book, chapter } = e.detail;

            addHistory(book.id, chapter, book.name);
            renderBoxHistory();
        });

        document.addEventListener("update-highlight", (e) => {
            const { bookId, chapter, arr } = e.detail;

            saveHighlights(bookId, chapter, arr);
            renderBoxHighlight();
        });
    }
}

export { initBookmarkView, addHistory, renderBoxHistory };

registerNotesEvents();