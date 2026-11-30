import { discPlan, discWeights, kawasePlan } from './disc';

/**
 * WebGL2 port of the lens-defocus blur and of Dual Kawase (for comparison).
 *
 * Defocus: pyramid prefilter in "HDR" (decode x², inverse-tonemap) down to level 1/f, a 2×2
 * quad-average image and a 4×4 block-average image at that level, one dense disc gather that
 * reads texel centres only, then a cubic B-spline upscale. Every intermediate is 8-bit, stored
 * tonemapped and γ-2 encoded, as on the phone.
 */

const VS = `#version 300 es
void main() {
	vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
	gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform float boost;
out vec4 outColor;
vec3 expandE(vec3 c) { vec3 y = c * c; return y / (1.0 - boost * max(max(y.r, y.g), y.b)); }
vec3 encodeC(vec3 x) { x = x / (1.0 + boost * max(max(x.r, x.g), x.b)); return sqrt(max(x, vec3(0.0))); }
`;

/** One pyramid step: the HDR average of four texel centres (halving: scale 2; quads: scale 1, stride 1; blocks: stride 2). */
const PYRAMID = `${HEAD}
uniform sampler2D src;
uniform int scale;
uniform int stride;
vec3 tap(ivec2 p) { return expandE(texelFetch(src, clamp(p, ivec2(0), textureSize(src, 0) - 1), 0).rgb); }
void main() {
	ivec2 b = ivec2(gl_FragCoord.xy) * scale;
	vec3 s = tap(b) + tap(b + ivec2(stride, 0)) + tap(b + ivec2(0, stride)) + tap(b + ivec2(stride));
	outColor = vec4(encodeC(s * 0.25), 1.0);
}`;

/** The dense disc gather: one texel-centre read per tap, three per-channel coverage weights. */
const GATHER = `${HEAD}
uniform sampler2D quad;
uniform sampler2D block;
uniform sampler2D taps;
uniform int count;
void main() {
	ivec2 u = ivec2(gl_FragCoord.xy);
	ivec2 hi = textureSize(quad, 0) - 1;
	vec3 sum = vec3(0.0);
	for (int k = 0; k < 160; k++) {
		if (k >= count) break;
		vec4 t = texelFetch(taps, ivec2(k, 0), 0);
		vec3 w = texelFetch(taps, ivec2(k, 1), 0).rgb;
		ivec2 p = clamp(u + ivec2(t.xy), ivec2(0), hi);
		vec3 c = t.z > 0.5 ? texelFetch(block, p, 0).rgb : texelFetch(quad, p, 0).rgb;
		sum += w * expandE(c);
	}
	outColor = vec4(encodeC(sum), 1.0);
}`;

/** Cubic B-spline upscale in four bilinear taps (GPU Gems 2, ch. 20). The disc is centred +0.5 texel. */
const UPSAMPLE = `#version 300 es
precision highp float;
uniform sampler2D src;
uniform float scale;
out vec4 outColor;
vec4 at(vec2 p) { return texture(src, p / vec2(textureSize(src, 0))); }
void main() {
	vec2 t = gl_FragCoord.xy / scale - 1.0;
	vec2 i = floor(t), f = t - i, f2 = f * f, f3 = f2 * f;
	vec2 w0 = (-f3 + 3.0 * f2 - 3.0 * f + 1.0) / 6.0;
	vec2 w1 = (3.0 * f3 - 6.0 * f2 + 4.0) / 6.0;
	vec2 w2 = (-3.0 * f3 + 3.0 * f2 + 3.0 * f + 1.0) / 6.0;
	vec2 w3 = f3 / 6.0;
	vec2 g0 = w0 + w1, g1 = w2 + w3;
	vec2 h0 = i - 0.5 + w1 / g0, h1 = i + 1.5 + w3 / g1;
	outColor = g0.y * (g0.x * at(vec2(h0.x, h0.y)) + g1.x * at(vec2(h1.x, h0.y)))
	         + g1.y * (g0.x * at(vec2(h0.x, h1.y)) + g1.x * at(vec2(h1.x, h1.y)));
}`;

/** Dual Kawase (Bjørge, ARM, SIGGRAPH 2015), on the encoded values as SurfaceFlinger does. */
const KAWASE_DOWN = `#version 300 es
precision highp float;
uniform sampler2D src;
uniform float offset;
out vec4 outColor;
vec4 at(vec2 p) { return texture(src, p / vec2(textureSize(src, 0))); }
void main() {
	vec2 p = gl_FragCoord.xy * 2.0;
	float o = offset;
	outColor = (at(p) * 4.0 + at(p + vec2(-o, -o)) + at(p + vec2(o, o)) + at(p + vec2(o, -o)) + at(p + vec2(-o, o))) / 8.0;
}`;

