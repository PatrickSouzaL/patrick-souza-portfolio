import { type RefObject, useEffect, useEffectEvent, useRef } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";

/** Onde a demonstração fica presa enquanto os passos passam. O CSS usa a mesma condição, em `.demo-stage`. */
export const PINNED = "(min-width: 80rem) and (min-height: 34rem) and (prefers-reduced-motion: no-preference)";

/** Quanto da rolagem cada passo segura, e quanto dura a troca para o seguinte. */
const HOLD = 3;
const CHANGE = 1;
const LEAP = HOLD + CHANGE;

interface Story {
  go: (step: number) => void;
  /** O painel é mais alto que a janela dele: traz para a vista o controle que recebeu o foco. */
  reveal: (control: Element) => void;
}

interface StoryEvents {
  onStep: (step: number) => void;
  /** Quanto da vaga já foi lido no segundo passo, de 0 a 1. */
  onRead: (progress: number) => void;
}

/**
 * Os três passos do Trampo, contados pela rolagem: cada painel sobe do fundo, segura a vez, anda por dentro se for mais
 * alto que a tela e sai por cima.
 */
export function useStory(stage: RefObject<HTMLElement | null>, events: StoryEvents) {
  const story = useRef<Story | null>(null);
  const onStep = useEffectEvent((step: number) => events.onStep(step));
  const onRead = useEffectEvent((progress: number) => events.onRead(progress));

  useEffect(() => {
    const box = stage.current;
    if (!box) return;
    const media = gsap.matchMedia();
    media.add(PINNED, () => {
      const panels = gsap.utils.toArray<HTMLElement>(".demo-panel", box);
      const contents = panels.map((panel) => panel.firstElementChild as HTMLElement);
      const spare = (index: number) => Math.max(contents[index]!.offsetHeight - panels[index]!.clientHeight, 0);
      const total = panels.length * LEAP - CHANGE;
      let current = -1;

      const follow = () => {
        const time = line.time();
        const step = Math.min(Math.floor((time + CHANGE / 2) / LEAP), panels.length - 1);
        if (step !== current) onStep((current = step));
        onRead(gsap.utils.clamp(0, 1, (time - LEAP) / (HOLD * 0.86)));
      };
      const line = gsap.timeline({ paused: true, defaults: { ease: "none" }, onUpdate: follow });
      panels.forEach((panel, index) => {
        const start = index * LEAP;
        if (index > 0) {
          line.fromTo(panel, { yPercent: 42, rotateX: -26, z: -220 }, { yPercent: 0, rotateX: 0, z: 0, duration: CHANGE, ease: "power2.out" }, start - CHANGE);
          line.fromTo(panel, { autoAlpha: 0 }, { autoAlpha: 1, duration: CHANGE * 0.6 }, start - CHANGE * 0.8);
        }
        line.fromTo(contents[index]!, { y: 0 }, { y: () => -spare(index), duration: HOLD * 0.7 }, start + HOLD * 0.18);
        if (index < panels.length - 1) {
          line.to(panel, { yPercent: -14, rotateX: 24, z: -240, duration: CHANGE * 0.7, ease: "power1.in" }, start + HOLD - CHANGE * 0.3);
          line.to(panel, { autoAlpha: 0, duration: CHANGE * 0.4 }, start + HOLD - CHANGE * 0.15);
        }
      });
      line.fromTo(".demo-rail > span", { scaleY: 0 }, { scaleY: 1, duration: total }, 0);

      const trigger = ScrollTrigger.create({
        trigger: box,
        start: "top top",
        end: "bottom bottom",
        animation: line,
        scrub: 0.45,
        invalidateOnRefresh: true,
        // Quando a página muda de tamanho, o GSAP volta a linha ao começo e a repõe no lugar sem chamar `onUpdate`.
        onRefresh: follow,
        onScrubComplete: follow,
      });
      const length = () => trigger.end - trigger.start;
      story.current = {
        go: (step) => scrollTo({ top: trigger.start + (length() * (step * LEAP + HOLD * 0.12)) / total, behavior: "smooth" }),
        reveal(control) {
          const index = panels.findIndex((panel) => panel.contains(control));
          if (index < 0 || spare(index) === 0) return;
          const frame = panels[index]!.getBoundingClientRect();
          const item = (control.closest("li") ?? control).getBoundingClientRect();
          const hidden = item.bottom > frame.bottom ? item.bottom - frame.bottom : Math.min(item.top - frame.top, 0);
          if (hidden !== 0) scrollBy({ top: (hidden / spare(index)) * length() * ((HOLD * 0.7) / total), behavior: "smooth" });
        },
      };
      return () => {
        story.current = null;
        for (const panel of panels) panel.removeAttribute("style");
        for (const content of contents) content.removeAttribute("style");
      };
    });
    return () => media.revert();
  }, [stage]);

  return story;
}
