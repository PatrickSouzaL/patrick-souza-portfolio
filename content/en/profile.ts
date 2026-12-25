import type { Milestone, Profile } from "../schema";
import { milestones as pt, profile as ptProfile } from "../profile.ts";

export const profile = {
  ...ptProfile,
  role: "Infrastructure, Cloud & Automation",
  location: "Belo Horizonte, Brazil",
  headline: "Infrastructure, automation and systems built for production.",
  intro: [
    "I work with infrastructure and automation at Hype Tecnologia, a managed service provider (MSP).",
    "I build PowerShell tools and full-stack applications, with a focus on security, automated testing and cloud.",
  ],
  description:
    "Patrick Souza works with infrastructure, cloud and automation in Belo Horizonte, Brazil, building PowerShell tools and full-stack applications with security and testing.",
  portrait: { ...ptProfile.portrait, alt: "Patrick Souza, arms crossed, in a blue shirt, smiling at the camera" },
  card: {
    ...ptProfile.card,
    src: "/assets/cartao-en.png",
    alt: "Patrick Souza. Infrastructure, automation and systems built for production.",
  },
  about:
    "I started in 2022 building physical networks. Today I manage the environments of several companies at Hype Tecnologia, a managed IT services provider, and I write the tools I use at work.",
  facts: [
    { label: "Based in", value: "Belo Horizonte, Brazil" },
    { label: "Education", value: "Computer Science, in progress" },
    { label: "Current focus", value: "DevOps, AWS and automation" },
    { label: "Languages", value: "Portuguese, English B2, Spanish A2" },
  ],
  closing: {
    title: "Let’s talk",
    lines: [
      "I’m Patrick Souza, an infrastructure analyst who also writes the software I use.",
      "I’m looking for projects, technical exchange and opportunities in Infrastructure, Cloud, DevOps and Automation.",
    ],
  },
} as const satisfies Profile;

/** N1, N2 e N3 são L1, L2 e L3 em inglês. */
const texts: Record<(typeof pt)[number]["title"], Pick<Milestone, "title" | "place" | "detail">> = {
  "Analista de TI Pleno, N2 e N3": {
    title: "IT Analyst (mid-level), L2 and L3",
    place: "Hype Tecnologia, Belo Horizonte",
    detail:
      "Identity, endpoints, networks and backup for several companies, with Microsoft 365, Entra ID and Intune. I develop the diagnostic and maintenance tools in PowerShell and Python.",
  },
  "Consultor de infraestrutura cloud e desenvolvimento web": {
    title: "Cloud infrastructure and web development consultant",
    place: "Independent projects, remote",
    detail: "Linux servers with Docker, DNS and WAF on Cloudflare, and Next.js applications with PostgreSQL.",
  },
  "Bacharelado em Ciência da Computação": {
    title: "Bachelor’s degree in Computer Science",
    place: "Centro Universitário Newton Paiva",
    detail: "In progress, expected to finish in August 2027.",
  },
  "Auxiliar de suporte e Analista Júnior, N1 e N2": {
    title: "Support Assistant and Junior Analyst, L1 and L2",
    place: "Hype Tecnologia, Belo Horizonte",
    detail: "Network and operating system incidents, and migration of on-premises services to Microsoft 365.",
  },
  "Aprendiz em infraestrutura e redes": {
    title: "Infrastructure and networking apprentice",
    place: "Construction company in Nova Lima, Brazil",
    detail: "Structured cabling and installation of network equipment.",
  },
  "Técnico em Desenvolvimento de Sistemas": { title: "Technical degree in Systems Development", place: "SENAI CTTI MG" },
};

export const milestones: readonly Milestone[] = pt.map((item) => ({ ...item, ...texts[item.title] }));
