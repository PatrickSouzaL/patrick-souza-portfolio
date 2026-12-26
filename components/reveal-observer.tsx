"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { decode } from "@/lib/decode";
import { whenIdle } from "@/lib/when-idle";

/**
 * Entrada dos blocos marcados com `data-reveal`. Só esconde o que ainda está abaixo da tela, então o primeiro
 * quadro nunca muda. O que entra junto sai em sequência: a ordem no lote vira o atraso. No celular, os itens de uma
 * lista (`data-cascade`) chegam com a página, porque uma entrada por linha pesaria na rolagem. Com movimento reduzido
 * a regra é a mesma, e o CSS troca o deslocamento por um fade curto.
 */
export function RevealObserver() {
  const path = usePathname();

  // A página já chegou à âncora do endereço: daqui em diante, clicar em uma seção rola até ela em vez de saltar.
  useEffect(() => whenIdle(() => document.documentElement.toggleAttribute("data-arrived", true)), []);

  useEffect(() => {
    const blocks = matchMedia("(width < 48rem)").matches ? "[data-reveal]:not([data-cascade])" : "[data-reveal]";
    const waiting = [...document.querySelectorAll<HTMLElement>(blocks)].filter(
      (item) => item.getBoundingClientRect().top > innerHeight,
    );

    // Um salto pode parar onde não há bloco nenhum entrando. O rodapé avisa que o fim chegou, e o resto aparece.
    const end = document.querySelector<HTMLElement>("body footer");

    const show = (item: HTMLElement, order: number) => {
      item.style.setProperty("--ordem", String(Math.min(order, 5)));
      item.dataset.reveal = "visivel";
      observer.unobserve(item);
      // Número e rótulo técnico chegam embaralhados e se decifram.
      for (const code of item.querySelectorAll<HTMLElement>("[data-decode]")) decode(code);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        entries.filter((entry) => entry.isIntersecting && entry.target !== end).forEach((entry, order) => show(entry.target as HTMLElement, order));
        // Rolagem rápida e salto por âncora passam por cima de blocos sem que eles cruzem a tela. O que ficou para
        // trás aparece já: ninguém deve subir a página e achar um vazio.
        for (const item of waiting) {
          if (item.dataset.reveal === "espera" && item.getBoundingClientRect().bottom < 0) show(item, 0);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );

    for (const item of waiting) {
      item.dataset.reveal = "espera";
      observer.observe(item);
    }
    if (end) observer.observe(end);

    return () => {
      observer.disconnect();
      for (const item of waiting) item.dataset.reveal = "visivel";
    };
  }, [path]);

  return null;
}
