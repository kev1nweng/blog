// @ts-check
/**
 * Reference lists: a heading named "References" / "参考文献" and the list under it are wrapped in
 * `<section class="references">`, so every post's list shares one style (global.css) without
 * per-post markup. Works for `.md` and `.mdx` alike.
 */

const TITLE = /^(references|参考文献)$/i;
const LISTS = new Set(['ol', 'ul']);
const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

/** @param {any} node @returns {string} */
const text = (node) => (node.type === 'text' ? node.value : (node.children ?? []).map(text).join(''));

/** rehype: wraps each reference list (heading + body) in a section. */
export function rehypeReferences() {
	/** @param {any} tree */
	return (tree) => {
		const kids = tree.children;
		for (let i = 0; i < kids.length; i++) {
			const node = kids[i];
			if (node.type !== 'element' || !HEADINGS.has(node.tagName) || !TITLE.test(text(node).trim())) continue;
			// The heading and its list only: a closing note after the list is body text.
			let end = i + 1;
			while (end < kids.length && kids[end].type === 'text' && !kids[end].value.trim()) end++;
			if (end >= kids.length || kids[end].type !== 'element' || !LISTS.has(kids[end].tagName)) continue;
			end++;
			const body = kids.slice(i, end);
			kids.splice(i, end - i, { type: 'element', tagName: 'section', properties: { className: ['references'] }, children: body });
		}
	};
}
