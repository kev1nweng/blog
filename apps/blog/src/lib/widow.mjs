// @ts-check
/**
 * Widow control: the end of a paragraph is kept on one line, so its last line is never one or two
 * characters (or one short word), at any width. Used by the Markdown pipeline (rehype) and by
 * components (captions, table cells).
 */

/** How much of the end is kept together, in CJK character widths (a Latin character counts 0.55). */
const TAIL = 5;
/** Ends longer than this (URLs, long words) are left alone: unbreakable, they would overflow. */
const MAX = 12;

const wide = (/** @type {string} */ ch) => /[⺀-鿿豈-﫿＀-￯　-〿‘-”…]/.test(ch);

/**
 * Splits `text` into the part that may wrap and the end kept on one line, or null when there is
 * nothing to keep (too short, or the end is one long unbreakable run).
 * @param {string} text
 * @returns {[string, string] | null}
 */
export function splitTail(text) {
	const end = text.replace(/\s+$/, '').length;
	let i = end;
	let width = 0;
	while (i > 0 && width < TAIL) {
		const ch = text[i - 1];
		width += wide(ch) ? 1 : 0.55;
		i--;
	}
	// Never cut inside a Latin word: move back to its start. A space at the cut stays outside, so the
	// line can still break there.
	const latin = (/** @type {string} */ ch) => !!ch && /\S/.test(ch) && !wide(ch);
	while (i > 0 && latin(text[i - 1]) && latin(text[i])) i--;
	while (i < end && /\s/.test(text[i])) i++;
	if (i <= 0) return null;
	let w = 0;
	for (let k = i; k < end; k++) w += wide(text[k]) ? 1 : 0.55;
	if (w > MAX) return null;
	return [text.slice(0, i), text.slice(i)];
}

const BLOCKS = new Set(['p', 'li', 'figcaption', 'td', 'th', 'dd']);

/** rehype: wraps each text block's end in a `white-space: nowrap` span. */
export function rehypeNoWidow() {
	/** @param {any} node */
	const visit = (node) => {
		if (!node.children) return;
		if (node.type === 'element' && BLOCKS.has(node.tagName) && !node.children.some((/** @type {any} */ c) => c.type === 'element' && BLOCKS.has(c.tagName))) {
			bind(node);
			return;
		}
		node.children.forEach(visit);
	};
	/** The last text node, descending into the block's last inline element (not math or code). @param {any} el */
	const bind = (el) => {
		const kids = el.children;
		let k = kids.length - 1;
		while (k >= 0 && kids[k].type === 'text' && !kids[k].value.trim()) k--;
		if (k < 0) return;
		const last = kids[k];
		if (last.type === 'element') {
			const cls = [].concat(last.properties?.className ?? []).join(' ');
			if (/katex|nowrap-tail/.test(cls) || last.tagName === 'code') return;
			return bind(last);
		}
		if (last.type !== 'text') return;
		const parts = splitTail(last.value);
		if (!parts) return;
		kids.splice(k, 1, { type: 'text', value: parts[0] }, { type: 'element', tagName: 'span', properties: { className: ['nowrap-tail'] }, children: [{ type: 'text', value: parts[1] }] });
	};
	return (/** @type {any} */ tree) => visit(tree);
}
