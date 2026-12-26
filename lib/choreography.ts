import { SplitText } from "gsap/SplitText";
import { onFrame } from "./frame";
import { gsap, remeasure, ScrollTrigger } from "./gsap";
import { onVisit } from "./landing";
import { onRoute } from "./route";
import { FINE } from "./use-media";

gsap.registerPlugin(SplitText);

/** Depois de a página mudar de tamanho, quanto esperar para medir de novo: um acordeão abrindo muda a cada quadro. */
const SETTLE = 240;

/** Rola com inércia só no que tem roda. No toque a rolagem é a do aparelho, sem ninguém no meio: o código nem é buscado. */
function smoothWheel() {
  if (!matchMedia(FINE).matches) return () => {};
  const ended = new AbortController();
  void import("lenis").then(({ default: Lenis }) => {
    if (ended.signal.aborted) return;
    const lenis = new Lenis({ autoRaf: false, lerp: 0.115, wheelMultiplier: 1, allowNestedScroll: true, respectReducedMotion: true });
    lenis.on("scroll", ScrollTrigger.update);
    const stop = onFrame((now) => lenis.raf(now), true);
    ended.signal.addEventListener("abort", () => (stop(), lenis.destroy()), { once: true });
  });
  return () => ended.abort();
}

/** Camadas com profundidade: `data-depth` diz quanto a peça anda a mais que a página, em fração da tela. */
function layers() {
  if (!matchMedia(FINE).matches) return;
  for (const layer of gsap.utils.toArray<HTMLElement>("[data-depth]")) {
    const depth = Number(layer.dataset.depth);
    const hero = layer.closest(".hero");
    const scrollTrigger = { trigger: hero ?? layer.parentElement, start: hero ? "top top" : "top bottom", end: "bottom top", scrub: true, invalidateOnRefresh: true };
    if (hero) gsap.to(layer, { y: () => -depth * innerHeight, ease: "none", scrollTrigger });
    else gsap.fromTo(layer, { y: () => depth * innerHeight * 0.5 }, { y: () => -depth * innerHeight * 0.5, ease: "none", scrollTrigger });
  }
}

/** Uma tela ou um relatório chega deitado e se endireita com a rolagem, como quem levanta uma placa. */
function rises() {
  if (!matchMedia(FINE).matches) return;
  for (const plate of gsap.utils.toArray<HTMLElement>("[data-rise]")) {
    gsap.fromTo(
      plate,
      { rotateX: 32, scale: 0.86, y: 60, transformPerspective: 1300, transformOrigin: "50% 100%" },
      { rotateX: 0, scale: 1, y: 0, ease: "none", scrollTrigger: { trigger: plate.parentElement, start: "top 98%", end: "top 42%", scrub: true } },
    );
  }
}

/** Como cada placa da pilha está deitada, a distância entre uma e outra em pixels, e o atraso entre elas, de 0 a 1. */
const PILE = { tip: 58, turn: -34, gap: 40, deep: 26, late: 0.12 };

/**
 * As camadas chegam empilhadas, deitadas uma sobre a outra, e a rolagem as separa: cada uma se levanta e vai para o lugar
 * dela. A de cima sai primeiro. Bem antes de chegarem ao meio da tela, todas já estão de frente, para ler.
 */
