// app-state.js (ES module)
import { bibleBooks, booksByCname } from "./bible-books.js";
import { stripHtml } from "./dom-helpers.js";

export const appState = {
    currentBook: bibleBooks[0],
    currentChapter: 1,
    currentVerse: 1,
    range: null,
    version: "unv",
    fhlGb: localStorage.getItem("fhl-gb") === "1" ? 1 : 0,

    searchHistory: [],
    currentHighlightColor: 'reverse',

    pinnedBook: null,
    pinnedChapter: null,

    verseRange: {start: null, end: null, highlight: 'reverse'},

    bibleViewSettings: {
        compareVersions: ["unv", "esv", "kjv", "net", "wcb", "ofm", "rcuv", "tcv2019"]
    }
};

export function setCurrentBook(book, chapter, verse = 1, verseRange = null) {
    appState.currentBook = book;
    appState.currentChapter = chapter;
    appState.currentVerse = verse;
    appState.verseRange = verseRange;

    localStorage.setItem("currentBookId", book.id);
    localStorage.setItem("currentChapter", chapter);
}

const _chapterCache = {};

export function getChapter(book, chapter, version, gb = appState.fhlGb) {
    const key = `${book.id}-${chapter}-${version}-${gb}`;
    return _chapterCache[key];
}

export function getChapterText(book, chapter, version) {
    const records = getChapter(appState.currentBook, appState.currentChapter, appState.version);
    if (!records?.length) return "";
    return records.map(v => stripHtml(v.bible_text)).join(" ");
}

export function addChapter(book, chapter, version, record, gb = appState.fhlGb) {
    const key = `${book.id}-${chapter}-${version}-${gb}`;
    _chapterCache[key] = record;
}

export function addSearch(type, value) {

    // remove existing entry
    appState.searchHistory = appState.searchHistory.filter(
        x => !(x.type === type && x.value === value)
    );

    // add to top
    appState.searchHistory.unshift({ type, value });

    // optional: limit size
    appState.searchHistory = appState.searchHistory.slice(0, 20);
}

export function getVerseRange() {
    return appState.verseRange;
}

export function isInXref(verse) {
    return getXrefs().some(x =>
        x.bookId === appState.currentBook.id &&
        x.chapter === appState.currentChapter &&
        verse >= x.start &&
        verse <= x.end
    );
}

export function togglePin() {
    if (appState.pinnedBook === null) {
        appState.pinnedBook = appState.currentBook;
        appState.pinnedChapter = appState.currentChapter;
    } else {
        appState.pinnedBook = null;
        appState.pinnedChapter = null;
    }
}

export function getNoteInfo() {
    return {
        book: appState.pinnedBook ? appState.pinnedBook : appState.currentBook,
        chapter: appState.pinnedChapter || appState.currentChapter
    };
}


//
// nav history functions
//
export function popBibleView(state) {
    const book = bibleBooks.find(b => b.id === state.bookId);
    if (book) {
        setCurrentBook(book, state.chapter);
        appState.version = state.version;
    }
    document.dispatchEvent(new CustomEvent("go-to-bible", { detail: { fromPopState: true } }));
}

export function pushStateBibleView() {
    const state = {
        page: "bible",
        bookId: appState.currentBook.id,
        chapter: appState.currentChapter,
        version: appState.version
    };
    const current = history.state;
    const sameChapter = current?.page === state.page &&
        current.bookId === state.bookId &&
        current.chapter === state.chapter &&
        current.version === state.version;
    const url = `#bible/${state.bookId}/${state.chapter}/${state.version}`;
    if (sameChapter) {
        history.replaceState(state, "", url);
    } else {
        history.pushState(state, "", url);
    }
}

export function loadSavedBook() {
    const savedId = localStorage.getItem("currentBookId");
    const savedChapter = localStorage.getItem("currentChapter");

    if (!savedId) return; // nothing saved

    const book = bibleBooks.find(b => b.id === Number(savedId));
    if (!book) return;

    appState.currentBook = book;
    appState.currentChapter = savedChapter ? Number(savedChapter) : 1;
}

// xrefs
const xrefs = [];
export function getXrefs() {
    return xrefs;
}