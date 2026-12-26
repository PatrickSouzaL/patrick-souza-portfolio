import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { hostFrames } from "./frame";
import { FINE } from "./use-media";

/* O GSAP entra na página por aqui, com a curva da casa e o relógio que o resto do site já usa. */
gsap.registerPlugin(ScrollTrigger, CustomEase);
CustomEase.create("casa", "0.22,1,0.36,1");
gsap.defaults({ ease: "casa", duration: 0.9 });
// A rolagem suave e as animações presas a ela andam no mesmo passo, mesmo depois de um quadro atrasado.
gsap.ticker.lagSmoothing(0);
// A barra de endereço do celular aparece e some: isso não muda onde cada cena começa.
ScrollTrigger.config({ ignoreMobileResize: true });
// No toque ele também não mede a página por conta própria: quem manda medir é `remeasure`.
if (typeof window !== "undefined" && !matchMedia(FINE).matches) ScrollTrigger.config({ autoRefreshEvents: "none" });
hostFrames(gsap.ticker);

/**
 * A página mudou de tamanho: mede de novo onde cada animação começa e termina. A medição geral do GSAP leva a página ao topo
 * e a devolve. Com a roda do mouse ela espera a rolagem parar, e ninguém nota; no toque, cortaria a inércia do dedo ou a
 * viagem de uma âncora. Lá nenhuma seção fica presa, e por isso cada gatilho se mede sozinho, sem tirar a página do lugar.
 */
export function remeasure() {
  if (matchMedia(FINE).matches) return ScrollTrigger.refresh(true);
  for (const trigger of ScrollTrigger.getAll()) trigger.refresh();
  ScrollTrigger.update();
}

export { gsap, ScrollTrigger };
