/*
 * O mínimo de WebGL2 que a lente das imagens e o retrato dividem: um triângulo que cobre o quadro, e um desenho por
 * efeito. A cena do fundo tem o motor dela, em `components/field/`.
 */

/** `v` vai de 0 a 1, com o zero em cima e à esquerda, como na página. */
const FRAME = `#version 300 es
out vec2 v;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  v = vec2(corner.x, 1.0 - corner.y);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
in vec2 v;
out vec4 color;
`;

/** De quanto em quanto tempo se pergunta se o desenho ficou pronto, em milissegundos. */
const ASK = 40;

export type Brush = Awaited<ReturnType<typeof makeBrush>>;

/** Monta um desenho sem travar a página: o navegador compila à parte, e só se mexe nele depois de pronto. */
export async function makeBrush(gl: WebGL2RenderingContext, fragment: string) {
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, FRAME],
    [gl.FRAGMENT_SHADER, HEAD + fragment],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  while (parallel && !gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) await new Promise((done) => setTimeout(done, ASK));
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "contexto perdido");

  const places = new Map<string, WebGLUniformLocation | null>();
  return {
    use: () => gl.useProgram(program),
    at(name: string) {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
      return places.get(name)!;
    },
    draw: () => gl.drawArrays(gl.TRIANGLES, 0, 3),
  };
}

/**
 * Uma imagem da página, decodificada e, se for o caso, reduzida fora da linha principal: a rolagem não espera por ela.
 * Pedida como imagem, e não com `fetch`, ela vem no formato que este navegador sabe ler, e a que já está na página não
 * é baixada de novo.
 */
export async function loadPicture(src: string, options?: ImageBitmapOptions) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return createImageBitmap(image, options);
}

/** A mesma imagem, como textura. */
export async function loadTexture(gl: WebGL2RenderingContext, src: string) {
  const image = await loadPicture(src);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  image.close();
  return texture;
}

/** O endereço da versão da imagem com pelo menos `width` pixels de largura, ou da maior que houver. */
export function sourceOf(image: HTMLImageElement, width: number) {
  const options = image.srcset
    .split(",")
    .map((option) => option.trim().split(/\s+/))
    .map(([src = "", size = "0"]) => ({ src, width: Number.parseInt(size, 10) }))
    .sort((a, b) => a.width - b.width);
  return (options.find((option) => option.width >= width) ?? options.at(-1))?.src || image.currentSrc || image.src;
}

/** A tela não passa de dois pontos por pixel: acima disso ninguém vê, e a placa paga. */
export const sharpness = () => Math.min(devicePixelRatio, 2);

/** Ajusta o tamanho do desenho ao da moldura. Devolve a escala usada. */
export function fitCanvas(gl: WebGL2RenderingContext, width: number, height: number) {
  const scale = sharpness();
  const [w, h] = [Math.max(Math.round(width * scale), 1), Math.max(Math.round(height * scale), 1)];
  if (gl.canvas.width !== w || gl.canvas.height !== h) [gl.canvas.width, gl.canvas.height] = [w, h];
  gl.viewport(0, 0, w, h);
  return scale;
}