function piles() {
  // Presas à rolagem do aparelho, as camadas andam no mesmo quadro que ela; com a roda do mouse, um instante atrás.
  const wheel = matchMedia(FINE).matches;
  const scrub = wheel ? 0.45 : true;
  // Com mouse a perspectiva é a do bloco, uma para as quatro. No toque, cada placa leva a dela.
  const lens = wheel ? "" : "perspective(72rem) ";
  // Com a barra de endereço recolhida, a tela do celular é mais alta do que o GSAP mediu: a pilha se arruma bem abaixo dela.
  const enter = wheel ? 104 : 126;
  for (const pile of gsap.utils.toArray<HTMLElement>("[data-pile]")) {
    const slabs = gsap.utils.toArray<HTMLElement>("[data-slab]", pile);
    const middle = (slabs.length - 1) / 2;
    const state = { by: 0 };
    let home: { x: number; y: number }[] = [];
    // O lugar de cada uma em relação ao meio da pilha, sem contar o que a própria pilha as moveu.
    const measure = () => {
      home = slabs.map((slab) => {
        const seat = slab.parentElement!;
        return { x: seat.offsetLeft + slab.offsetLeft + slab.offsetWidth / 2 - pile.offsetWidth / 2, y: seat.offsetTop + slab.offsetTop + slab.offsetHeight / 2 };
      });
    };
    const paint = () => {
      const centre = home.reduce((sum, { y }) => sum + y, 0) / home.length;
      // Ainda fora da tela, a pilha do celular fica como o texto comum: inclinada, cada placa seria uma folha a mais na página toda.
      const asleep = !wheel && state.by === 0;
      slabs.forEach((slab, index) => {
        const late = index * PILE.late;
        const by = gsap.utils.clamp(0, 1, (state.by - late) / (1 - PILE.late * (slabs.length - 1)));
        const left = 1 - by * by * (3 - 2 * by);
        const { x, y } = home[index]!;
        slab.style.transform =
          asleep || left < 0.001
            ? ""
            : `translate(${(-x * left).toFixed(1)}px, ${((centre - y + (index - middle) * PILE.gap) * left).toFixed(1)}px) ${lens}translateZ(${((middle - index) * PILE.deep * left).toFixed(1)}px) rotateX(${(PILE.tip * left).toFixed(2)}deg) rotateZ(${(PILE.turn * left).toFixed(2)}deg)`;
      });
    };
    measure();
    gsap.to(state, {
      by: 1,
      ease: "none",
      onUpdate: paint,
      scrollTrigger: {
        trigger: slabs[0]!.parentElement!.parentElement,
        start: () => `top+=${home[0]!.y} ${enter}%`,
        end: () => `top+=${home[0]!.y} 66%`,
        scrub,
        invalidateOnRefresh: true,
        onRefreshInit: measure,
        // Quando a página muda de tamanho, o GSAP acerta o ponto da animação sem chamar `onUpdate`.
        onRefresh: paint,
        onScrubComplete: paint,
      },
    });
    paint();
  }
}

/**
 * Título de seção entra por trás de uma máscara: palavra por palavra no computador, linha por linha no celular, onde cada
 * peça que se move é uma folha a mais no meio da rolagem. Só se prepara o que ainda está abaixo da tela, e o da seção que a
 * pessoa pediu pelo menu já está inteiro quando ela chega.
 */
function titles() {
  const byWord = matchMedia(FINE).matches;
  const releases = gsap.utils.toArray<HTMLElement>("[data-title]").flatMap((title) => {
    if (title.getBoundingClientRect().top < innerHeight) return [];
    const split = SplitText.create(title, { type: byWord ? "lines,words" : "lines", mask: "lines", linesClass: "title-line" });
    const entry = gsap.from(byWord ? split.words : split.lines, {
      yPercent: 118,
      duration: 0.6,
      stagger: byWord ? 0.03 : 0.08,
      scrollTrigger: { trigger: title, start: "top 92%", once: true },
      onComplete: () => split.revert(),
    });
    const assemble = () => {
      entry.scrollTrigger?.kill();
      entry.kill();
      split.revert();
    };
    return [onVisit(title, assemble)];
  });
  return () => releases.forEach((release) => release());
}

/** Tudo o que a rolagem dirige fora das ilhas. Devolve como desfazer. */
export function perform() {
  const sizeOf = () => `${innerWidth} ${document.body.offsetHeight}`;
  // Uma ilha pode ter chegado antes daqui e medido a página ainda menor: sem tamanho de partida, a primeira conferência mede de novo.
  let size = ScrollTrigger.getAll().length > 0 ? "" : sizeOf();
  const stopWheel = smoothWheel();
  const context = gsap.context(() => {
    layers();
    rises();
    piles();
    const forgetTitles = titles();
    return () => {
      forgetTitles();
      gsap.utils.toArray<HTMLElement>("[data-slab]").forEach((slab) => slab.style.removeProperty("transform"));
    };
  });
  let timer: ReturnType<typeof setTimeout>;
  const release = onRoute(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (sizeOf() === size) return;
      size = sizeOf();
      remeasure();
    }, SETTLE);
  });
  return () => {
    clearTimeout(timer);
    release();
    context.revert();
    stopWheel();
  };
}