const KAWASE_UP = `#version 300 es
precision highp float;
uniform sampler2D src;
uniform float offset;
uniform vec2 ratio;
out vec4 outColor;
vec4 at(vec2 p) { return texture(src, p / vec2(textureSize(src, 0))); }
void main() {
	vec2 p = gl_FragCoord.xy * ratio;
	float o = offset;
	vec4 c = at(p + vec2(-2.0 * o, 0.0)) + at(p + vec2(0.0, 2.0 * o)) + at(p + vec2(2.0 * o, 0.0)) + at(p + vec2(0.0, -2.0 * o));
	c += (at(p + vec2(-o, o)) + at(p + vec2(o, o)) + at(p + vec2(o, -o)) + at(p + vec2(-o, -o))) * 2.0;
	outColor = c / 12.0;
}`;

/** Final composite: `a` left of the split, `b` right of it, with a hairline. y is flipped for the image. */
const COMPOSITE = `#version 300 es
precision highp float;
uniform sampler2D a;
uniform sampler2D b;
uniform float split;
uniform float line;
out vec4 outColor;
void main() {
	ivec2 p = ivec2(gl_FragCoord.xy);
	vec4 c = gl_FragCoord.x < split ? texelFetch(a, p, 0) : texelFetch(b, p, 0);
	if (abs(gl_FragCoord.x - split) < line) c = vec4(1.0);
	outColor = vec4(c.rgb, 1.0);
}`;

export type Mode = 'rack' | 'kawase' | 'original';

export type Params = {
	radius: number;
	ca: number;
	boost: number;
	/** Single mode, or the left/right pair of a split view. */
	left: Mode;
	right: Mode;
	/** Split position in canvas px; ≥ width shows `left` only. */
	split: number;
};

export type Stats = { f: number; levelRadius: number; taps: number; blocks: number; quads: number; gpuMs?: number };

type Target = { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number };

export class LensBlurGL {
	private gl: WebGL2RenderingContext;
	private programs = new Map<string, WebGLProgram>();
	private targets = new Map<string, Target>();
	private source: WebGLTexture | null = null;
	private tapsTex: WebGLTexture;
	private vao: WebGLVertexArrayObject;
	private timer: any;
	private query: WebGLQuery | null = null;
	private lastGpuMs: number | undefined;
	w = 0;
	h = 0;

	constructor(private canvas: HTMLCanvasElement) {
		const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
		if (!gl) throw new Error('WebGL2 unavailable');
		this.gl = gl;
		this.vao = gl.createVertexArray()!;
		this.tapsTex = gl.createTexture()!;
		this.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
		const src = { PYRAMID, GATHER, UPSAMPLE, KAWASE_DOWN, KAWASE_UP, COMPOSITE };
		for (const [name, fs] of Object.entries(src)) this.programs.set(name, this.compile(fs));
	}

	private compile(fs: string): WebGLProgram {
		const gl = this.gl;
		const p = gl.createProgram()!;
		for (const [type, text] of [
			[gl.VERTEX_SHADER, VS],
			[gl.FRAGMENT_SHADER, fs],
		] as const) {
			const s = gl.createShader(type)!;
			gl.shaderSource(s, text);
			gl.compileShader(s);
			if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
			gl.attachShader(p, s);
		}
		gl.linkProgram(p);
		if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
		return p;
	}

	private texture(w: number, h: number, linear: boolean): WebGLTexture {
		const gl = this.gl;
		const t = gl.createTexture()!;
		gl.bindTexture(gl.TEXTURE_2D, t);
		gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
		const filter = linear ? gl.LINEAR : gl.NEAREST;
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		return t;
	}

	private target(tag: string, w: number, h: number): Target {
		const key = `${tag}:${w}x${h}`;
		let t = this.targets.get(key);
		if (!t) {
			const gl = this.gl;
			const tex = this.texture(w, h, true);
			const fb = gl.createFramebuffer()!;
			gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
			t = { tex, fb, w, h };
			this.targets.set(key, t);
		}
		return t;
	}

