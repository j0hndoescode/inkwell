/* The book as one running text.
   A '\n' in the text is a line break the writer made with Enter. Every other line break, and every page break,
   comes from wrapping, so it is worked out again after each edit: that is what lets words move along (or back up)
   across lines and pages when something is added or removed in the middle. */
const Doc = (() => {
  const { COLS, ROWS } = CFG;

  /** Wrap the text. Returns every line as { s, e }: where it starts and ends in the text. */
  function wrap(text) {
    const lines = [];
    let start = 0;
    for (;;) {
      let stop = text.indexOf('\n', start);
      if (stop < 0) stop = text.length;
      let s = start, done = false;
      while (stop - s > COLS) {
        // break at the last space that fits, as long as there is a word before it
        let sp = s + COLS;
        while (sp > s && text[sp] !== ' ') sp--;
        let word = s;
        while (word < sp && text[word] === ' ') word++;
        if (word >= sp) { lines.push({ s, e: s + COLS }); s += COLS; continue; } // one very long word: cut it
        lines.push({ s, e: sp });
        let next = sp + 1;
        while (next < stop && text[next] === ' ') next++;
        if (next < stop) { s = next; continue; }
        // only spaces are left: they hang off the end of the line, unless the writer is typing them right now
        if (stop < text.length) { done = true; break; }
        s = sp + 1;
      }
      if (!done) lines.push({ s, e: stop });
      if (stop === text.length) return lines;
      start = stop + 1;
    }
  }

  function toPages(text, lines = wrap(text)) {
    const pages = [];
    for (let i = 0; i < lines.length; i += ROWS) {
      let page = '';
      for (let j = i; j < lines.length && j < i + ROWS; j++) page += (j > i ? '\n' : '') + text.slice(lines[j].s, lines[j].e);
      pages.push(page);
    }
    return pages;
  }

  /** Work the running text back out of finished pages: a break is wrapping if the next word wouldn't have fitted. */
  function fromPages(pages) {
    const lines = pages.join('\n').split('\n');
    let text = lines[0];
    for (let i = 1; i < lines.length; i++) {
      const a = lines[i - 1], b = lines[i];
      let join = '\n';
      if (a.trim() && b && b[0] !== ' ') {
        if (a.length === COLS && !a.trimStart().includes(' ')) join = '';
        else if (a.length + 1 + b.split(' ', 1)[0].length > COLS) join = ' ';
      }
      text += join + b;
    }
    return text;
  }

  const same = (a, b) => a.length === b.length && a.every((p, i) => p === b[i]);

  /** The running text of a saved book or save point. `text` is only stored when the pages alone are ambiguous. */
  function load({ text, pages }) {
    return typeof text === 'string' && same(toPages(text), pages) ? text : fromPages(pages);
  }

  /** What to store next to `pages` so that load() gives back exactly `text` (usually nothing). */
  const extra = (text, pages) => (fromPages(pages) === text ? undefined : text);

  /** Place in the text -> page, line and column. */
  function posAt(lines, off) {
    let lo = 0, hi = lines.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lines[mid].s <= off) lo = mid; else hi = mid - 1; }
    return { p: Math.floor(lo / ROWS), row: lo % ROWS, col: Math.min(off, lines[lo].e) - lines[lo].s };
  }

  /** Page, line and column -> place in the text. */
  function offsetAt(lines, { p, row, col }) {
    const l = lines[Math.min(p * ROWS + row, lines.length - 1)];
    return Math.min(l.s + col, l.e);
  }

  return { wrap, toPages, fromPages, load, extra, same, posAt, offsetAt };
})();
