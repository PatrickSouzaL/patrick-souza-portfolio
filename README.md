# Portfólio de Patrick Souza

[Português](#português) · [English](#english)

![Patrick Souza. Infraestrutura, automação e sistemas feitos para produção.](public/assets/cartao.png)

## Português

Site pessoal de Patrick Souza, analista de infraestrutura que também escreve o software que usa. Reúne três projetos com
demonstração interativa, as certificações AWS, um laboratório de PowerShell e a trajetória. Tudo em português e em inglês.

**Versão ao vivo:** <https://patrick-souza-portfolio.vercel.app/>

### O que há por dentro

- **Um sistema vivo atrás da página.** Um canvas só, em WebGL2 puro e sem biblioteca 3D. São 10.784 pinos, um por teste automatizado do
  Trampo.app e do LançaQi, que mudam de formação conforme a seção: relevo, mostrador da nota, portões, disco, nuvem em duas zonas, grafo e cabo.
  Parada, a malha fica quieta. Só respondem os pinos em volta do ponteiro ou do dedo, e eles voltam ao repouso em menos de um segundo.
- **Algo para mexer em cada seção.** A nota da vaga é refeita quando os critérios mudam. Uma despesa atravessa quatro camadas, e o valor
  inventado é recusado. O mapa do disco abre pasta por pasta. Uma zona da nuvem cai, e a outra assume. O grafo da stack se arrasta e gira.
- **A rolagem conduz.** GSAP com ScrollTrigger e Lenis chegam depois da abertura e dividem um relógio só com o resto da página.
- **Profundidade e óptica.** Fundo, texto, placas e janelas ficam em planos diferentes, e cada plano responde ao mouse na distância dele. A
  captura do LançaQi tem uma lupa, os selos ondulam, e a foto ganha volume com um mapa de profundidade. No celular quem faz isso é o dedo, e o
  sensor de movimento só entra se a pessoa ligar.
- **O texto vem primeiro.** Uma máscara apaga o fundo atrás de cada bloco de leitura, e um teste mede o contraste na página inteira. Com
  movimento reduzido, sem JavaScript ou sem placa de vídeo, ficam fotos da mesma cena, com os rótulos no lugar.
- **No celular, tópicos.** Cada seção abre com o resumo e a parte interativa. O detalhe fica em acordeões, e o texto está todo no HTML.
- **Dois idiomas, um molde.** Os textos moram em `content/`, com o mesmo tipo para as duas línguas: faltou uma tradução, o build não passa.
  O JavaScript da página nunca traz o texto do outro idioma. A raiz abre em português, e o inglês só entra por escolha no seletor, que fica
  guardada no navegador.
- **Páginas estáticas e fechadas.** CSP com hash por página, sem cookie, sem rastreador e sem nenhum pedido a outro domínio.
- **Testes no navegador.** Um critério de aceite por seção interativa, acessibilidade com axe, teclado, contraste, área de toque, página sem
  JavaScript e custo da rolagem.
- **Código do laboratório testado.** Os trechos de PowerShell rodam no CI, no 5.1 e no 7.

### Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, WebGL2, GSAP, Lenis, Shiki, Playwright com axe e GitHub Actions.

### Como rodar

É preciso ter o Node.js 24 ou mais novo. Os testes de navegador usam o Google Chrome instalado.

```bash
npm ci
npm run dev                  # http://localhost:3000
npm run build && npm start   # versão de produção, com a CSP real
```

| Comando | O que faz |
| --- | --- |
| `npm run lint` e `npm run typecheck` | ESLint e tipos |
| `npm test` | Testes unitários |
| `npm run test:e2e` | Testes no navegador, sobre o build de produção. Rode `npm run build` antes |
| `npm run test:lab` | Trechos do laboratório, no Windows com PowerShell 7 |
| `npm run higiene` | Procura segredo, dado pessoal e metadado de imagem no que será publicado |
| `npm run poster` | Refaz as fotos do fundo vivo. Com o endereço do site no ar, refaz também os cartões de compartilhamento |

### Onde está cada coisa

| Pasta | Conteúdo |
| --- | --- |
| `app/` | Rotas (`(pt)` na raiz e `(en)/en`), estilos e metadados |
| `components/` | Páginas, seções e, em `components/field/`, o fundo vivo |
| `content/` | Todo o texto e os dados, em português e, em `content/en/`, em inglês |
| `lib/` | Formatos, idioma, movimento e cálculos |
| `tests/` | Unitários, navegador e laboratório |

### Publicar na Vercel

1. Em [vercel.com/new](https://vercel.com/new), importe este repositório.
2. Mantenha o que a Vercel detecta: framework Next.js e comando `npm run build`. Ele também grava a CSP de cada página.
3. Publique. O endereço de produção entra sozinho nos links canônicos, no `sitemap.xml` e no cartão de compartilhamento.

Nenhuma variável de ambiente é obrigatória.

| Variável | Quando usar |
| --- | --- |
| `SITE_URL` | Opcional. Força um endereço oficial diferente do que a Vercel informa, como `https://exemplo.com` |

### Contato

[LinkedIn](https://www.linkedin.com/in/patrick-souza-lima-a71984244) · [GitHub](https://github.com/PatrickSouzaL)

## English

Personal site of Patrick Souza, an infrastructure analyst who also writes software. It brings together three projects with interactive
demos, the AWS certifications, a PowerShell lab and a career timeline. Everything in Portuguese and in English.

**Live version:** <https://patrick-souza-portfolio.vercel.app/en>

### What is inside

- **A living system behind the page.** A single canvas in plain WebGL2, with no 3D library. It holds 10,784 pins, one per automated test in
  Trampo.app and LançaQi, and they change formation with each section: relief, score dial, gates, disk, a cloud across two zones, graph and cable.
  At rest, the mesh stays still. Only the pins around the pointer or the finger respond, and they settle back in less than a second.
- **Something to play with in every section.** The job score is worked out again when the criteria change. An expense crosses four layers, and
  a made-up amount is refused. The disk map opens folder by folder. One cloud zone goes down, and the other takes over. The stack graph can be
  dragged and rotated.
- **Scrolling leads.** GSAP with ScrollTrigger and Lenis arrive after the opening and share a single clock with the rest of the page.
- **Depth and optics.** Background, text, plates and windows sit on different planes, and each plane answers the mouse at its own distance. The
  LançaQi screenshot has a magnifying lens, the badges ripple, and the photo gains volume from a depth map. On the phone a finger does the
  job, and the motion sensor only joins in if the visitor turns it on.
- **Text comes first.** A mask dims the background behind every block of text, and a test measures contrast down the whole page. With reduced
  motion, without JavaScript or without a graphics card, photos of the same scene stay in its place, with the labels where they belong.
- **Topics on the phone.** Each section opens with its summary and the interactive part. The detail sits in accordions, and all the text is in
  the HTML.
- **Two languages, one shape.** The text lives in `content/`, with the same type for both languages: if a translation is missing, the build
  fails. The page's JavaScript never carries the text of the other language. The root opens in Portuguese, and English only comes in when the
  visitor picks it in the switcher, a choice kept in the browser.
- **Static, locked-down pages.** A CSP with hashes per page, no cookies, no trackers and no request to any other domain.
- **Browser tests.** One acceptance criterion per interactive section, accessibility with axe, keyboard, contrast, touch targets, the page
  without JavaScript and the cost of scrolling.
- **Lab code that is tested.** The PowerShell snippets run in CI, on 5.1 and on 7.

### Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, WebGL2, GSAP, Lenis, Shiki, Playwright with axe, and GitHub Actions.

### Run it locally

You need Node.js 24 or newer. The browser tests use the installed Google Chrome.

```bash
npm ci
npm run dev                  # http://localhost:3000
npm run build && npm start   # production version, with the real CSP
```

| Command | What it does |
| --- | --- |
| `npm run lint` and `npm run typecheck` | ESLint and types |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests against the production build. Run `npm run build` first |
| `npm run test:lab` | Lab snippets, on Windows with PowerShell 7 |
| `npm run higiene` | Looks for secrets, personal data and image metadata in what will be published |
| `npm run poster` | Retakes the photos of the living background. With the address of the running site, it also remakes the sharing cards |

### Where things are

| Folder | Contents |
| --- | --- |
| `app/` | Routes (`(pt)` at the root and `(en)/en`), styles and metadata |
| `components/` | Pages, sections and, under `components/field/`, the living background |
| `content/` | All text and data, in Portuguese and, under `content/en/`, in English |
| `lib/` | Formats, language, motion and calculations |
| `tests/` | Unit, browser and lab tests |

Code comments and commit messages are in Portuguese.

### Deploy on Vercel

1. At [vercel.com/new](https://vercel.com/new), import this repository.
2. Keep what Vercel detects: the Next.js framework and the `npm run build` command. It also writes the CSP of each page.
3. Deploy. The production address goes by itself into the canonical links, `sitemap.xml` and the sharing card.

No environment variable is required.

| Variable | When to use it |
| --- | --- |
| `SITE_URL` | Optional. Forces an official address other than the one Vercel reports, such as `https://example.com` |

### Contact

[LinkedIn](https://www.linkedin.com/in/patrick-souza-lima-a71984244) · [GitHub](https://github.com/PatrickSouzaL)