	setImage(img: TexImageSource & { width: number; height: number }) {
		const gl = this.gl;
		this.w = this.canvas.width = img.width;
		this.h = this.canvas.height = img.height;
		if (this.source) gl.deleteTexture(this.source);
		this.source = this.texture(img.width, img.height, true);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
		gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img);
	}

	private pass(name: string, dst: Target | null, textures: Record<string, WebGLTexture>, uniforms: Record<string, number | number[]>, ints: string[] = []) {
		const gl = this.gl;
		const p = this.programs.get(name)!;
		gl.useProgram(p);
		gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null);
		gl.viewport(0, 0, dst ? dst.w : this.w, dst ? dst.h : this.h);
		Object.entries(textures).forEach(([n, t], i) => {
			gl.activeTexture(gl.TEXTURE0 + i);
			gl.bindTexture(gl.TEXTURE_2D, t);
			gl.uniform1i(gl.getUniformLocation(p, n), i);
		});
		for (const [n, v] of Object.entries(uniforms)) {
			const loc = gl.getUniformLocation(p, n);
			if (Array.isArray(v)) gl.uniform2f(loc, v[0], v[1]);
			else if (ints.includes(n)) gl.uniform1i(loc, v);
			else gl.uniform1f(loc, v);
		}
		gl.bindVertexArray(this.vao);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}

	private rack(radius: number, ca: number, boost: number): { out: Target; stats: Stats } {
		const { f, r, layout } = discPlan(radius, ca);
		const levels = Math.round(Math.log2(f));
		let src = this.source!;
		let w = this.w;
		let h = this.h;
		for (let k = 0; k < levels; k++) {
			w = Math.ceil(w / 2);
			h = Math.ceil(h / 2);
			const t = this.target(`pyr${k}`, w, h);
			this.pass('PYRAMID', t, { src }, { boost, scale: 2, stride: 1 }, ['scale', 'stride']);
			src = t.tex;
		}
		const quad = this.target('quad', w, h);
		this.pass('PYRAMID', quad, { src }, { boost, scale: 1, stride: 1 }, ['scale', 'stride']);
		const block = this.target('block', w, h);
		this.pass('PYRAMID', block, { src: quad.tex }, { boost, scale: 1, stride: 2 }, ['scale', 'stride']);

		const n = layout.taps.length;
		const weights = discWeights(layout, r, ca);
		const data = new Float32Array(n * 8);
		layout.taps.forEach((t, k) => {
			data.set([t.x, t.y, t.block ? 1 : 0, 0], 4 * k);
			data.set([weights[3 * k], weights[3 * k + 1], weights[3 * k + 2], 0], 4 * (n + k));
		});
		const gl = this.gl;
		gl.bindTexture(gl.TEXTURE_2D, this.tapsTex);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, 2, 0, gl.RGBA, gl.FLOAT, data);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

		const gathered = this.target('gather', w, h);
		this.pass('GATHER', gathered, { quad: quad.tex, block: block.tex, taps: this.tapsTex }, { boost, count: n }, ['count']);
		const out = this.target('rackOut', this.w, this.h);
		this.pass('UPSAMPLE', out, { src: gathered.tex }, { scale: f });
		return { out, stats: { f, levelRadius: r, taps: n, blocks: layout.blocks, quads: layout.quads } };
	}

	private kawase(radius: number): Target {
		const { levels, offset } = kawasePlan(radius);
		const sizes: [number, number][] = [[this.w, this.h]];
		let src = this.source!;
		for (let k = 1; k <= levels; k++) {
			const [pw, ph] = sizes[k - 1];
			sizes.push([Math.max(1, Math.floor(pw / 2)), Math.max(1, Math.floor(ph / 2))]);
			const t = this.target(`kd${k}`, ...sizes[k]);
			this.pass('KAWASE_DOWN', t, { src }, { offset });
			src = t.tex;
		}
		let out: Target | null = null;
		for (let k = levels - 1; k >= 0; k--) {
			const t = this.target(k === 0 ? 'kawaseOut' : `ku${k}`, ...sizes[k]);
			this.pass('KAWASE_UP', t, { src }, { offset, ratio: [sizes[k + 1][0] / sizes[k][0], sizes[k + 1][1] / sizes[k][1]] });
			src = t.tex;
			out = t;
		}
		return out!;
	}

	render(p: Params): Stats | null {
		if (!this.source) return null;
		const gl = this.gl;
		const blurred = p.radius >= 0.5;
		const needs = new Set([p.left, p.split < this.w ? p.right : p.left]);
		let rackTex = this.source;
		let kawaseTex = this.source;
		let stats: Stats | null = null;

		if (this.query && this.timer) {
			const ready = gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE);
			const disjoint = gl.getParameter(this.timer.GPU_DISJOINT_EXT);
			if (ready) {
				if (!disjoint) this.lastGpuMs = gl.getQueryParameter(this.query, gl.QUERY_RESULT) / 1e6;
				gl.deleteQuery(this.query);
				this.query = null;
			}
		}
		if (blurred && needs.has('rack')) {
			const timing = this.timer && !this.query;
			if (timing) {
				this.query = gl.createQuery();
				gl.beginQuery(this.timer.TIME_ELAPSED_EXT, this.query!);
			}
			const r = this.rack(p.radius, p.ca, p.boost);
			if (timing) gl.endQuery(this.timer.TIME_ELAPSED_EXT);
			rackTex = r.out.tex;
			stats = { ...r.stats, gpuMs: this.lastGpuMs };
		}
		if (blurred && needs.has('kawase')) kawaseTex = this.kawase(p.radius).tex;
		const pick = (m: Mode) => (m === 'rack' ? rackTex : m === 'kawase' ? kawaseTex : this.source!);
		this.pass('COMPOSITE', null, { a: pick(p.left), b: pick(p.right) }, { split: p.split, line: p.split < this.w ? 1.5 : 0 });
		return stats;
	}

	dispose() {
		const gl = this.gl;
		for (const t of this.targets.values()) {
			gl.deleteTexture(t.tex);
			gl.deleteFramebuffer(t.fb);
		}
		this.targets.clear();
		gl.getExtension('WEBGL_lose_context')?.loseContext();
	}
}
