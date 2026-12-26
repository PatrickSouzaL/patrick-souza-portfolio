import assert from "node:assert/strict";
import { test } from "node:test";
import { Surface } from "../../components/field/surface.ts";
import { type Frame, packTags, placeTags, type Side, type Tag } from "../../lib/labels.ts";

/* As duas contas da cena que a tela não deixa medir com precisão: a malha que reage à mão e o lugar dos nomes do grafo. */

const [COLUMNS, ROWS, REACH] = [177, 61, 10];
const FRAME = 1 / 60;
const make = () => new Surface(COLUMNS, ROWS, REACH);
const lit = ({ data }: Surface) => data.reduce((sum, level) => sum + Number(level > 0.12), 0);
const peak = ({ data }: Surface) => data.reduce((top, level) => Math.max(top, level), 0);
/** Quantas células saíram do lugar além de uma distância da mão. */
const beyond = ({ data }: Surface, x: number, z: number, reach: number) =>
  data.reduce((sum, level, at) => sum + Number(level > 0 && Math.hypot((at % COLUMNS) - x, Math.floor(at / COLUMNS) - z) > reach), 0);

test("malha: só reage quem está em volta da mão, por mais que ela insista", () => {
  const surface = make();
  for (let frame = 0; frame < 180; frame += 1) {
    surface.follow(80, 30, 1);
    surface.advance(FRAME);
  }
  assert.ok(peak(surface) > 0.9 && peak(surface) <= 1, `pico ${peak(surface)}`);
  assert.equal(beyond(surface, 80, 30, REACH), 0);
  assert.ok(lit(surface) / surface.data.length < 0.03, `${lit(surface)} acesos`);
});

test("malha: a reação acompanha a força da mão, e nunca passa do teto", () => {
  const settle = (power: number) => {
    const surface = make();
    for (let frame = 0; frame < 120; frame += 1) {
      surface.follow(80, 30, power);
      surface.advance(FRAME);
    }
    return peak(surface);
  };
  const [slow, quick, frantic] = [settle(0.25), settle(0.75), settle(40)] as const;
  assert.ok(Math.abs(slow - 0.25) < 0.01 && Math.abs(quick - 0.75) < 0.01, `${slow} e ${quick}`);
  assert.ok(frantic <= 1);
});

test("malha: a mão que corre a tela inteira não acende a tela inteira, e nenhum pino dá salto", () => {
  const surface = make();
  let before = Float32Array.from(surface.data);
  let [most, jump] = [0, 0];
  for (let frame = 0; frame < 240; frame += 1) {
    const at = frame * FRAME;
    surface.follow(COLUMNS * (0.5 + 0.45 * Math.sin(at * 7)), ROWS * (0.5 + 0.4 * Math.sin(at * 11)), 1);
    surface.advance(FRAME);
    most = Math.max(most, lit(surface));
    surface.data.forEach((level, cell) => (jump = Math.max(jump, Math.abs(level - before[cell]!))));
    before = Float32Array.from(surface.data);
  }
  assert.ok(most / surface.data.length < 0.12, `${most} acesos de ${surface.data.length}`);
  assert.ok(jump < 0.3, `salto de ${jump}`);
});

test("malha: solta, volta ao repouso em menos de um segundo, sempre descendo, e deixa de ser calculada", () => {
  const surface = make();
  for (let frame = 0; frame < 60; frame += 1) {
    surface.follow(80, 30, 1);
    surface.advance(FRAME);
  }
  let [last, seconds] = [peak(surface), 0];
  while (!surface.calm && seconds < 3) {
    surface.follow(80, 30, 0);
    surface.advance(FRAME);
    assert.ok(peak(surface) <= last);
    last = peak(surface);
    seconds += FRAME;
    if (seconds > 0.4) assert.equal(lit(surface), 0, `aceso depois de ${seconds}s`);
  }
  assert.ok(seconds < 1, `${seconds}s`);
  assert.equal(peak(surface), 0);
  assert.equal(surface.advance(FRAME), false);
});

test("malha: o toque abre um anel perto do dedo, e só", () => {
  const surface = make();
  surface.tap(60, 25);
  let [most, seconds] = [0, 0];
  while (!surface.calm && seconds < 3) {
    surface.advance(FRAME);
    most = Math.max(most, lit(surface));
    assert.equal(beyond(surface, 60, 25, REACH + 3), 0);
    seconds += FRAME;
  }
  assert.ok(most > 20 && most / surface.data.length < 0.05, `${most} acesos`);
  assert.ok(seconds < 1.4, `${seconds}s`);
});

test("malha: em aparelho lento, com poucos quadros por segundo, ela também não passa do ponto", () => {
  const surface = make();
  for (let frame = 0; frame < 6; frame += 1) {
    surface.follow(80, 30, 1);
    surface.advance(0.5);
    assert.ok(peak(surface) <= 1);
  }
  surface.follow(80, 30, 0);
  for (let frame = 0; frame < 3; frame += 1) surface.advance(0.5);
  assert.equal(surface.calm, true);
});

/** A malha do celular, com a onda da rolagem: `run` diz onde a frente está em cada instante. */
function roll(seconds: number, run: (at: number) => number, way = 1, surface = new Surface(56, 69, 4)) {
  const seen: { share: number; row: number; peak: number }[] = [];
  for (let at = 0; at < seconds; at += FRAME) {
    surface.sweep(run(at / seconds), way, 1);
    surface.advance(FRAME);
    const share = lit(surface) / surface.data.length;
    const row = surface.data.reduce((sum, level, cell) => sum + level * Math.floor(cell / surface.columns), 0) / Math.max(surface.data.reduce((sum, level) => sum + level, 0), 1e-6);
    seen.push({ share, row, peak: peak(surface) });
  }
  return { surface, seen };
}

