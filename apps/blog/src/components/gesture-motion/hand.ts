/**
 * A pointing-hand cursor after the macOS one: a white hand with a thin dark outline, the index finger
 * up, three curled fingers with grey creases and the thumb reaching down-left. Drawn with its
 * fingertip at (x, y); `k` is pixels per unit (the hand is about 13 × 19 units). `lift` 0..1 adds a
 * soft shadow under it, for a hand held above the screen.
 */
let outline: Path2D | null = null;
let creases: Path2D | null = null;

function build() {
	const p = new Path2D();
	p.moveTo(-1.3, 1.3);
	p.arc(0, 1.3, 1.3, Math.PI, 0);
	p.lineTo(1.3, 7.4);
	// The three curled fingers, each a low bump.
	p.quadraticCurveTo(2.6, 5.4, 3.9, 7.4);
	p.quadraticCurveTo(5.1, 5.9, 6.3, 7.9);
	p.quadraticCurveTo(7.4, 6.9, 8.4, 8.9);
	// The outer edge and the wrist.
	p.bezierCurveTo(8.9, 11, 8.9, 14, 7.4, 16.8);
	p.bezierCurveTo(6, 18.3, 3.4, 18.8, 1.6, 18);
	// The thumb: its lower edge out to the tip, round, and back along its upper edge to the finger.
	p.bezierCurveTo(0, 17.4, -2, 15.6, -3.7, 13.9);
	p.quadraticCurveTo(-4.7, 12.9, -3.9, 12);
	p.bezierCurveTo(-3.2, 11.3, -2.1, 11.4, -1.3, 12);
	p.closePath();
	const c = new Path2D();
	for (const [x, y0] of [
		[2.6, 8.6],
		[5, 9],
		[7.2, 9.8],
	]) {
		c.moveTo(x, y0);
		c.lineTo(x, 12.4);
	}
	return [p, c] as const;
}

export function drawHand(g: CanvasRenderingContext2D, x: number, y: number, k: number, lift = 0) {
	if (!outline) [outline, creases] = build();
	g.save();
	g.translate(x, y);
	g.rotate(-0.1);
	g.scale(k, k);
	g.lineJoin = 'round';
	g.lineCap = 'round';
	if (lift > 0) {
		g.shadowColor = `rgba(0,0,0,${0.35 * lift})`;
		g.shadowBlur = 8 * lift;
		g.shadowOffsetY = 4 * lift;
	}
	g.fillStyle = '#fff';
	g.fill(outline);
	g.shadowColor = 'transparent';
	g.strokeStyle = '#111';
	g.lineWidth = 1.3 / k;
	g.stroke(outline);
	g.strokeStyle = '#9a9a9a';
	g.lineWidth = 1.1 / k;
	g.stroke(creases!);
	g.restore();
}
