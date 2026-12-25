import { type RefObject, useEffect, useEffectEvent } from "react";
import { isStill } from "./motion";

interface Signature {
  /** O que o CSS não sequencia sozinho. Sem isto, basta a troca de `data-signature` para as transições correrem. */
  play?: () => void;
  /** Quanto do rodapé da tela o bloco precisa vencer antes de tocar, em porcentagem. */
  margin?: number;
}

/**
 * Animação-assinatura da seção: arma enquanto o bloco está abaixo da tela e toca uma vez, quando ele chega.
 * A espera é só aparência, no CSS: o texto da página é sempre o final. Se o bloco já estiver à vista quando o script
 * assume, nada é escondido. Quem remove `data-signature` antes da hora, como um clique, dispensa a espera.
 */
export function useSignature(target: RefObject<HTMLElement | null>, { play, margin = 25 }: Signature = {}) {
  const start = useEffectEvent(() => play?.());

  useEffect(() => {
    const element = target.current;
    if (!element || isStill() || element.getBoundingClientRect().top < innerHeight) return;
    element.setAttribute("data-signature", "armada");
    const release = () => {
      observer.disconnect();
      element.removeAttribute("data-signature");
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        const pending = element.hasAttribute("data-signature");
        release();
        if (pending) start();
      },
      { rootMargin: `0px 0px -${margin}% 0px` },
    );
    observer.observe(element);
    return release;
  }, [target, margin]);
}
