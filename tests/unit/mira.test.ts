import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { Aim, headsFor } from "../../lib/aim.ts";

/* Quem vai da linha até o painel passa por cima de outras linhas: a troca espera, e só acontece se a mão parar em uma. */

const panel = { left: 600, top: 100, bottom: 500 };

test("mira: só conta quem anda para o painel", () => {
  const from = { x: 300, y: 450 };
  assert.equal(headsFor(from, { x: 340, y: 430 }, panel), true, "na diagonal, subindo");
  assert.equal(headsFor(from, { x: 340, y: 450 }, panel), true, "reto");
  assert.equal(headsFor(from, { x: 260, y: 450 }, panel), false, "de volta");
  assert.equal(headsFor(from, { x: 300, y: 380 }, panel), false, "pela lista, para cima");
  assert.equal(headsFor(from, { x: 320, y: 380 }, panel), false, "a reta passa por cima do painel");
  assert.equal(headsFor(from, { x: 303, y: 449 }, panel), false, "um tremor da mão");
  assert.equal(headsFor({ x: 590, y: 300 }, { x: 620, y: 300 }, panel), false, "já chegou");
});

/** Uma mão e um relógio de mentira: `to` anda em linha reta, um ponto a cada `step` milissegundos. `frame` é a duração de um quadro. */
function hand(t: { after: (done: () => void) => void }, frame = 10) {
  let now = 1000;
  mock.timers.enable({ apis: ["setTimeout"] });
  Object.assign(globalThis, {
    document: { hidden: false },
    scrollY: 0,
    innerHeight: 900,
    requestAnimationFrame: (run: () => void) => setTimeout(run, frame),
    cancelAnimationFrame: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
  });
  const clock = mock.method(performance, "now", () => now);
  t.after(() => {
    clock.mock.restore();
    mock.timers.reset();
  });
  const aim = new Aim(() => ({ getBoundingClientRect: () => ({ ...panel, width: 400 }) }) as unknown as Element);
  let at = { x: 200, y: 450 };
  const wait = (time: number) => {
    for (let passed = 0; passed < time; passed += 10) {
      now += 10;
      mock.timers.tick(10);
    }
  };
  aim.move({ clientX: at.x, clientY: at.y });
  return {
    aim,
    wait,
    to(x: number, y: number, points = 12, step = 10) {
      const from = at;
      for (let point = 1; point <= points; point += 1) {
        wait(step);
        at = { x: from.x + ((x - from.x) * point) / points, y: from.y + ((y - from.y) * point) / points };
        aim.move({ clientX: at.x, clientY: at.y });
      }
    },
  };
}

test("mira: de passagem por outra linha a troca espera, e quem chega ao painel a cancela", (t) => {
  const { aim, wait, to } = hand(t);
  const turns: number[] = [];
  to(320, 400);
  aim.choose(() => turns.push(1));
  to(440, 350);
  to(580, 300);
  assert.equal(turns.length, 0, "ainda a caminho");
  aim.cancel();
  wait(1000);
  assert.equal(turns.length, 0);
});

test("mira: quem para na linha nova troca, e quem só desce a lista troca na hora", (t) => {
  const { aim, wait, to } = hand(t);
  const turns: number[] = [];
  to(320, 400);
  aim.choose(() => turns.push(1));
  assert.equal(turns.length, 0);
  wait(400);
  assert.deepEqual(turns, [1], "parou nela");
  to(320, 200);
  aim.choose(() => turns.push(0));
  assert.deepEqual(turns, [1, 0], "sem intenção de ir ao painel");
});

test("mira: em uma página atrasada, o movimento que ainda não chegou não conta como mão parada", (t) => {
  const { aim, wait, to } = hand(t, 400);
  const turns: number[] = [];
  to(320, 400);
  aim.choose(() => turns.push(1));
  // Quatro décimos de segundo sem notícia: a mão andava, e a página é que não desenhava.
  to(440, 350, 1, 400);
  to(520, 320, 1, 400);
  assert.equal(turns.length, 0, "ainda a caminho");
  wait(2400);
  assert.deepEqual(turns, [1], "agora parou mesmo");
});

test("mira: vale também para uma mão aos trancos, com um ponto só a cada 150 milissegundos", (t) => {
  const { aim, to } = hand(t);
  const turns: number[] = [];
  to(400, 390, 4, 150);
  aim.choose(() => turns.push(1));
  assert.equal(turns.length, 0);
});
