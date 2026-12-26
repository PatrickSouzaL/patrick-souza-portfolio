"use client";

import Image from "next/image";
import { type PointerEvent, useEffect, useRef } from "react";
import type { Picture } from "@/content/schema";
import { gsap } from "@/lib/gsap";
import { isStill } from "@/lib/motion";
import { FINE } from "@/lib/use-media";
import { ExternalLink } from "./external-link";

/** Quanto o selo vira, em graus, na borda. */
const TILT = 12;
/** Fatias que dão espessura ao selo, como uma medalha. */
const SLICES = 7;

/**
 * O badge inteiro leva à verificação. A arte oficial não muda: a espessura, a película holográfica e o brilho são
 * camadas por trás e por cima, recortadas no contorno dela. Com o mouse o selo acompanha o ponteiro, e parado balança
 * devagar, com a película mudando de cor pelo ângulo, como em um cartão. No celular ele é uma peça só, e quem o vira é a
 * rolagem, no CSS (`selo-vira`).
 */
export default function BadgeLink({ badge, href, label, hint }: { badge: Picture; href: string; label: string; hint: string }) {
  const link = useRef<HTMLAnchorElement>(null);
  const turn = useRef<((x: number, y: number) => void) | null>(null);
  const swing = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    const root = link.current;
    if (!root || isStill() || !matchMedia(FINE).matches) return;
    const context = gsap.context(() => {
      const at = { x: 0, y: 0 };
      const [plate, film, glare] = ["plate", "film", "glare"].map((name) => root.querySelector(`.badge-${name}`));
      const paint = () => {
        gsap.set(plate!, { rotationY: at.x * TILT, rotationX: -at.y * TILT });
        gsap.set(film!, { xPercent: at.x * 26, yPercent: at.y * 20 });
        gsap.set(glare!, { xPercent: -at.x * 34, yPercent: -at.y * 34, opacity: 0.35 + Math.hypot(at.x, at.y) * 0.65 });
      };
      const [toX, toY] = [gsap.quickTo(at, "x", { duration: 0.5, onUpdate: paint }), gsap.quickTo(at, "y", { duration: 0.5 })];
      turn.current = (x, y) => {
        toX(x);
        toY(y);
      };
      // Em repouso ele balança, e só enquanto está à vista.
      swing.current = gsap
        .timeline({ repeat: -1, yoyo: true, defaults: { ease: "sine.inOut", duration: 2.6 }, scrollTrigger: { trigger: root, toggleActions: "play pause resume pause" } })
        .call(() => turn.current?.(0.42, -0.16))
        .to({}, { duration: 2.4 })
        .call(() => turn.current?.(-0.42, 0.18))
        .to({}, { duration: 2.4 });
    }, root);
    return () => context.revert();
  }, []);

  function follow(event: PointerEvent<HTMLAnchorElement>) {
    if (!turn.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    swing.current?.pause();
    turn.current(((event.clientX - box.left) / box.width) * 2 - 1, ((event.clientY - box.top) / box.height) * 2 - 1);
  }

  return (
    <ExternalLink ref={link} href={href} hint={hint} aria-label={label} onPointerMove={follow} onPointerLeave={() => swing.current?.resume()} className="badge-link block perspective-[42rem]">
      <span data-lens="onda" className="badge-plate relative block">
        {Array.from({ length: SLICES }, (_, slice) => (
          <span
            key={slice}
            aria-hidden="true"
            className="badge-slice"
            style={{ maskImage: `url(${badge.src})`, transform: `translateZ(${-(slice + 1) * 2}px)` }}
          />
        ))}
        <Image src={badge.src} alt="" width={badge.width} height={badge.height} sizes="(min-width: 1024px) 17rem, 9rem" className="h-auto w-full" />
        <span aria-hidden="true" style={{ maskImage: `url(${badge.src})` }} className="badge-mask">
          <span className="badge-film" />
          <span className="badge-glare" />
        </span>
      </span>
    </ExternalLink>
  );
}
