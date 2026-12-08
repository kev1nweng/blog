/**
 * WebGL2 renderer for the fluid-window demo: an unscaled wallpaper, a scaled icon layer (both with a
 * pre-blurred copy and a dim), and each flying window as a strip of rows whose rectangles come from
 * their own springs. A window's icon is drawn in the same strip: a square anchored at the strip's
 * top, its last row repeated below, under the app at the window's alpha.
 */

const VS_QUAD = `#version 300 es
in vec2 aPos;
uniform float uScale;
out vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos * uScale, 0.0, 1.0);
}`;

const FS_QUAD = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uSharp;
uniform sampler2D uBlur;
uniform float uBlurAmt;
uniform float uDim;
out vec4 o;
void main() {
  vec4 c = mix(texture(uSharp, vUv), texture(uBlur, vUv), uBlurAmt);
  o = vec4(c.rgb * (1.0 - uDim), c.a);
}`;

const VS_MESH = `#version 300 es
in vec2 aPos;
in vec2 aUv;
in float aAspect;
uniform vec2 uRes;
out vec2 vUv;
out float vAspect;
void main() {
  vUv = aUv;
  vAspect = aAspect;
  gl_Position = vec4(aPos.x / uRes.x * 2.0 - 1.0, 1.0 - aPos.y / uRes.y * 2.0, 0.0, 1.0);
}`;

const FS_MESH = `#version 300 es
precision highp float;
in vec2 vUv;
in float vAspect;
uniform sampler2D uApp;
uniform sampler2D uIcon;
uniform float uAlpha;
uniform float uRadius;
uniform float uShape;
out vec4 o;
void main() {
  // Pixels per unit of uv: the strip is close to affine locally, so this is the row's size in px.
  vec2 px = 1.0 / max(fwidth(vUv), vec2(1e-5));
  vec2 d = min(vUv, 1.0 - vUv) * px;
  // Corners morph from the icon's circle (uShape 0: n = 2, no stretch) to the screen's squircle
  // (uShape 1: the phone's superellipse, n = 5 stretched 1.5x).
  float n = mix(2.0, 5.0, uShape);
  float r = min(uRadius * mix(1.0, 1.5, uShape), 0.5 * min(px.x, px.y));
  vec2 q = max(vec2(r) - d, 0.0) / max(r, 1e-3);
  float corner = (pow(pow(q.x, n) + pow(q.y, n), 1.0 / n) - 1.0) * r;
  float mask = clamp(0.5 - corner, 0.0, 1.0) * clamp(min(d.x, d.y) + 0.5, 0.0, 1.0);
  vec4 app = texture(uApp, vUv);
  vec4 icon = texture(uIcon, vec2(vUv.x, min(vUv.y * vAspect, 1.0)));
  vec3 c = mix(icon.rgb, app.rgb, uAlpha);
  o = vec4(c * mask, mask);
}`;

function compile(gl: WebGL2RenderingContext, vs: string, fs: string) {
	const p = gl.createProgram()!;
	for (const [type, src] of [
		[gl.VERTEX_SHADER, vs],
		[gl.FRAGMENT_SHADER, fs],
	] as const) {
		const s = gl.createShader(type)!;
		gl.shaderSource(s, src);
		gl.compileShader(s);
		if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
		gl.attachShader(p, s);
	}
	gl.linkProgram(p);
	if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
	return p;
}

export interface MeshRow {
	/** Left / right edge and y of the row, in CSS px. */
	x0: number;
	x1: number;
	y: number;
	/** v of the row in the window's texture. */
	v: number;
	/** Height / width of this row's window rectangle (places the icon's square). */
	aspect: number;
}

export class GenieGL {
	private gl: WebGL2RenderingContext;
	private quad: WebGLProgram;
	private mesh: WebGLProgram;
	private quadBuf: WebGLBuffer;
	private meshBuf: WebGLBuffer;
	private vaoQuad: WebGLVertexArrayObject;
	private vaoMesh: WebGLVertexArrayObject;
	private textures = new Map<string, WebGLTexture>();
	width = 1;
	height = 1;

	constructor(private canvas: HTMLCanvasElement) {
		const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: true, alpha: false });
		if (!gl) throw new Error('WebGL2 unavailable');
		this.gl = gl;
		this.quad = compile(gl, VS_QUAD, FS_QUAD);
		this.mesh = compile(gl, VS_MESH, FS_MESH);

		this.vaoQuad = gl.createVertexArray()!;
		gl.bindVertexArray(this.vaoQuad);
		this.quadBuf = gl.createBuffer()!;
		gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
		const qa = gl.getAttribLocation(this.quad, 'aPos');
		gl.enableVertexAttribArray(qa);
		gl.vertexAttribPointer(qa, 2, gl.FLOAT, false, 0, 0);

		this.vaoMesh = gl.createVertexArray()!;
		gl.bindVertexArray(this.vaoMesh);
		this.meshBuf = gl.createBuffer()!;
		gl.bindBuffer(gl.ARRAY_BUFFER, this.meshBuf);
		const stride = 5 * 4;
		const attrs: [string, number, number][] = [
			['aPos', 2, 0],
			['aUv', 2, 8],
			['aAspect', 1, 16],
		];
		for (const [name, size, off] of attrs) {
			const loc = gl.getAttribLocation(this.mesh, name);
			gl.enableVertexAttribArray(loc);
			gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off);
		}
		gl.bindVertexArray(null);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	}

	resize(cssW: number, cssH: number, dpr: number) {
		this.width = cssW;
		this.height = cssH;
		this.canvas.width = Math.round(cssW * dpr);
		this.canvas.height = Math.round(cssH * dpr);
		this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
	}

	/** Upload (or replace) a texture from a canvas. */
	texture(key: string, source: TexImageSource) {
		const gl = this.gl;
		let t = this.textures.get(key);
		if (!t) {
			t = gl.createTexture()!;
			this.textures.set(key, t);
		}
		gl.bindTexture(gl.TEXTURE_2D, t);
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	}

	has(key: string) {
		return this.textures.has(key);
	}

	clear() {
		const gl = this.gl;
		gl.clearColor(0, 0, 0, 1);
		gl.clear(gl.COLOR_BUFFER_BIT);
	}

	/** A full-screen layer scaled about the centre, mixing its sharp and blurred copies. */
	layer(sharp: string, blur: string, scale: number, blurAmt: number, dim: number) {
		const gl = this.gl;
		gl.useProgram(this.quad);
		gl.bindVertexArray(this.vaoQuad);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, this.textures.get(sharp)!);
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, this.textures.get(blur)!);
		gl.uniform1i(gl.getUniformLocation(this.quad, 'uSharp'), 0);
		gl.uniform1i(gl.getUniformLocation(this.quad, 'uBlur'), 1);
		gl.uniform1f(gl.getUniformLocation(this.quad, 'uScale'), scale);
		gl.uniform1f(gl.getUniformLocation(this.quad, 'uBlurAmt'), blurAmt);
		gl.uniform1f(gl.getUniformLocation(this.quad, 'uDim'), dim);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	}

	/** One window as a strip through its rows (top to bottom). */
	window(rows: MeshRow[], app: string, icon: string, alpha: number, radius: number, shape = 1) {
		const gl = this.gl;
		const data = new Float32Array(rows.length * 2 * 5);
		rows.forEach((r, i) => {
			data.set([r.x0, r.y, 0, r.v, r.aspect, r.x1, r.y, 1, r.v, r.aspect], i * 10);
		});
		gl.useProgram(this.mesh);
		gl.bindVertexArray(this.vaoMesh);
		gl.bindBuffer(gl.ARRAY_BUFFER, this.meshBuf);
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, this.textures.get(app)!);
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, this.textures.get(icon)!);
		gl.uniform1i(gl.getUniformLocation(this.mesh, 'uApp'), 0);
		gl.uniform1i(gl.getUniformLocation(this.mesh, 'uIcon'), 1);
		gl.uniform2f(gl.getUniformLocation(this.mesh, 'uRes'), this.width, this.height);
		gl.uniform1f(gl.getUniformLocation(this.mesh, 'uAlpha'), alpha);
		gl.uniform1f(gl.getUniformLocation(this.mesh, 'uRadius'), radius * (this.canvas.width / this.width));
		gl.uniform1f(gl.getUniformLocation(this.mesh, 'uShape'), shape);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, rows.length * 2);
	}

	dispose() {
		this.gl.getExtension('WEBGL_lose_context')?.loseContext();
	}
}
