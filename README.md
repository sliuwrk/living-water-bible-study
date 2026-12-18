# living-water-bible-study

The Bible view supports NET (New English Translation) through the
[bible.org passage API](https://labs.bible.org/api_web_service), both as a main
version and in verse comparisons. Chapters are fetched over HTTPS and cached
in memory. NET read-aloud uses English browser text-to-speech.

The Bible view attributes the selected version's text provider: bible.org for
NET and [FHL Bible tools](https://bible.fhl.net/) for the other versions.

The NET passage API does not provide keyword search; keyword searches use the
Union Version when NET is selected. Strong's-number search continues to use
the existing provider.

Use the book and chapter title to open the selector; it also supports keyboard
navigation and Escape to close. On mobile, the selector fits below the toolbar
and scrolls independently without hiding the main navigation. Each module has a
sticky toolbar; the Bible and resources share the book and chapter selector. The main navigation hides when
scrolling down and reappears when scrolling up, following touch and wheel
gestures rather than viewport changes from the mobile address bar.
The bookmarks/settings button
opens bookmarks, reading history, and settings. The panel sits beneath the main
navigation and scrolls independently. On desktop, it shifts the content,
toolbar, and footer to the right; on mobile it overlays them. The logo returns
to the home page. Settings can open a printable bookmark page grouped by
highlight category, using abbreviated Bible references and condensed
consecutive verse ranges.

The interface and study notes use Traditional Chinese. In settings, choose
Traditional or Simplified Chinese for FHL Bible and dictionary results; the
choice is saved on the device. Keyword search accepts either script.
The site uses Noto Serif TC for Traditional scripture and Noto Serif SC for
Simplified Bible text, Cormorant Garamond for headings,
Noto Serif and Noto Serif Hebrew for original-language words, and Noto Sans TC
for navigation and controls, with system font fallbacks. In word search results,
the chevron loads verses on first expansion and then expands or collapses them.

Build the production JavaScript bundle with:

```powershell
npm install
npm exec --yes --package=webpack@5 --package=webpack-cli -- webpack --mode production
```

Lazy-loaded JavaScript chunks are served from the `js/` directory relative to
the page. This explicit Webpack public path prevents injected analytics
scripts from changing chunk URLs while supporting GitHub Pages project sites.
