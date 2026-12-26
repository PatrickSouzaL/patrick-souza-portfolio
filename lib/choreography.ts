import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import { onFrame } from "./frame";
import { gsap, ScrollTrigger } from "./gsap";
import { onRoute } from "./route";
import { FINE } from "./use-media";

gsap.registerPlugin(SplitText);

/** Depois de a página mudar de tamanho, quanto esperar para medir de novo: um acordeão abrindo muda a cada quadro. */
const SETTLE = 240;

/** Rola com inércia só no que tem roda. No toque, a rolagem do próprio aparelho já tem a física certa. */
function smoothWheel() {
  if (!matchMedia(FINE).matches) return () => {};
  const lenis = new Lenis({ autoRaf: false, lerp: 0.115, wheelMultiplier: 1, allowNestedScroll: true, respectReducedMotion: true });
  lenis.on("scroll", ScrollTrigger.update);
  const stop = onFrame((now) => lenis.raf(now), true);
  return () => {
    stop();
    lenis.destroy();
  };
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
      slabs.forEach((slab, index) => {
        const late = index * PILE.late;
        const by = gsap.utils.clamp(0, 1, (state.by - late) / (1 - PILE.late * (slabs.length - 1)));
        const left = 1 - by * by * (3 - 2 * by);
        const { x, y } = home[index]!;
        slab.style.transform =
          left < 0.001
            ? ""
            : `translate3d(${(-x * left).toFixed(1)}px, ${((centre - y + (index - middle) * PILE.gap) * left).toFixed(1)}px, ${((middle - index) * PILE.deep * left).toFixed(1)}px) rotateX(${(PILE.tip * left).toFixed(2)}deg) rotateZ(${(PILE.turn * left).toFixed(2)}deg)`;
      });
    };
    measure();
    gsap.to(state, {
      by: 1,
      ease: "none",
      onUpdate: paint,
      scrollTrigger: {
        trigger: slabs[0]!.parentElement!.parentElement,
        start: () => `top+=${home[0]!.y} 104%`,
        end: () => `top+=${home[0]!.y} 66%`,
        scrub: 0.45,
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

/** Título de seção entra por trás de uma máscara, palavra por palavra. Só se prepara o que ainda está abaixo da tela. */
function titles() {
  for (const title of gsap.utils.toArray<HTMLElement>("[data-title]")) {
    if (title.getBoundingClientRect().top < innerHeight) continue;
    const split = SplitText.create(title, { type: "lines,words", mask: "lines", linesClass: "title-line" });
    gsap.from(split.words, {
      yPercent: 118,
      rotate: 5,
      transformOrigin: "0% 100%",
      stagger: 0.055,
      scrollTrigger: { trigger: title, start: "top 88%", once: true },
      onComplete: () => split.revert(),
    });
  }
}

/** Folga para dar a viagem por terminada, em pixels, e quantas vezes corrigir o rumo. */
const LANDED = 6;
const TRIES = 3;
/** Uma viagem que nem começou, porque algo mediu a página no mesmo instante, recomeça depois disto. */
const STALLED = 700;

/**
 * Quem clica em uma âncora chega nela. A viagem é a rolagem suave do navegador, e no caminho uma seção pode mudar de
 * tamanho, com o código dela chegando: ao parar, a página confere o lugar e completa o que faltou. Rolar cancela.
 */
function landings() {
  let goal: HTMLElement | null = null;
  let tries = 0;
  let timer: ReturnType<typeof setTimeout>;
  const forget = () => (goal = null);
  const check = () => {
    if (!goal) return;
    const margin = Number.parseFloat(getComputedStyle(goal).scrollMarginTop) + Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    const left = goal.getBoundingClientRect().top - margin;
    const end = left > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - LANDED;
    if (Math.abs(left) <= LANDED || end || (tries += 1) > TRIES) return forget();
    goal.scrollIntoView();
  };
  const depart = (event: MouseEvent) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href*="#"]') : null;
    if (!link || link.pathname !== location.pathname || event.ctrlKey || event.metaKey || event.shiftKey) return;
    goal = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    tries = 0;
    clearTimeout(timer);
    const from = scrollY;
    timer = setTimeout(() => scrollY === from && check(), STALLED);
  };
  const ended = new AbortController();
  const listen = { signal: ended.signal, passive: true } as const;
  addEventListener("click", depart, { ...listen, capture: true });
  for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(type, forget, listen);
  ScrollTrigger.addEventListener("scrollEnd", check);
  return () => {
    clearTimeout(timer);
    ended.abort();
    ScrollTrigger.removeEventListener("scrollEnd", check);
  };
}

/** Tudo o que a rolagem dirige fora das ilhas. Devolve como desfazer. */
export function perform() {
  const stopWheel = smoothWheel();
  const stopLandings = landings();
  const context = gsap.context(() => {
    layers();
    rises();
    piles();
    titles();
    return () => gsap.utils.toArray<HTMLElement>("[data-slab]").forEach((slab) => slab.style.removeProperty("transform"));
  });
  let timer: ReturnType<typeof setTimeout>;
  let height = document.body.offsetHeight;
  const release = onRoute(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (document.body.offsetHeight === height) return;
      height = document.body.offsetHeight;
      // Medir leva a página ao topo e a devolve, o que cortaria uma rolagem em andamento: com `true` ele espera ela terminar.
      ScrollTrigger.refresh(true);
    }, SETTLE);
  });
  return () => {
    clearTimeout(timer);
    release();
    context.revert();
    stopLandings();
    stopWheel();
  };
}
