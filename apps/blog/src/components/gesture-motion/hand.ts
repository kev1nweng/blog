/**
 * A pointing-hand cursor in the style of the classic Mac glove: a white glove with a dark outline,
 * the index finger up. Drawn with its fingertip at (x, y); `k` is pixels per unit (the glove is about
 * 14 × 21 units). `lift` 0..1 adds a soft shadow under it, for a hand held above the screen.
 */
let shapes: Path2D[] | null = null;

function build() {
	const rr = (x0: number, y0: number, x1: number, y1: number, r: number | number[]) => {
		const p = new Path2D();
		p.roundRect(x0, y0, x1 - x0, y1 - y0, r);
		return p;
	};
	const thumb = new Path2D();
	thumb.ellipse(-2.4, 13.4, 2.9, 1.55, 0.65, 0, Math.PI * 2);
	return [
		rr(-1.5, 0, 1.5, 12, 1.5), // index finger
		rr(1.4, 6.6, 4.2, 13, 1.4), // middle knuckle
		rr(4.1, 7.4, 6.9, 13, 1.4), // ring knuckle
		rr(6.8, 8.4, 9.4, 13.5, 1.3), // little knuckle
		thumb,
		rr(-1.5, 10, 9.4, 19.5, [1, 1, 4, 3.5]), // palm
		rr(-0.4, 18.6, 8.4, 21.4, 0.8), // cuff
	];
}

export function drawHand(g: CanvasRenderingContext2D, x: number, y: number, k: number, lift = 0) {
	shapes ??= build();
	g.save();
	g.translate(x, y);
	g.scale(k, k);
	g.lineJoin = 'round';
	// Outline: every shape stroked twice as wide, then every fill on top, so only the union's edge shows.
	g.strokeStyle = '#111';
	g.lineWidth = 3 / k;
	if (lift > 0) {
		g.shadowColor = `rgba(0,0,0,${0.35 * lift})`;
		g.shadowBlur = 8 * lift;
		g.shadowOffsetY = 4 * lift;
	}
	for (const s of shapes) g.stroke(s);
	g.shadowColor = 'transparent';
	g.fillStyle = '#fff';
	for (const s of shapes) g.fill(s);
	// Creases between the knuckles and along the cuff.
	g.lineWidth = 1 / k;
	g.beginPath();
	for (const cx of [1.45, 4.15, 6.85]) {
		g.moveTo(cx, cx < 2 ? 8.4 : cx < 5 ? 9.2 : 10);
		g.lineTo(cx, 12.6);
	}
	g.moveTo(-0.4, 18.9);
	g.lineTo(8.4, 18.9);
	g.stroke();
	g.restore();
}
