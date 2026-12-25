import { cloudPlaneShader, GATES, HUBS, type Kind, kinds, LANE, STRANDS, TICKS, TRAIL } from "./formations";

const float = (value: number) => value.toFixed(4);

/** O fundo da página, em toda a cena: quase preto, com uma luz fraca na temperatura da seção. */
const ground = /* glsl */ `
uniform vec2 uSize;
uniform vec3 uTint;
/** Centro da luz na tela, raio e força. */
uniform vec4 uGlow;

vec3 ground(vec2 at) {
  vec2 uv = at / uSize;
  vec2 away = (uv - uGlow.xy) * vec2(uSize.x / uSize.y, 1.0);
  float light = exp(-dot(away, away) / (uGlow.z * uGlow.z)) * uGlow.w;
  return vec3(0.0245, 0.0325, 0.0285) + uTint * light;
}
`;

/** O lugar de cada pino em cada formação. Tudo o que se mexe é conta daqui: o navegador só diz as horas e o que foi tocado. */
const forms: Record<Kind, string> = {
  terrain: /* glsl */ `
/**
 * Trilhas de rede sobre o terreno: a cada tantas fileiras passa um cabo, e nele corre um pacote. O rastro acende os
 * pinos por onde ele passou, e por isso sobe e desce a encosta com eles.
 */
float lane(float along, float across, float every, float offset) {
  float row = floor((across + offset) / every);
  float on = 1.0 - step(0.5, abs(across + offset - (row + 0.5) * every + 0.5 * mod(every, 2.0)));
  vec4 dice = hash4(uint(int(row) + 64) * 31u + uint(every));
  float way = dice.x > 0.5 ? 1.0 : -1.0;
  float head = fract(uTime * (0.035 + dice.y * 0.05) + dice.z) * 260.0 - 130.0;
  float behind = head - along * way;
  return on * step(0.0, behind) * exp(-behind / 7.0) * 0.95;
}

/** x: chegada, de 0 a 1. y: lançamento. z: cume aceso em repouso. w: quanto o campo está assentado. */
Pin terrain(vec4 a, vec4 b, vec4 seed) {
  vec4 knob = uKnob[0];
  vec2 cell = a.xy;
  float hill = a.z;
  float fade = a.w;
  vec2 wave = texelFetch(uWaves, ivec2(cell) + uHalf, 0).rg;

  // A chegada: a frente passa da esquerda para a direita, cada pino sobe, passa um pouco do ponto e assenta.
  float born = clamp((knob.x * 1.62 - (b.w * 0.5 + 0.5)) * 2.6 - seed.x * 0.3, 0.0, 1.0);
  float rise = 1.0 - pow(1.0 - born, 3.0) + sin(born * PI) * 0.42;

  // Duas ondas longas que se cruzam: o campo respira sem repetir o desenho.
  float swell = sin(cell.x * 0.085 + uTime * 0.5 + sin(cell.y * 0.06 - uTime * 0.23) * 1.4) * sin(cell.y * 0.11 - uTime * 0.36 + cell.x * 0.03);
  float height = 1.0 + hill * 25.0 + b.x * 0.9 + swell * (0.45 + hill * 3.6);

  vec2 gap = cell - uTouch.xy;
  float near = exp(-dot(gap, gap) / 70.0) * uTouch.z;
  height += wave.r * 12.0 * (0.72 + b.x * 0.56) + near * (5.5 + b.x * 7.0);
  height = max(height * fade * rise, 0.02);

  // Como testes no CI: a onda passa e cada pino acende com um atraso só seu.
  float passed = smoothstep(seed.y * 0.7, seed.y * 0.7 + 0.14, wave.g);
  float front = smoothstep(0.03, 0.6, abs(wave.r)) * passed;
  float crest = hill * fade * knob.z * (0.9 + b.x * 0.36 + swell * 0.26);
  float lit = max(passed * (0.2 + 0.16 * seed.z + front * 0.85), smoothstep(0.62, 0.86, crest) * 0.72);
  lit = max(lit, near * (0.12 + 0.85 * step(0.55, seed.z)));
  lit = max(lit, sin(born * PI) * 0.8);
  lit = max(lit, (lane(cell.x, cell.y, 9.0, 3.0) + lane(cell.y, cell.x, 14.0, 8.0) * 0.8) * fade * born);

  Pin pin;
  pin.at = vec3(cell.x, height * 0.5, cell.y);
  pin.size = vec3(0.84, height, 0.84);
  pin.yaw = 0.0;
  pin.roll = wave.r * (seed.z - 0.5) * 0.7;

  // O lançamento: os pinos do cume se soltam e sobem, um atrás do outro.
  float core = exp(-dot(gap, gap) / 34.0) * step(0.001, knob.y);
  float go = clamp(knob.y * 1.5 - (1.0 - core) * 0.9 - seed.x * 0.22, 0.0, 1.0) * step(0.12, core);
  pin.at.y += go * go * 150.0;
  pin.at.xz += normalize(gap + 0.01) * go * (seed.z - 0.2) * 7.0;
  pin.size = mix(pin.size, vec3(0.9, 1.0 + go * 7.0, 0.9), smoothstep(0.0, 0.3, go));
  lit = max(lit, go * 1.2 * (1.0 - smoothstep(0.85, 1.0, go)));

  pin.lit = lit;
  pin.warn = 0.0;
  pin.shade = 0.72 + b.x * 0.5;
  pin.fade = fade * min(born * 3.0, 1.0) * (1.0 - smoothstep(0.8, 1.0, go));
  return pin;
}
`,
  strata: /* glsl */ `
/** x, y, z: quanto cada projeto está em foco. w: posição da varredura. */
Pin strata(vec4 a, vec4 b, vec4 seed) {
  vec4 knob = uKnob[1];
  float focus = b.w < 0.5 ? knob.x : b.w < 1.5 ? knob.y : knob.z;
  float ripple = sin(a.x * 0.11 - uTime * 1.3 + a.y * 1.9) * sin(a.z * 0.13 + uTime * 0.7);
  float height = 0.35 + a.w * (2.0 + focus * 4.6) + max(ripple, 0.0) * 0.7;
  float trail = fract(knob.w + b.w * 0.33 - b.y);

  Pin pin;
  pin.at = vec3(a.x, a.y * 18.0 + sin(uTime * 0.6 + a.y * 2.0) * 0.9 + ripple * 0.8 + height * 0.5, a.z);
  pin.size = vec3(b.x, height, b.x);
  pin.yaw = 0.0;
  pin.roll = 0.0;
  pin.lit = focus * step(0.2, a.w) * (0.1 + 0.16 * a.w + 0.85 * exp(-trail * 9.0)) + (1.0 - focus) * exp(-trail * 26.0) * 0.42;
  pin.warn = 0.0;
  pin.shade = 0.55 + focus * 0.35 + seed.x * 0.3;
  pin.fade = b.z;
  return pin;
}
`,
  dial: /* glsl */ `
/** x: nota, de 0 a 1. y: fluxo de fatos. z: clarão ao recalcular. w: abertura do anel. */
Pin dial(vec4 a, vec4 b, vec4 seed) {
  vec4 knob = uKnob[2];
  Pin pin;
  pin.warn = 0.0;
  if (a.w < 0.5) {
    float share = (a.x + 0.5) / ${float(TICKS)};
    float angle = PI * 0.5 - share * TURN;
    float breath = sin(a.z * 0.2 - uTime * 1.5 + share * TURN * 3.0);
    float radius = a.y + breath * 0.7 + knob.w * 5.0 + knob.z * 2.2 * seed.x;
    float on = 1.0 - smoothstep(knob.x - 0.004, knob.x + 0.004, share);
    float run = fract(uTime * 0.16 - a.z / 30.0 + share * 2.0);
    // Como mostrador ele é raso, para não se torcer no canto da tela, e o aceso se separa do apagado em um relance.
    float deep = mix(1.0, 0.36, uGauge);
    pin.at = vec3(cos(angle) * radius, sin(angle) * radius, a.z * (1.0 + knob.w * 0.5) * deep);
    pin.size = vec3(b.x, b.y, b.z * deep);
    pin.yaw = 0.0;
    pin.roll = angle;
    pin.lit = on * (0.13 + 0.1 * seed.y + 0.42 * uGauge + 0.72 * exp(-run * 6.0) + knob.z * 0.5);
    // O pedaço da nota apontado na página salta para fora do anel.
    float mark = uArc.z * step(uArc.x, share) * step(share, uArc.y);
    pin.at.xy *= 1.0 + mark * 0.2;
    pin.lit = max(pin.lit * (1.0 - uArc.z * 0.55), mark * 0.95);
    pin.warn = mark * uArc.w;
    pin.shade = 0.6 + seed.x * 0.5;
    pin.fade = 1.0;
    return pin;
  }
  float t = fract(b.w + knob.y);
  float fall = t * t;
  float angle = a.x * TURN + t * 4.0;
  float radius = mix(34.0 + a.y * 46.0, 3.0 + a.z * 11.0, smoothstep(0.0, 0.85, t));
  pin.at = vec3(cos(angle) * radius, sin(angle) * radius, mix(78.0, -34.0, fall));
  pin.size = vec3(b.x, b.y, b.z * (1.0 + fall * 6.0));
  pin.yaw = 0.0;
  pin.roll = angle;
  pin.lit = smoothstep(0.35, 0.8, t) * step(0.35, b.w) * 0.8;
  pin.shade = 0.9;
  pin.fade = smoothstep(0.0, 0.2, t) * (1.0 - smoothstep(0.86, 1.0, t));
  return pin;
}
`,
  gates: /* glsl */ `
/** x: distância andada pela fila. y: afastamento entre os portões. z: força da recusa. w: portão que recusou. O clarão de cada portão vem em uPassed. */
Pin gates(vec4 a, vec4 b, vec4 seed) {
  vec4 knob = uKnob[3];
  Pin pin;
  pin.yaw = 0.0;
  pin.roll = 0.0;
  pin.warn = 0.0;
  if (a.w < 0.5) {
    int gate = int(b.w);
    float pulse = uPassed[gate];
    float refuse = abs(b.w - knob.w) < 0.5 ? knob.z : 0.0;
    float run = fract((a.y + a.z) * 0.02 + uTime * 0.22 + b.w * 0.25);
    pin.at = a.xyz * (1.0 + vec3(0.0, 0.09, 0.09) * pulse * pulse);
    pin.at.x += GATE[gate] * (knob.y - 1.0) + refuse * sin(uTime * 46.0 + a.y) * 0.7;
    pin.size = vec3(0.94);
    pin.lit = max(pulse, exp(-run * 9.0) * 0.5) * (1.0 - refuse);
    pin.warn = refuse;
    pin.shade = 0.8 + seed.x * 0.35;
    pin.fade = 1.0;
    return pin;
  }
  if (a.w > 5.0) {
    float x = mod(a.x + knob.x * 0.4 + LANE, LANE * 2.0) - LANE;
    pin.at = vec3(x * knob.y, a.y, a.z);
    pin.size = vec3(2.2, 0.22, 0.22);
    pin.lit = step(0.9, seed.x) * 0.6;
    pin.shade = 0.5;
    pin.fade = smoothstep(LANE, LANE * 0.7, abs(x));
    return pin;
  }
  float x = mod(a.x + knob.x + LANE, LANE * 2.0) - LANE;
  vec4 beyond = step(GATE, vec4(x));
  float passed = dot(beyond, vec4(1.0));
  vec4 near = exp(-pow((vec4(x) - GATE) / 6.0, vec4(2.0)));
  float gate = max(max(near.x, near.y), max(near.z, near.w));
  float hit = dot(near, uPassed);
  float refuse = dot(near, vec4(equal(ivec4(0, 1, 2, 3), ivec4(int(knob.w))))) * knob.z;
  // Entre dois portões o lote anda solto; ao passar por um, ele se fecha e é conferido.
  float loose = mix(1.32, 0.94, gate) + sin(uTime * 1.4 + b.w * 2.0) * 0.05 + hit * 0.25 + refuse * 1.9;
  float turn = sin(uTime * 0.7 + b.w * 1.7) * 0.5 * (1.0 - gate) + refuse * 1.3;
  vec2 spun = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * b.xz * loose;
  pin.at = vec3(x * knob.y + spun.x, a.y + b.y * loose + sin(uTime * 0.9 + b.w) * 0.7, a.z + spun.y);
  pin.size = vec3(1.06);
  pin.yaw = -turn;
  pin.lit = max(max(gate * 0.9, hit * 1.2), passed > 3.5 ? 0.62 : step(passed / 4.0 * 0.5, 1.0) * passed * 0.05) * (1.0 - refuse);
  pin.warn = refuse;
  pin.shade = 0.75 + seed.x * 0.4;
  pin.fade = smoothstep(LANE, LANE * 0.8, abs(x));
  return pin;
}
`,
  platter: /* glsl */ `
/** x: giro do prato. y: ângulo da varredura. z: busca do braço. w: força da varredura. */
Pin platter(vec4 a, vec4 b, vec4 seed) {
  vec4 knob = uKnob[4];
  Pin pin;
  pin.roll = 0.0;
  pin.warn = 0.0;
  if (a.w > 0.5 && a.w < 1.5) {
    float reach = mix(0.16, 0.5, knob.z);
    vec2 way = vec2(-cos(reach), -sin(reach));
    vec2 side = vec2(-way.y, way.x);
    vec2 at = vec2(62.0, 26.0) + way * a.x * 58.0 + side * a.y;
    pin.at = vec3(at.x, a.z, at.y);
    pin.size = b.xyz * 1.25;
    pin.yaw = reach;
    pin.lit = smoothstep(0.93, 1.0, a.x) * (0.5 + knob.w * 0.6);
    pin.shade = 1.15;
    pin.fade = 1.0;
    return pin;
  }
  float loose = step(5.0, a.w);
  float angle = a.y + knob.x * mix(1.0, 0.35, loose);
  float behind = fract((knob.y - angle) / TURN);
  float beam = exp(-behind * 9.0) * knob.w;
  float edge = exp(-behind * 70.0) * knob.w;
  float height = b.y + beam * 1.4 * step(0.6, b.y) + edge * 1.6;
  pin.at = vec3(cos(angle) * a.x, a.z + height * 0.5, sin(angle) * a.x);
  pin.size = vec3(b.z, height, b.x);
  pin.yaw = -angle;
  pin.lit = max(beam * (0.25 + 0.75 * step(0.6, b.y)), edge * 1.1) + loose * step(0.86, seed.x) * 0.5;
  pin.shade = 0.55 + seed.x * 0.3 + step(0.6, b.y) * 0.4;
  pin.fade = 1.0;
  return pin;
}
`,
  cloud: /* glsl */ `
/** x: queda da zona, de 0 a 1. y: qual zona. z: tráfego. w: quanto os planos estão separados. */
Pin cloud(vec4 a, vec4 b, vec4 seed) {
  vec4 knob = uKnob[5];
  float zone = a.w == 1.0 || a.w == 3.0 ? 0.0 : a.w == 2.0 || a.w == 4.0 ? 1.0 : -1.0;
  float hit = zone >= 0.0 && abs(zone - knob.y) < 0.5 ? knob.x : 0.0;
  float drop = clamp(hit * 1.7 - seed.x * 0.7, 0.0, 1.0);
  float boost = zone >= 0.0 && hit == 0.0 ? knob.x : 0.0;

  Pin pin;
  pin.at = a.xyz;
  pin.size = vec3(b.x);
  pin.yaw = 0.0;
  pin.roll = 0.0;
  pin.warn = 0.0;
  pin.lit = 0.0;
  pin.shade = 0.62 + seed.x * 0.4;
  pin.fade = 1.0;

  if (a.w > 5.5) {
    // Quem chega da internet converge no portão de entrada.
    float t = fract(b.y + knob.z * 0.22);
    float pull = t * t * (3.0 - 2.0 * t);
    pin.at = mix(a.xyz, vec3(0.0, -1.0, 36.0), pull);
    pin.size = vec3(b.x) * (1.0 - t * 0.3);
    pin.lit = smoothstep(0.55, 0.95, t) * 0.9 + step(0.95, seed.y) * 0.4;
    pin.fade = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.95, 1.0, t));
    return pin;
  }
  if (a.w > 4.5) {
    float turn = uTime * 0.5;
    vec3 local = a.xyz - vec3(0.0, -1.0, 36.0);
    local.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * local.xz;
    pin.at = vec3(0.0, -1.0, 36.0) + local * (1.0 + 0.05 * sin(uTime * 3.0));
    pin.lit = 0.42 + 0.4 * step(0.6, seed.x);
    return pin;
  }
  if (b.y >= 0.0) {
    float p = fract(b.y - knob.z * (1.0 + boost * 0.6) + b.z);
    float head = smoothstep(0.8, 0.99, p);
    pin.lit = (head * 1.1 + smoothstep(0.35, 1.0, p) * 0.25 + boost * 0.3) * (1.0 - hit);
    pin.at.y += head * 0.8;
    pin.size *= 1.0 + head * 0.7;
  } else if (zone >= 0.0) {
    float blink = step(0.9, seed.y) * step(0.25, fract(uTime * (0.2 + seed.z * 0.5) + seed.w));
    pin.lit = (blink * (0.55 + boost * 0.4) + boost * 0.16) * (1.0 - drop);
  } else {
    pin.lit = exp(-fract((a.x + a.z) * 0.008 - uTime * 0.12) * 22.0) * 0.7;
  }
  // Vista explodida: a rede desce, as zonas ficam no meio e as máquinas sobem, cada uma no seu plano.
  pin.at.y += ${cloudPlaneShader("a.y", "a.z")} * knob.w;
  // A zona que sai do ar desaba e escurece; quando volta, faz o caminho inverso.
  pin.at.y -= drop * drop * 52.0;
  pin.at.xz += (seed.yz - 0.5) * drop * 20.0;
  pin.yaw = drop * (seed.x - 0.5) * 7.0;
  pin.roll = drop * (seed.w - 0.5) * 7.0;
  pin.warn = smoothstep(0.02, 0.14, hit) * (1.0 - smoothstep(0.1, 0.5, drop)) * step(0.72, seed.z);
  pin.shade *= 1.0 - drop * 0.6;
  pin.fade = 1.0 - smoothstep(0.55, 1.0, drop) * 0.9;
  return pin;
}
`,
  graph: /* glsl */ `
/** x: giro. y: força do destaque. z: tráfego. w: tombo, com a mão da pessoa. */
Pin graph(vec4 a, vec4 b, vec4 seed) {
  vec4 knob = uKnob[6];
  Pin pin;
  pin.warn = 0.0;
  pin.at = a.xyz;
  pin.size = vec3(b.x);
  pin.shade = 0.6 + seed.x * 0.4;
  pin.fade = 1.0;
  pin.lit = 0.0;
  float own = 0.0;
  if (a.w < -0.5) {
    pin.lit = step(0.93, seed.x) * 0.5;
    pin.at.xy += vec2(sin(uTime * 0.2 + seed.x * TURN), cos(uTime * 0.17 + seed.y * TURN)) * 2.0;
  } else {
    // Os cabos acompanham as duas pontas; quem está fora do filtro encolhe e some no fundo.
    vec4 move = b.y >= 0.0 ? mix(uNode[int(a.w)], uNode[int(b.z)], b.y) : uNode[int(a.w)];
    float here = b.y >= 0.0 ? min(uNode[int(a.w)].w, uNode[int(b.z)].w) : move.w;
    pin.at += move.xyz;
    pin.size *= mix(0.45, 1.0, here);
    pin.fade = here;
    bool from = ((uHot >> int(a.w)) & 1) == 1;
    bool to = ((uHot >> int(b.z)) & 1) == 1;
    float hot = from && to ? knob.y : 0.0;
    if (b.y >= 0.0) {
      float p = fract(b.y - knob.z * (0.7 + hot) + seed.w * 0.02 + a.w * 0.37);
      float head = smoothstep(0.86, 1.0, p);
      pin.lit = head * (0.5 + hot * 0.6) + hot * 0.42;
      pin.size *= 1.0 + head * 0.9 + hot * 0.35;
      pin.shade *= 0.8;
    } else {
      own = 1.0;
      pin.lit = hot * (0.45 + 0.5 * step(0.4, seed.y)) + (1.0 - hot) * step(0.93, seed.y) * 0.55;
      pin.size *= 1.0 + hot * 0.22;
    }
  }
  pin.at.y += sin(uTime * 0.5 + a.w * 1.3) * 1.1 * step(0.0, a.w);
  float turn = knob.x;
  pin.at.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * pin.at.xz;
  pin.at.yz = mat2(cos(knob.w), sin(knob.w), -sin(knob.w), cos(knob.w)) * pin.at.yz;
  pin.yaw = uTime * 0.2 * own + seed.x * 3.0;
  pin.roll = seed.y * 3.0;
  pin.hold = own;
  return pin;
}
`,
  cable: /* glsl */ `
/** O eixo do cabo: uma onda que sobe e desce de um nó para o outro, e em cada nó está no plano da página. */
vec3 spine(float u, float amp) {
  float turn = u / ${float(TRAIL.gap)} * PI;
  return vec3(u, -cos(turn) * amp, sin(turn) * amp * 1.2);
}

/** x: tráfego. y: quanto a linha do tempo tomou a tela. O resto vem em uTrail: frente acesa, câmera, nós e altura da onda. */
Pin cable(vec4 a, vec4 b, vec4 seed) {
  vec4 knob = uKnob[7];
  Pin pin;
  pin.warn = 0.0;
  pin.fade = 1.0;
  float amp = mix(26.0, uTrail.w, knob.y);
  float u = (a.x - 0.5) * ${float(TRAIL.tile)};
  u += ${float(TRAIL.tile)} * floor((uTrail.y - u) / ${float(TRAIL.tile)} + 0.5);
  vec3 centre = spine(u, amp);
  vec3 ahead = normalize(spine(u + 0.5, amp) - centre);
  vec3 side = normalize(cross(ahead, vec3(0.0, 0.0, 1.0)));
  vec3 up = cross(side, ahead);
  pin.yaw = -atan(ahead.z, ahead.x);
  pin.roll = atan(ahead.y, ahead.x);
  centre.x -= uTrail.y;
  if (a.w > 5.0) {
    float angle = a.y * TURN + uTime * 0.1 + u * 0.03;
    pin.at = centre + (side * cos(angle) + up * sin(angle)) * a.z;
    pin.size = vec3(b.x);
    pin.lit = step(0.9, seed.x) * 0.6;
    pin.shade = 0.5;
    return pin;
  }
  float strand = b.z;
  float core = step(LAST - 0.5, strand);
  // Cada marco é um nó: os fios se abrem em volta dele e a luz fica acesa depois que a frente passa.
  float mark = floor(u / ${float(TRAIL.gap)} + 0.5);
  float inside = step(-0.5, mark) * step(mark, uTrail.z - 0.5) * knob.y;
  float off = u - mark * ${float(TRAIL.gap)};
  float knot = exp(-off * off / 15.0) * inside;
  // Cinco fios trançados em volta de um miolo de luz: eles se afastam e se fecham ao longo do cabo.
  float around = strand / LAST * TURN + u * 0.12 + uTime * 0.12;
  float swell = 1.0 + 0.2 * sin(u * 0.144 - uTime * 1.3);
  float girth = mix(9.2, 4.6, knob.y) * swell + knot * 4.4;
  vec3 lane = (side * cos(around) + up * sin(around)) * girth * (1.0 - core);
  vec3 skin = (side * cos(a.z) + up * sin(a.z)) * mix(1.7, 2.5 + knot * 3.4, core) * mix(1.0, 0.72, knob.y);
  float p = fract(u * 0.0125 - knob.x * (0.55 + strand * 0.07) + strand * 0.37);
  float front = uTrail.x - u;
  float on = smoothstep(-1.6, 1.6, front);
  float edge = exp(-abs(front) * 0.24);
  // Quando a frente alcança o nó, ele se abre e assenta.
  float burst = knot * exp(-max(front, 0.0) * 0.1) * on;
  pin.at = centre + lane * (1.0 + burst * 0.7) + skin * (1.0 + smoothstep(0.93, 1.0, p) * 0.5 * on + edge * 0.5 + burst * 0.8);
  pin.size = vec3(b.y, b.x, b.x) * mix(1.0, 0.82, knob.y);
  pin.lit = on * (smoothstep(0.88, 1.0, p) * 1.05 + smoothstep(0.55, 1.0, p) * 0.28 + 0.05 + core * (0.3 + 0.2 * seed.y) + knot * 0.55);
  pin.lit = max(pin.lit, edge * 0.95);
  pin.shade = 0.55 + seed.x * 0.45;
  return pin;
}
`,
  portrait: /* glsl */ `
/** x: quanto a foto já desceu por cima, de 0 a 1. y, z, w: a lente que o ponteiro abre na foto, em x, y e força. */
Pin portrait(vec4 a, vec4 b, vec4 seed) {
  vec4 knob = uKnob[8];
  float light = a.z;
  float peek = (1.0 - smoothstep(6.0, 17.0, distance(a.xy, knob.yz))) * knob.w;
  float front = knob.x * 1.24 - 0.12 - b.y;
  float covered = smoothstep(-0.02, 0.06, front) * step(0.001, knob.x);
  float edge = exp(-abs(front) * 24.0) * step(0.001, knob.x) * step(knob.x, 0.999);
  float ripple = sin(a.x * 0.17 + uTime * 1.2) * sin(a.y * 0.14 - uTime * 0.8);
  // Debaixo da foto os pinos deitam; na lente, levantam de novo.
  float rise = (1.0 - covered) + peek * 1.25;
  float height = 0.6 + light * 9.0 * rise;

  Pin pin;
  pin.at = vec3(a.xy, height * 0.5 + (ripple * 0.9 + light * 5.0) * rise + edge * (4.0 + seed.x * 5.0));
  pin.size = vec3(vec2(b.x * mix(0.42, 0.93, smoothstep(0.03, 0.26, light))), height);
  pin.yaw = 0.0;
  pin.roll = 0.0;
  pin.warn = 0.0;
  pin.shade = 0.35 + light * 0.5;
  pin.lit = max(edge * 0.95, peek * step(0.78, seed.y) * 0.6);
  pin.lit = max(pin.lit, step(0.985, seed.z) * (0.5 + 0.5 * sin(uTime * 1.6 + seed.x * 30.0)) * 0.7);
  pin.tone = light;
  pin.fade = a.w;
  return pin;
}
`,
};

