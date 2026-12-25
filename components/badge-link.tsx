"use client";

import Image from "next/image";
import { type PointerEvent, useRef } from "react";
import type { Picture } from "@/content/schema";
import { isStill } from "@/lib/motion";

const MAX_TILT = 6;

/**
 * O badge inteiro leva à verificação. A arte oficial não muda: a inclinação, a película e o brilho são camadas por
 * cima, recortadas no contorno dela. Só o mouse inclina; no toque, um reflexo passa uma vez, preso à rolagem.
 */
export default function BadgeLink({ badge, href, label }: { badge: Picture; href: string; label: string }) {
  const plate = useRef<HTMLSpanElement>(null);
  const film = useRef<HTMLSpanElement>(null);
  const glare = useRef<HTMLSpanElement>(null);

  function onPointerMove(event: PointerEvent<HTMLAnchorElement>) {
    if (event.pointerType !== "mouse" || isStill()) return;
    const link = event.currentTarget;
    const box = link.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = ((event.clientY - box.top) / box.height) * 2 - 1;
    link.dataset.lit = "true";
    if (plate.current) plate.current.style.transform = `rotateX(${-y * MAX_TILT}deg) rotateY(${x * MAX_TILT}deg)`;
    if (film.current) film.current.style.transform = `translate(${x * 12}%, ${y * 12}%)`;
    if (glare.current) glare.current.style.transform = `translate(${x * 24}%, ${y * 24}%)`;
  }

  function onPointerLeave(event: PointerEvent<HTMLAnchorElement>) {
    delete event.currentTarget.dataset.lit;
    if (plate.current) plate.current.style.transform = "";
  }

  return (
    <a href={href} aria-label={label} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave} className="badge-link block perspective-[60rem]">
      <span ref={plate} className="badge-plate relative block">
        <Image src={badge.src} alt="" width={badge.width} height={badge.height} sizes="(min-width: 1024px) 14rem, 6rem" className="h-auto w-full" />
        <span aria-hidden="true" style={{ maskImage: `url(${badge.src})` }} className="badge-mask">
          <span ref={film} className="badge-film" />
          <span ref={glare} className="badge-glare" />
          <span className="badge-sheen" />
        </span>
      </span>
    </a>
  );
}
