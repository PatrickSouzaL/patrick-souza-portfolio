/**
 * Pedra vulcânica: quase preta, com brilho de vidro. Cada pino é uma barra de carga, e o verde só acende quando ela
 * passa do limiar, como em um painel de monitoramento. Em repouso o campo ondula, e o cume cruza o limiar aos poucos.
 */
export const vertexShader = /* glsl */ `#version 300 es
precision highp float;

layout(location = 0) in vec3 position;
layout(location = 1) in vec3 normal;
layout(location = 2) in vec2 uv;
layout(location = 3) in vec2 aCell;
layout(location = 4) in vec3 aSeed;
layout(location = 5) in vec2 aShape;
layout(location = 6) in float aLoad;
/** Inclinação deixada pelo ponteiro, no chão do campo. */
layout(location = 7) in vec2 aLean;

uniform mat4 uView;
/** Posição da onda automática e o sentido dela: -1 é a ponta esquerda do campo, 1 é a direita. */
uniform float uWave;
uniform vec2 uAcross;
uniform float uTime;
uniform float uPlan;
/** 1 deixa o cume aceso em repouso. Em 0, ele espera uma carga: um toque ou um pulso. */
uniform float uRest;

out vec3 vWorld;
out vec3 vNormal2;
out vec2 vUv2;
out float vTop;
out float vRise;
out float vGlow;
out float vSeed;
out float vFade;

const float FILL = 0.84;
const float LIMIT = 0.7;

void main() {
  float hill = aShape.x;
  float fade = aShape.y;

  // Duas ondas longas que se cruzam: o campo respira sem repetir o desenho.
  float swell = sin(aCell.x * 0.085 + uTime * 0.46 + sin(aCell.y * 0.06 - uTime * 0.21) * 1.4)
              * sin(aCell.y * 0.11 - uTime * 0.33 + aCell.x * 0.03);
  float height = 1.0 + hill * 20.0 + aSeed.x * 0.9 + swell * (0.35 + hill * 3.4);
  height = mix(height, 1.0 + aSeed.x * 0.5, uPlan * 0.92);

  // Cada pino responde com uma intensidade própria: o pico parece carga, não uma bolha lisa.
  float load = aLoad * (0.68 + aSeed.x * 0.64);
  height += load * 11.0;

  // Como testes no CI: a frente passa, parte dos pinos acende com um atraso só seu, e cada um se apaga devagar.
  float behind = uWave - dot(aCell, uAcross) - aSeed.x * 0.16;
  float passed = smoothstep(0.0, 0.05, behind) * exp(-max(behind, 0.0) * 4.0);
  passed *= smoothstep(0.34, 0.8, fract(aSeed.x * 17.0 + aSeed.y * 5.0));
  height += passed * 1.5 * (1.0 - uPlan);
  // Na borda, o pino encolhe até o chão e a cor vai junto: a malha acaba sem linha de corte.
  height = max(height * fade, 0.02);

  vec3 local = position;
  local.xz *= FILL;
  local.y *= height;
  local.xz += aCell + aLean * position.y * (0.7 + min(height, 16.0) * 0.42);

  vTop = step(0.5, normal.y);
  vec3 tilted = normal + vTop * (vec3(aSeed.y, 0.0, aSeed.z) * 0.1 + vec3(aLean.x, 0.0, aLean.y));

  float summit = hill * (1.0 - uPlan) * max(uRest, min(load * 3.0, 1.0));
  float level = summit * 0.8 + load * 0.9;
  // Em repouso só o cume chega perto do limiar: a ondulação acende uns poucos pinos e apaga de novo.
  float crest = summit * (0.86 + aSeed.x * 0.36 + swell * 0.26);

  vWorld = local;
  vNormal2 = normalize(tilted);
  vUv2 = uv;
  vRise = position.y * height;
  vGlow = max(smoothstep(LIMIT, LIMIT + 0.5, level), smoothstep(LIMIT - 0.04, LIMIT + 0.16, crest) * 0.85) * fade;
  vGlow = max(vGlow, passed * 0.66 * fade * (1.0 - uPlan));
  vSeed = aSeed.x;
  vFade = fade;

  gl_Position = uView * vec4(local, 1.0);
}
`;

export const fragmentShader = /* glsl */ `#version 300 es
precision highp float;

uniform vec3 uEye;
uniform vec3 uInk;
uniform vec3 uStone;
uniform vec3 uNight;
uniform vec3 uPhosphor;
uniform vec2 uFog;
uniform float uPlan;

in vec3 vWorld;
in vec3 vNormal2;
in vec2 vUv2;
in float vTop;
in float vRise;
in float vGlow;
in float vSeed;
in float vFade;

out vec4 pixel;

float dither(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5;
}

vec3 toScreen(vec3 color) {
  return mix(color * 12.92, pow(max(color, 0.0), vec3(1.0 / 2.4)) * 1.055 - 0.055, step(0.0031308, color));
}

void main() {
  vec3 normal = normalize(vNormal2);
  vec3 view = normalize(uEye - vWorld);
  vec3 mirror = reflect(-view, normal);

  // Dois painéis de luz fora de quadro: um longo ao fundo, outro estreito à direita.
  float back = smoothstep(0.1, 0.62, mirror.y) * smoothstep(-0.1, -0.85, mirror.z);
  float side = smoothstep(0.55, 0.98, dot(mirror, normalize(vec3(0.82, 0.36, 0.42))));
  float fresnel = pow(1.0 - max(dot(normal, view), 0.0), 4.0);

  float occlusion = mix(smoothstep(-1.0, 9.0, vRise), 1.0, vTop);
  vec3 color = uStone * (0.35 + 0.65 * occlusion);
  color += uInk * (back * 0.12 + side * 0.24 + fresnel * 0.12) * (0.55 + vSeed * 0.75) * occlusion;
  color += uInk * vTop * smoothstep(3.0, 19.0, vRise) * 0.07;

  // Aresta acesa no topo; ao longe ela vira um tom médio, para não cintilar.
  vec2 border = abs(vUv2 - 0.5) * 2.0;
  float edge = max(border.x, border.y);
  float width = fwidth(edge);
  float rim = smoothstep(0.72 - width, 0.72 + width, edge);
  rim = mix(rim, 0.42, smoothstep(0.25, 0.9, width));
  float top = vTop * (0.16 + rim * 0.95);
  float fall = (1.0 - vTop) * pow(clamp(vUv2.y, 0.0, 1.0), 7.0) * 0.55;
  color *= 1.0 - vGlow * 0.55;
  color += uPhosphor * pow(vGlow, 1.25) * (top + fall);

  float depth = distance(uEye, vWorld);
  float fog = smoothstep(uFog.x, uFog.y, depth) * (1.0 - uPlan * 0.85);
  color = mix(uNight, color, vFade * (1.0 - fog));

  pixel = vec4(toScreen(color) + dither(gl_FragCoord.xy) / 255.0, 1.0);
}
`;