/** A troca de formação: cada pino parte na sua vez, varrendo a tela da esquerda para a direita, faz um arco girando e se encaixa. */
/** O relevo está plantado no chão, e no retrato o ponteiro tem a lente: nos dois ele não empurra ninguém. */
const loose = (kind: Kind) => (kind === "terrain" || kind === "portrait" ? "0.0" : "1.0");

const morph = (to: Kind) => /* glsl */ `if (uMix > 0.0) {
    Pin next = place_${to}(slot, seed);
    float order = float(gl_InstanceID) / float(row * textureSize(uForms, 0).y);
    float m = clamp(uMix * 1.95 - order * 0.7 - seed.w * 0.25, 0.0, 1.0);
    m = m * m * (3.0 - 2.0 * m);
    float fly = sin(m * PI);
    vec3 drift = seed.xyz * 2.0 - 1.0;
    pin.at = mix(pin.at, next.at, m) + (drift * 9.0 + vec3(0.0, 7.0, 6.0)) * fly;
    pin.size = mix(mix(pin.size, next.size, m), vec3(1.05), fly * 0.72);
    pin.yaw = mix(wrap(pin.yaw), wrap(next.yaw), m) + fly * drift.x * 2.6;
    pin.roll = mix(wrap(pin.roll), wrap(next.roll), m) + fly * drift.y * 2.6;
    pin.lit = mix(pin.lit, next.lit, m) + fly * step(0.8, seed.x) * 0.7;
    pin.warn = mix(pin.warn, next.warn, m);
    pin.shade = mix(pin.shade, next.shade, m);
    pin.tone = mix(pin.tone, next.tone, m);
    pin.hold = mix(pin.hold, next.hold, m);
    pin.fade = mix(pin.fade, next.fade, m);
    loose = mix(loose, ${loose(to)}, m);
  }`;

