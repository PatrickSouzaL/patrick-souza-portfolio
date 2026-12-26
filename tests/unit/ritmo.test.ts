import assert from "node:assert/strict";
import { test } from "node:test";
import { PACES, Pacer } from "../../components/field/pace.ts";

/* A resolução do fundo no celular: desce quando os quadros atrasam na rolagem, e volta devagar, sem ficar indo e vindo. */

/** Passa quadros pela conta: `late` deles, de cada dez, chegam com um quadro de atraso. */
function run(pacer: Pacer, frames: number, late: number, moving = true, refresh = 16.7) {
  const seen = [pacer.level];
  for (let frame = 0; frame < frames; frame += 1) {
    pacer.tell(frame % 10 < late ? refresh * 2 : refresh, moving);
    if (seen.at(-1) !== pacer.level) seen.push(pacer.level);
  }
  return seen;
}

test("ritmo: aparelho folgado fica na melhor qualidade", () => {
  const pacer = new Pacer();
  run(pacer, 3000, 0);
  assert.equal(pacer.level, 0);
  assert.equal(pacer.pace.share, 1);
  // Uma tela de 120 em que a página entrega 60: o fundo não passa disso, então nada está atrasado.
  const fast = Object.assign(new Pacer(), { refresh: 8.33 });
  run(fast, 3000, 0);
  assert.equal(fast.level, 0);
  assert.equal(fast.refresh, 8.33);
});

test("ritmo: atrasando na rolagem desce um degrau por vez, e recuperado volta a subir, bem mais devagar", () => {
  const pacer = new Pacer();
  run(pacer, 89, 3);
  assert.equal(pacer.level, 0, "uma janela ruim sozinha não muda nada");
  run(pacer, 1, 3);
  assert.equal(pacer.level, 1);
  run(pacer, 90, 3);
  assert.equal(pacer.level, 2);
  run(pacer, 180, 0);
  assert.equal(pacer.level, 2, "ainda não: subir pede mais prova do que descer");
  run(pacer, 90, 0);
  assert.equal(pacer.level, 1);
  run(pacer, 300, 0);
  assert.equal(pacer.level, 0);
});

test("ritmo: quem só aguenta um degrau não fica oscilando entre dois", () => {
  const pacer = new Pacer();
  let changes = 0;
  // Meia hora de rolagem em um aparelho que atrasa no degrau de cima e não atrasa no de baixo.
  for (let frame = 0; frame < 60 * 60 * 30; frame += 1) {
    const gap = pacer.level === 0 && frame % 4 === 0 ? 34 : 16.7;
    if (pacer.tell(gap, true)) changes += 1;
  }
  assert.ok(changes < 140, `${changes} trocas em trinta minutos`);
  const late = new Pacer();
  for (let frame = 0; frame < 2000; frame += 1) late.tell(34, frame % 2 === 0);
  assert.equal(late.level, 0, "tela a 30 quadros, como em economia de energia, não é atraso");
});

test("ritmo: parada, a página não conta, e o mais leve é o limite", () => {
  const pacer = new Pacer();
  run(pacer, 2000, 6, false);
  assert.equal(pacer.level, 0);
  const steps = run(pacer, 5000, 6);
  assert.deepEqual(steps, PACES.map((_, level) => level));
});

/** Quantas vezes por segundo o fundo desenha, com a página entregando um quadro a cada `gap` milissegundos. */
function draws(refresh: number, rate: number, gap = refresh) {
  const pacer = Object.assign(new Pacer(), { refresh });
  let [count, owed] = [0, 0];
  for (let time = 0; time < 10_000; time += gap) {
    owed += gap;
    if (owed < pacer.wait(rate)) continue;
    count += 1;
    owed = 0;
  }
  return Math.round(count / 10);
}

test("ritmo: o fundo respeita o teto de quadros em tela de 60, 90 e 120", () => {
  assert.deepEqual([60, 30, 15].map((rate) => draws(1000 / 60, rate)), [60, 30, 15]);
  assert.deepEqual([60, 30, 15].map((rate) => draws(1000 / 120, rate)), [60, 30, 15]);
  assert.deepEqual([60, 30].map((rate) => draws(1000 / 90, rate)), [90, 30]);
});

test("ritmo: com a página atrasada, o fundo desenha no tempo dele, e não na metade", () => {
  assert.equal(draws(1000 / 120, 30, 1000 / 60), 30, "tela de 120, página a 60");
  assert.equal(draws(1000 / 60, 30, 1000 / 30), 30, "tela de 60, página a 30");
  assert.equal(draws(1000 / 60, 60, 1000 / 40), 40, "página a 40: um desenho por quadro dela");
});
