import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { hostFrames } from "./frame";

/* O GSAP entra na página por aqui, com a curva da casa e o relógio que o resto do site já usa. */
gsap.registerPlugin(ScrollTrigger, CustomEase);
CustomEase.create("casa", "0.22,1,0.36,1");
gsap.defaults({ ease: "casa", duration: 0.9 });
// A rolagem suave e as animações presas a ela andam no mesmo passo, mesmo depois de um quadro atrasado.
gsap.ticker.lagSmoothing(0);
// A barra de endereço do celular aparece e some: isso não muda onde cada cena começa.
ScrollTrigger.config({ ignoreMobileResize: true });
hostFrames(gsap.ticker);

export { gsap, ScrollTrigger };
