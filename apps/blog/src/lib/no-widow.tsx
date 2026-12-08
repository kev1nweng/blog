import type { ReactNode } from 'react';
import { splitTail } from './widow.mjs';

/** A caption or cell's text with its end kept on one line (no one- or two-character last line). */
export function noWidow(text: ReactNode): ReactNode {
	if (typeof text !== 'string') return text;
	const parts = splitTail(text);
	if (!parts) return text;
	return (
		<>
			{parts[0]}
			<span className="nowrap-tail">{parts[1]}</span>
		</>
	);
}