/**
 * O programa que leva os pinos de uma formação a outra. Um por passagem, só com as duas que ela usa: compila em uma
 * fração do tempo que levaria um programa com todas, e a abertura não espera pelo resto da página.
 */
export function pinVertex(from: Kind, to: Kind) {
  const pair = [...new Set([from, to])];
  return /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
precision highp sampler2D;

layout(location = 0) in vec3 position;
layout(location = 1) in vec3 normal;

uniform sampler2DArray uForms;
uniform sampler2D uWaves;
uniform ivec2 uHalf;
uniform mat4 uView;
uniform float uMix;
uniform float uTime;
/** Deslocamento e escala de cada formação. */
uniform vec4 uShift[${kinds.length}];
/** Os botões de cada formação: o que cada um faz está escrito em cima da função dela. */
uniform vec4 uKnob[${kinds.length}];
/** Um bit por tecnologia acesa no grafo. */
uniform int uHot;
/** O pedaço da nota em destaque: começo, fim, força e se ele tirou pontos. */
uniform vec4 uArc;
/** Quanto o anel da nota é um mostrador pequeno, ao lado do texto. */
uniform float uGauge;
uniform vec4 uPassed;
uniform vec4 uNode[${HUBS.length}];
uniform vec4 uTrail;
/** Onde o ponteiro toca o relevo, em células, e com que força. */
uniform vec3 uTouch;
/** O ponteiro na tela, a força com que ele afasta os pinos e a proporção da tela. */
uniform vec4 uPointer;

out vec3 vPos;
out vec3 vSize;
flat out vec3 vFace;
out vec3 vNormal2;
out vec3 vWorld;
flat out float vLit;
flat out float vWarn;
flat out float vShade;
flat out float vTone;
flat out float vFade;

const float PI = 3.14159265;
const float TURN = 6.2831853;
const float LANE = ${float(LANE)};
const float LAST = ${float(STRANDS - 1)};
const vec4 GATE = vec4(${GATES.map(float).join(", ")});

struct Pin {
  vec3 at;
  vec3 size;
  float yaw;
  float roll;
  float lit;
  float warn;
  float shade;
  /** Claridade própria da face, só no retrato: ali cada pino é um ponto da foto. */
  float tone;
  /** Quanto o pino resiste ao ponteiro. Os nós do grafo ficam inteiros sob ele: são eles que a pessoa pega. */
  float hold;
  float fade;
};

vec4 hash4(uint n) {
  uvec4 v = uvec4(n, n * 3u + 7u, n * 5u + 13u, n * 7u + 29u) * 1664525u + 1013904223u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  v ^= v >> 16u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  return vec4(v) / 4294967295.0;
}

float wrap(float angle) {
  return mod(angle + PI, TURN) - PI;
}

${pair.map((kind) => forms[kind]).join("\n")}
${pair
  .map(
    (kind) => `Pin place_${kind}(ivec2 slot, vec4 seed) {
  vec4 a = texelFetch(uForms, ivec3(slot, ${kinds.indexOf(kind)}), 0);
  vec4 b = texelFetch(uForms, ivec3(slot.x + 1, slot.y, ${kinds.indexOf(kind)}), 0);
  Pin pin = ${kind}(a, b, seed);
  pin.at = pin.at * uShift[${kinds.indexOf(kind)}].w + uShift[${kinds.indexOf(kind)}].xyz;
  pin.size *= uShift[${kinds.indexOf(kind)}].w;
  ${kind === "portrait" ? "" : "pin.tone = 0.0;"}
  ${kind === "graph" ? "" : "pin.hold = 0.0;"}
  return pin;
}`,
  )
  .join("\n")}

void main() {
  uint id = uint(gl_InstanceID);
  int row = textureSize(uForms, 0).x / 2;
  ivec2 slot = ivec2((gl_InstanceID % row) * 2, gl_InstanceID / row);
  vec4 seed = hash4(id + 17u);

  Pin pin = place_${from}(slot, seed);
  float loose = ${loose(from)};
  ${from === to ? "" : morph(to)}

  vec3 size = pin.size * smoothstep(0.0, 0.25, pin.fade);
  mat2 roll = mat2(cos(pin.roll), sin(pin.roll), -sin(pin.roll), cos(pin.roll));
  mat2 yaw = mat2(cos(pin.yaw), -sin(pin.yaw), sin(pin.yaw), cos(pin.yaw));
  vec3 local = position * size;
  local.xy = roll * local.xy;
  local.xz = yaw * local.xz;
  vec3 face = normal;
  face.xy = roll * face.xy;
  face.xz = yaw * face.xz;

  vWorld = pin.at + local;
  gl_Position = uView * vec4(vWorld, 1.0);

  // O ponteiro abre caminho: empurra na tela o que não está plantado no chão.
  vec4 middle = uView * vec4(pin.at, 1.0);
  vec2 aside = (middle.xy / max(middle.w, 0.001) - uPointer.xy) * vec2(uPointer.w, 1.0);
  float press = exp(-dot(aside, aside) / 0.055) * uPointer.z * loose * (1.0 - pin.hold);
  gl_Position.xy += normalize(aside + 0.0001) / vec2(uPointer.w, 1.0) * press * 0.2 * gl_Position.w;
  pin.lit = max(pin.lit, press * step(0.5, seed.z) * 0.85);

  vPos = position;
  vSize = size;
  vFace = abs(normal);
  vNormal2 = face;
  vLit = pin.lit;
  vWarn = pin.warn;
  vShade = pin.shade;
  vTone = pin.tone;
  vFade = pin.fade;
}
`;
}

/** Pedra vulcânica com brilho de vidro. O verde é luz, e só acende quando há o que dizer. O canal alfa leva o brilho para o halo. */
export const pinFragment = /* glsl */ `#version 300 es
precision highp float;

uniform vec3 uEye;
uniform vec3 uGreen;
uniform vec3 uAmber;
uniform vec2 uFog;
/** Luz sobre a pedra: na abertura ela é protagonista; atrás de texto, coadjuvante. */
uniform float uKey;
${ground}
in vec3 vPos;
in vec3 vSize;
flat in vec3 vFace;
in vec3 vNormal2;
in vec3 vWorld;
flat in float vLit;
flat in float vWarn;
flat in float vShade;
flat in float vTone;
flat in float vFade;

out vec4 pixel;

vec3 toScreen(vec3 color) {
  return mix(color * 12.92, pow(max(color, 0.0), vec3(1.0 / 2.4)) * 1.055 - 0.055, step(0.0031308, color));
}

void main() {
  vec3 normal = normalize(vNormal2);
  vec3 view = normalize(uEye - vWorld);
  vec3 mirror = reflect(-view, normal);

  // Dois painéis de luz fora de quadro, um longo ao fundo e outro estreito à direita, e uma luz alta que dá volume.
  float back = smoothstep(0.1, 0.62, mirror.y) * smoothstep(-0.1, -0.85, mirror.z);
  float side = smoothstep(0.74, 0.995, dot(mirror, normalize(vec3(0.82, 0.3, 0.48))));
  float high = max(dot(normal, normalize(vec3(0.62, 0.6, 0.5))), 0.0);
  float top = max(normal.y, 0.0);
  float fresnel = pow(1.0 - max(dot(normal, view), 0.0), 4.0);

  // Distância até a aresta mais próxima da face, na medida da cena: o fio de luz tem a mesma largura em todo pino.
  // Num pino alto, só a aresta de cima recebe luz; as verticais fariam dele uma parede de tijolos.
  vec3 gap = (0.5 - abs(vPos)) * vSize + vFace * 99.0;
  float post = smoothstep(1.3, 2.6, vSize.y) * (1.0 - vFace.y);
  float lip = (0.5 - vPos.y) * vSize.y + vFace.y * 99.0;
  float edge = min(gap.x, min(gap.y, gap.z));
  float width = max(fwidth(edge), 0.0001);
  float thin = 1.0 - smoothstep(0.05, 0.3, width);
  float rim = 1.0 - smoothstep(0.03, 0.03 + width * 1.3, edge);
  float crown = 1.0 - smoothstep(0.03, 0.03 + max(fwidth(lip), 0.0001) * 1.3, lip);
  rim = mix(rim, max(rim * 0.16, crown), post) * thin;

  // A base de um pino alto recebe menos luz.
  float deep = clamp((vPos.y + 0.5) * vSize.y / 9.0, 0.0, 1.0);
  float open = mix(0.3 + 0.7 * deep, 1.0, max(top, 1.0 - smoothstep(1.4, 3.0, vSize.y)));

  vec3 ink = vec3(0.871, 0.905, 0.888);
  vec3 color = vec3(0.0052, 0.0076, 0.0066) * open;
  color += ink * (back * 0.07 + side * 0.2 + fresnel * 0.1 + high * high * 0.022 + 0.0016) * vShade * open;
  color += ink * rim * (0.03 + top * 0.05 + high * 0.11) * vShade * open;
  color *= uKey;
  color += vec3(0.80, 0.93, 0.87) * pow(vTone, 1.9) * (0.5 * max(normal.z, 0.0) + 0.1) * (1.0 - rim * 0.35);

  float glow = clamp(vLit, 0.0, 1.25);
  float face = 0.07 + 0.3 * top + rim * 0.8 + 0.26 * deep * (1.0 - top);
  color *= 1.0 - min(max(glow, vWarn), 1.0) * 0.45;
  color += uGreen * pow(glow, 1.35) * face * 1.15;
  color += uAmber * vWarn * face;

  float fog = smoothstep(uFog.x, uFog.y, distance(uEye, vWorld));
  float shown = clamp(vFade, 0.0, 1.0) * (1.0 - fog);
  float shine = pow(max(glow, vWarn), 1.7) * (0.3 + 0.7 * max(top, rim)) * shown;
  pixel = vec4(mix(ground(gl_FragCoord.xy), toScreen(color), shown), min(shine, 1.0));
}
`;

/** Um triângulo que cobre a tela inteira, para os passos que trabalham a imagem pronta. */
export const screenVertex = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = corner;
  gl_Position = vec4(corner * 2.0 - 1.0, 0.9999, 1.0);
}
`;

export const groundFragment = /* glsl */ `#version 300 es
precision highp float;
${ground}
out vec4 pixel;
void main() {
  pixel = vec4(ground(gl_FragCoord.xy), 0.0);
}
`;

/** Separa o que brilha e espalha: a primeira passada recorta pelo alfa, as outras borram em uma direção de cada vez. */
export const haloFragment = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uStep;
uniform float uCut;
in vec2 vUv;
out vec4 pixel;
vec3 pick(vec2 at) {
  vec4 texel = texture(uImage, at);
  return texel.rgb * mix(1.0, texel.a, uCut);
}
void main() {
  vec3 sum = pick(vUv) * 0.2270270;
  sum += (pick(vUv + uStep * 1.3846154) + pick(vUv - uStep * 1.3846154)) * 0.3162162;
  sum += (pick(vUv + uStep * 3.2307692) + pick(vUv - uStep * 3.2307692)) * 0.0702703;
  pixel = vec4(sum, 1.0);
}
`;

/**
 * A imagem final: cena, halo, a máscara de leitura e um grão que evita degraus no degradê. É aqui também que a passagem
 * de uma seção para a outra ondula e separa as cores no auge, que o ponteiro acende a malha do fundo e que tudo sai de
 * foco quando uma janela abre por cima. Tudo isso vem antes da máscara: atrás de texto, nada disso aparece.
 */
export const finalFragment = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform sampler2D uNear;
uniform sampler2D uFar;
uniform sampler2D uQuiet;
uniform float uHalo;
uniform float uShown;
uniform float uTime;
/** A passagem: quanto a imagem ondula, quanto as cores se separam, onde a frente está na largura e o sentido da rolagem. */
uniform vec4 uBend;
/** A lanterna do ponteiro: lugar na tela, raio em alturas de tela e força. */
uniform vec4 uTorch;
/** A malha que ela revela: deslocamento, lado da célula em pixels da página e pontos da tela por pixel. */
uniform vec4 uGrid;
/** Quanto a cena está fora de foco, atrás de uma janela aberta. */
uniform float uVeil;
${ground}
in vec2 vUv;
out vec4 pixel;

float noise(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5;
}

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

/** Ruído macio, de -0.5 a 0.5: o vidro irregular por onde a cena é vista durante a passagem. */
float glass(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x), mix(hash(cell + vec2(0.0, 1.0)), hash(cell + 1.0), f.x), f.y) - 0.5;
}

/** Um fio de 1 pixel da página, repetido a cada unidade. */
float thread(float at, float side) {
  return 1.0 - smoothstep(0.35, 1.0, abs(fract(at - 0.5) - 0.5) * side);
}

/** Papel quadriculado de projeto, atrás dos pinos: malha, submalha, cruzes nos encontros e um ou outro módulo cheio. */
float blueprint() {
  float side = uGrid.z;
  vec2 at = (vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uGrid.w + uGrid.xy) / side;
  float coarse = max(thread(at.x, side), thread(at.y, side));
  float fine = max(thread(at.x * 4.0, side / 4.0), thread(at.y * 4.0, side / 4.0));
  vec2 away = abs(fract(at - 0.5) - 0.5) * side;
  float node = (1.0 - smoothstep(4.0, 5.0, max(away.x, away.y))) * (1.0 - smoothstep(0.6, 1.4, min(away.x, away.y)));
  float module = step(0.93, hash(floor(at) + 7.0));
  return coarse * 0.34 + fine * 0.1 + node * 1.1 + module * 0.2;
}

vec3 look(vec2 at, vec2 split) {
  if (split.x == 0.0) return texture(uImage, at).rgb;
  return vec3(texture(uImage, at + split).r, texture(uImage, at).g, texture(uImage, at - split).b);
}

void main() {
  vec2 at = vUv;
  vec2 split = vec2(0.0);
  if (uBend.x + uBend.y > 0.002) {
    float front = (vUv.x - uBend.z) / 0.34;
    float band = 0.22 + exp(-front * front);
    vec2 flow = vec2(glass(vUv * vec2(4.0, 2.6) + vec2(uTime * 0.3, uTime * 0.17)), glass(vUv * vec2(3.0, 5.0) - vec2(uTime * 0.12, uTime * 0.26)));
    at += flow * vec2(0.075, 0.1 * uBend.w) * uBend.x * band;
    split = vec2(0.0085, flow.y * 0.012) * uBend.y * band;
  }
  vec3 scene = look(at, split);
  if (uVeil > 0.004) {
    vec2 reach = vec2(uSize.y / uSize.x, 1.0) * 0.016 * uVeil;
    for (int i = 1; i <= 16; i += 1) {
      float turn = float(i) * 2.39996;
      scene += texture(uImage, at + vec2(cos(turn), sin(turn)) * sqrt(float(i) / 16.0) * reach).rgb;
    }
    scene /= 17.0;
  }
  if (uTorch.w > 0.004) {
    vec2 away = (vUv - uTorch.xy) * vec2(uSize.x / uSize.y, 1.0);
    float torch = exp(-dot(away, away) / (uTorch.z * uTorch.z)) * uTorch.w;
    // A malha fica atrás dos pinos: onde a cena já tem luz, ela não aparece.
    float open = 1.0 - smoothstep(0.045, 0.16, max(scene.r, max(scene.g, scene.b)));
    scene += mix(uTint, vec3(0.945, 0.961, 0.953), 0.35) * torch * (blueprint() * 0.46 * open + 0.02);
  }
  vec3 halo = texture(uNear, at).rgb * 0.5 + texture(uFar, at).rgb * 0.72;
  vec3 color = scene + halo * uHalo;
  // O brilho alto satura sem trocar de cor: comprime pelo canal mais forte e, no pico, clareia um pouco.
  float peak = max(color.r, max(color.g, color.b));
  float held = peak < 0.7 ? peak : 0.7 + 0.28 * (1.0 - exp(-(peak - 0.7) / 0.28));
  color *= held / max(peak, 0.0001);
  color = mix(color, vec3(held), smoothstep(0.9, 1.9, peak) * 0.4);
  float quiet = texture(uQuiet, vUv).r;
  // O cabeçalho e a barra de estado também são leitura.
  vec3 rest = ground(gl_FragCoord.xy);
  color = mix(color, rest, max(max(quiet, uVeil * 0.4), 1.0 - uShown));
  color += noise(gl_FragCoord.xy) * (3.0 / 255.0);
  pixel = vec4(color, 1.0);
}
`;