test("onda da rolagem: acende uma faixa, e não a malha inteira, e anda de quem olha para o horizonte", () => {
  const { seen } = roll(1, (t) => t);
  assert.ok(Math.max(...seen.map(({ share }) => share)) < 0.4, `${Math.max(...seen.map(({ share }) => share))} da malha`);
  const middle = seen.slice(15, 40);
  assert.ok(middle.every(({ peak: top }) => top > 0.8 && top <= 1), "clara no caminho todo");
  middle.slice(1).forEach(({ row }, index) => assert.ok(row < middle[index]!.row, "sempre para longe"));
});

test("onda da rolagem: quem volta a página traz a onda de volta", () => {
  const { seen } = roll(1, (t) => 1 - t, -1);
  const middle = seen.slice(15, 40);
  middle.slice(1).forEach(({ row }, index) => assert.ok(row > middle[index]!.row, "sempre para perto"));
});

test("onda da rolagem: começa e termina fora da malha, para a volta seguinte não dar salto", () => {
  for (const way of [1, -1]) for (const end of [0, 1]) assert.equal(peak(roll(0.2, () => end, way).surface) < 0.02, true, `sentido ${way}, ponta ${end}`);
});

test("onda da rolagem: a página parou, a onda se apaga em menos de um segundo", () => {
  const { surface } = roll(0.5, (t) => t);
  assert.ok(lit(surface) > 200);
  let seconds = 0;
  while (!surface.calm && seconds < 3) {
    surface.sweep(0.5, 1, 0);
    surface.advance(FRAME);
    seconds += FRAME;
  }
  assert.ok(seconds < 1, `${seconds}s`);
});

const frame: Frame = { left: 0, top: 0, right: 370, bottom: 300 };
const tag = (x: number, y: number, rank = 0, width = 90): Tag => ({ x, y, rank, width, gap: 12, height: 22 });
const boxOf = ({ x, y, gap, width, height }: Tag, side: Side): Frame => {
  const top = side === "above" ? y - gap - height : y + gap;
  return { left: x - width / 2, right: x + width / 2, top, bottom: top + height };
};
const apart = (a: Frame, b: Frame) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

test("nomes do grafo: girando, nenhum cobre outro nem sai da moldura, e o maior nunca fica sem o dele", () => {
  let sides: Side[] = Array.from({ length: 10 }, () => null);
  let changes = 0;
  for (let step = 0; step < 720; step += 1) {
    const turn = (step / 720) * Math.PI * 2;
    // Dez nós em três anéis, como o grafo: de lado, vários se alinham e disputam o mesmo lugar.
    const tags = Array.from({ length: 10 }, (_, index) => {
      const angle = (index / 10) * Math.PI * 2 + turn;
      return tag(185 + Math.cos(angle) * 120, 60 + (index % 4) * 58, index === 4 ? 10 : Math.sin(angle), 70 + (index % 3) * 24);
    });
    const next = placeTags(tags, sides, frame);
    const boxes = next.flatMap((side, index) => (side ? [boxOf(tags[index]!, side)] : []));
    for (const [index, box] of boxes.entries()) {
      assert.ok(box.left >= frame.left && box.right <= frame.right && box.top >= frame.top && box.bottom <= frame.bottom);
      for (const other of boxes.slice(index + 1)) assert.ok(apart(box, other), `passo ${step}`);
    }
    assert.notEqual(next[4], null);
    changes += next.filter((side, index) => side && sides[index] && side !== sides[index]).length;
    sides = next;
  }
  assert.ok(changes < 40, `${changes} trocas de lado em uma volta`);
});

test("nomes do grafo: o nó do alto ganha o nome, e quem já tem lugar fica nele", () => {
  assert.deepEqual(placeTags([tag(185, 10)], [null], frame), ["below"]);
  assert.deepEqual(placeTags([tag(185, 292)], [null], frame), ["above"]);
  assert.deepEqual(placeTags([tag(185, 150)], ["above"], frame), ["above"]);
  // Dois no mesmo ponto: um embaixo, o outro em cima. O terceiro espera.
  assert.deepEqual(placeTags([tag(185, 150, 3), tag(185, 150, 2), tag(185, 150, 1)], [null, null, null], frame), ["below", "above", null]);
});

test("nomes do grafo: na foto parada, um nome vira de lado para caber mais um", () => {
  // O do meio só tem os dois lugares que os vizinhos já ocupam.
  const tags = [tag(185, 100, 3), tag(185, 192, 2), tag(185, 146, 1)];
  const sides: Side[] = ["below", "above", "below"];
  assert.deepEqual(placeTags(tags, sides, frame), ["below", "above", null]);
  const packed = packTags(tags, sides, frame);
  assert.ok(packed.every(Boolean), String(packed));
  const [first, second, third] = packed.map((side, index) => boxOf(tags[index]!, side));
  assert.ok(apart(first!, second!) && apart(first!, third!) && apart(second!, third!));
  // Quem está fora do filtro continua sem nome.
  assert.deepEqual(packTags([tag(NaN, 100), tag(185, 100)], ["below", "below"], frame), [null, "below"]);
});
