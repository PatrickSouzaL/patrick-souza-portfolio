# Portfólio de Patrick Souza

[Português](#português) · [English](#english)

![Patrick Souza. Infraestrutura, automação e sistemas feitos para produção.](public/assets/cartao.png)

## Português

Site pessoal de Patrick Souza, analista de infraestrutura que também escreve o software que usa. Reúne três projetos com
demonstração interativa, as certificações AWS, um laboratório de PowerShell e a trajetória. Tudo em português e em inglês.

**Versão ao vivo:** em breve. O endereço entra aqui depois da publicação.

### O que há por dentro

- **Relevo em WebGL2 puro.** No computador, cada pino da abertura é um teste automatizado do Trampo.app ou do LançaQi. São um shader e
  uma malha, sem biblioteca 3D, e a cena dorme fora da tela ou com a aba oculta. Sem placa de vídeo, fica uma imagem parada.
- **Movimento sem biblioteca.** Uma curva, três durações e no máximo uma animação ambiente por tela. Com movimento reduzido, tudo para
  em um estado final legível.
- **Dois idiomas, um molde.** Os textos moram em `content/`, com o mesmo tipo para as duas línguas: faltou uma tradução, o build não passa.
  O JavaScript da página nunca traz o texto do outro idioma.
- **Páginas estáticas e fechadas.** CSP com hash por página, sem cookie, sem rastreador e sem nenhum pedido a outro domínio.
- **Testes no navegador.** Acessibilidade com axe, teclado, contraste, área de toque, página sem JavaScript e custo da rolagem.
- **Código do laboratório testado.** Os trechos de PowerShell rodam no CI, no 5.1 e no 7.

### Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, WebGL2, Shiki, Playwright com axe e GitHub Actions.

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

### Onde está cada coisa

| Pasta | Conteúdo |
| --- | --- |
| `app/` | Rotas (`(pt)` na raiz e `(en)/en`), estilos e metadados |
| `components/` | Páginas, seções e a cena do relevo |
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

**Live version:** coming soon. The address goes here after the first deploy.

### What is inside

- **Relief in plain WebGL2.** On a computer, each pin in the opening is an automated test from Trampo.app or LançaQi. It takes one shader
  and one mesh, with no 3D library, and the scene sleeps off screen or when the tab is hidden. Without a graphics card, a still image
  stays in its place.
- **Motion without a library.** One curve, three durations and at most one ambient animation per screen. With reduced motion, everything
  stops in a readable final state.
- **Two languages, one shape.** The text lives in `content/`, with the same type for both languages: if a translation is missing, the build
  fails. The page's JavaScript never carries the text of the other language.
- **Static, locked-down pages.** A CSP with hashes per page, no cookies, no trackers and no request to any other domain.
- **Browser tests.** Accessibility with axe, keyboard, contrast, touch targets, the page without JavaScript and the cost of scrolling.
- **Lab code that is tested.** The PowerShell snippets run in CI, on 5.1 and on 7.

### Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, WebGL2, Shiki, Playwright with axe, and GitHub Actions.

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

### Where things are

| Folder | Contents |
| --- | --- |
| `app/` | Routes (`(pt)` at the root and `(en)/en`), styles and metadata |
| `components/` | Pages, sections and the relief scene |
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
