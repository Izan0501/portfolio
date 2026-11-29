<div align="center">

# portafolio_dev

**Portfolio personal de Ivo Zanacchi** — un recorrido 3D de scroll continuo, construido como una aplicación web real: contenido indexable en el DOM, SEO estructurado, una Content-Security-Policy activa y rendimiento que se adapta al hardware de quien lo visita.

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Three.js](https://img.shields.io/badge/Three.js-0.186-000000?logo=three.js&logoColor=white)](https://threejs.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![pnpm](https://img.shields.io/badge/pnpm-12-F69220?logo=pnpm&logoColor=white)](https://pnpm.io)
[![Vitest](https://img.shields.io/badge/tests-188%20passing-43bb52?logo=vitest&logoColor=white)](#calidad--testing)

</div>

---

## Tabla de contenidos

- [Qué es este proyecto](#qué-es-este-proyecto)
- [Características principales](#características-principales)
- [El recorrido: 12 capítulos](#el-recorrido-12-capítulos)
- [Stack tecnológico](#stack-tecnológico)
- [Arquitectura del código](#arquitectura-del-código)
- [Empezar](#empezar)
- [Scripts disponibles](#scripts-disponibles)
- [Variables de entorno](#variables-de-entorno)
- [Calidad & testing](#calidad--testing)
- [Rendimiento adaptativo](#rendimiento-adaptativo)
- [Seguridad](#seguridad)
- [SEO & datos estructurados](#seo--datos-estructurados)
- [Internacionalización](#internacionalización)
- [Deploy](#deploy)
- [Contacto](#contacto)

---

## Qué es este proyecto

Un portfolio no tiene por qué elegir entre "experiencia visual impresionante" y "sitio web que funciona de verdad". Este repo es la prueba: una MacBook y un iPhone **procedurales** (ninguna malla importada — toda la geometría se construye en código con Three.js), animados a lo largo de un recorrido de scroll continuo de 12 capítulos, conviven con contenido 100% real indexable por buscadores, metadata OpenGraph dinámica, JSON-LD tipado, una CSP activa y una suite de tests sobre toda la lógica de coreografía, scroll y seguridad.

Nada de lo que se muestra es inventado ni relleno: los 5 proyectos, las certificaciones, la formación académica y los datos de contacto son reales y están centralizados en `src/content/`.

## Características principales

- 🎬 **Recorrido 3D de scroll continuo** — 12 capítulos, una sola escena Three.js (`Stage.tsx`) impulsada por un único loop de animación (`FrameDriver`) compartido entre el `<Canvas>` y el scroll suave de Lenis.
- 💻 **MacBook e iPhone procedurales** — geometría, materiales y texturas (incluido el grano de cuero del maletín y el contenido en pantalla) generados en código, no assets importados.
- 🧩 **Contenido real, no relleno** — proyectos, stack tecnológico, certificaciones y timeline de carrera viven en `src/content/`, con tipos TypeScript que impiden datos a medio completar.
- ⚡ **Rendimiento adaptativo real** — el DPR y el `PerformanceMonitor` de `@react-three/fiber` reaccionan al framerate *medido* en el dispositivo real, no a una heurística estática de GPU evaluada una sola vez al cargar.
- 🔒 **Content-Security-Policy activa** (no solo Report-Only), cabeceras de seguridad HTTP, y `rel="noopener noreferrer"` forzado por lint en todo link externo.
- 🔍 **SEO real** — metadata completa, Open Graph dinámico por proyecto (`next/og`), `sitemap.xml`, `robots.txt` y JSON-LD tipado (`schema-dts`) para `Person`, `ProfilePage`, `WebSite` y cada proyecto como `CreativeWork`.
- 🌐 **Bilingüe (ES/EN)** sin romper el App Router — el locale vive en contexto de cliente + `localStorage`, no en el enrutado, así que SSR, `generateStaticParams` y el scroll de Lenis quedan intactos.
- ♿ **`prefers-reduced-motion` real** — cada spring/animación de la coreografía lee la preferencia del sistema operativo, no solo la decorativa.
- 🧪 **Toda la lógica pura, testeada** — coreografía de cámara, springs, matemática de scroll, seguridad y SEO viven separados de React y tienen test unitario (Vitest).

## El recorrido: 12 capítulos

El scroll total se mide en "pantallas" (`p = scrollTop / innerHeight`), de `0` a `16.7`. Cada capítulo ocupa un rango fijo de ese eje:

| # | Capítulo | Rango (pantallas) | Contenido |
|---|----------|:---:|---|
| 00 | Inicio | 0.0 – 0.8 | Hero, nombre y rol |
| 01 | Método | 0.8 – 1.8 | Forma de trabajo (SDD + Agile) |
| 02 | Perfil | 1.8 – 3.4 | Credencial colgante, datos de contacto |
| 03 | Formación | 3.4 – 6.6 | Maletín 3D con las 5 certificaciones reales |
| 04 | Proyectos | 6.6 – 7.1 | Transición hacia el showcase |
| 05 | Nave24 Stock | 7.1 – 8.6 | Proyecto real |
| 06 | VeeBot SaaS | 8.6 – 10.1 | Proyecto real |
| 07 | Estudio Zanacchi | 10.1 – 11.6 | Proyecto real |
| 08 | Portafolio Mel | 11.6 – 13.1 | Proyecto real |
| 09 | Consultorio Odontológico | 13.1 – 14.6 | Proyecto real |
| 10 | Garantías | 14.6 – 15.8 | Metodología de entrega |
| 11 | Contacto | 15.8 – 16.7 | CTA final |

La Dynamic Island del iPhone ofrece teletransporte directo a 5 de estos puntos; el resto del recorrido es continuo vía scroll.

## Stack tecnológico

| Categoría | Tecnología | Versión | Uso en este proyecto |
|---|---|---|---|
| Framework | [Next.js](https://nextjs.org) | 16.2 (App Router, Turbopack) | Enrutado, SSG, metadata, `next/og` |
| UI | [React](https://react.dev) | 19.2 | — |
| Lenguaje | [TypeScript](https://www.typescriptlang.org) | 5.x (estricto) | — |
| 3D | [Three.js](https://threejs.org) | 0.186 | Geometría/materiales procedurales |
| 3D | [@react-three/fiber](https://docs.pmnd.rs/react-three-fiber) | 9.8 | Puente React ↔ Three.js |
| 3D | [@react-three/drei](https://github.com/pmndrs/drei) | 10.7 | Helpers de R3F (`PerformanceMonitor`, etc.) |
| Estilos | [Tailwind CSS](https://tailwindcss.com) | v4 (CSS-first, `@theme`) | Capas DOM del recorrido |
| Animación DOM | [Motion](https://motion.dev) (`motion/react`) | 12.x (`LazyMotion`) | Copy sincronizado con scroll |
| Scroll | [Lenis](https://lenis.darkroom.engineering) | 1.3 | Scroll suave, un loop con el `Canvas` |
| SEO | [schema-dts](https://github.com/google/schema-dts) | 2.1 | JSON-LD tipado en compilación |
| Imágenes | [sharp](https://sharp.pixelplumbing.com) | 0.34 | Pipeline AVIF/WebP (`scripts/optimize-assets.mjs`) |
| Testing | [Vitest](https://vitest.dev) | 5.1 | 188 tests sobre lógica pura |
| Lint | [ESLint](https://eslint.org) | 9.x (`eslint-config-next`) | — |
| Paquetes | [pnpm](https://pnpm.io) | 12.x | Gestor de paquetes del proyecto |

## Arquitectura del código

```
src/
├── app/                   # App Router: layout, page, metadata, sitemap/robots, OG images
│   └── projects/[id]/     # Página de detalle por proyecto (SSG)
├── content/               # Los datos reales: proyectos, certificaciones, perfil, copy ES/EN
├── views/
│   ├── home/              # El recorrido 3D: ExperienceShell + un componente por capítulo
│   └── project/           # Vista de detalle de un proyecto
├── components/
│   ├── three/              # La escena: Stage, cámara, materiales, texturas, maletín, certificados
│   ├── macbook/             # MacBook procedural + lo que se renderiza en su pantalla
│   ├── iphone-island/       # iPhone procedural + Dynamic Island
│   ├── navigation/          # Navbar, footer condicional
│   └── ui/                  # Bottom sheets, loading state, componentes compartidos
├── features/
│   ├── scroll/               # scrollStore — estado de scroll, sin React
│   ├── choreography/          # Keyframes, springs, encuadre de cámara — todo puro
│   ├── chapters/               # Lógica propia de cada capítulo (vuelo de certificados, pipeline, etc.)
│   └── navigation/              # Teletransporte / Dynamic Island
├── lib/
│   ├── seo/                   # JSON-LD, metadata
│   ├── security/                # CSP, cabeceras HTTP
│   ├── math/                     # Easing, clamps — funciones puras
│   └── three/                     # Utilidades de geometría/Three.js compartidas
├── i18n/                    # Locale (ES/EN) vía contexto de cliente, sin enrutado por idioma
├── hooks/                   # useViewportProfile y demás hooks compartidos
├── config/                  # Constantes del recorrido (capítulos, calidad, sitio)
└── types/                   # Tipos compartidos de contenido
```

La separación entre `features/` (lógica pura, sin React, 100% testeable) y `components/` (el árbol de React/Three.js que la consume) es deliberada: casi toda la coreografía del recorrido — springs, easing, encuadre de cámara, matemática de scroll — se puede testear sin montar un solo componente.

Documentación adicional:
- `docs/next16-notes.md` — hallazgos verificados de la API real de Next 16 contra el código fuente instalado, no de memoria.
- `IMPLEMENTATION_PLAN.md` — el plan de rediseño completo que este repo ejecutó módulo por módulo.

## Empezar

**Requisitos:**
- [Node.js](https://nodejs.org) 20 o superior.
- [pnpm](https://pnpm.io) — gestor de paquetes del proyecto (ver abajo si no lo tenés instalado).

```bash
# Si no tenés pnpm instalado todavía:
corepack enable
corepack prepare pnpm@12 --activate

# Clonar e instalar
git clone git@github.com:Izan0501/portafolio.git
cd portafolio
pnpm install

# Levantar el servidor de desarrollo
pnpm run dev
```

El sitio queda disponible en `http://localhost:3000`.

> **Nota sobre `sharp`:** este proyecto permite explícitamente que `sharp` ejecute su script de compilación nativa durante `pnpm install` (`pnpm-workspace.yaml`, clave `allowBuilds`) — pnpm bloquea los scripts de build de dependencias por defecto como medida de seguridad. Sin este permiso, `pnpm run optimize-assets` fallaría al no tener el binario nativo de `sharp` disponible.

## Scripts disponibles

```bash
pnpm run dev              # servidor de desarrollo (Turbopack)
pnpm run build            # build de producción
pnpm run start            # sirve el build de producción
pnpm run lint             # eslint
pnpm run test             # vitest (funciones puras de choreography/scroll/seo/security)
pnpm run analyze          # build con @next/bundle-analyzer
pnpm run optimize-assets  # pipeline sharp (AVIF/WebP) sobre assets-src/
```

## Variables de entorno

| Variable | Uso |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Dominio propio, si existe. Sin esta variable, la URL del sitio cae a la URL de producción de Vercel y, en local, a `http://localhost:3000`. |
| `ANALYZE` | `true` activa `@next/bundle-analyzer` en `next.config.ts` (usado por `pnpm run analyze`). |

Ninguna variable de entorno es obligatoria para correr el proyecto en local.

## Calidad & testing

```bash
pnpm run lint   # 0 errores
pnpm run test   # 188/188 tests
pnpm run build  # build de producción limpio
npx tsc --noEmit  # TypeScript estricto, 0 errores
```

Los tests cubren exclusivamente lógica pura y determinística — sin mocks de React ni de Three.js: coreografía de cámara y springs, matemática de scroll y capítulos, construcción de CSP/cabeceras de seguridad, y los builders de JSON-LD/metadata.

## Rendimiento adaptativo

En lugar de clasificar el hardware una sola vez al cargar (`detect-gpu`) y confiar ciegamente en esa heurística durante toda la sesión, la escena ajusta el `devicePixelRatio` y activa/desactiva calidad en base al **framerate real, medido en vivo** con el `<PerformanceMonitor>` de `@react-three/drei` — sin esa heurística decidiendo por adelantado qué dispositivos "se lo merecen". Esto evita el caso real de un dispositivo mal clasificado por la detección estática quedando atascado en baja calidad (o exigido de más) durante todo el recorrido.

## Seguridad

La Content-Security-Policy (`src/lib/security/csp.ts`) está **activa por defecto** (bloqueante, no Report-Only). `script-src` usa `'unsafe-inline'` en lugar de un nonce por request — un nonce real fuerza renderizado dinámico en Next 16, lo que le costaría el prerenderizado estático (SSG) a `/` y `/projects/[id]`. Cabeceras de seguridad HTTP adicionales se configuran en `next.config.ts`. ESLint tiene activa `react/jsx-no-target-blank`, que impide cualquier link externo sin `rel="noopener noreferrer"`.

## SEO & datos estructurados

- Metadata completa (título, descripción, Open Graph, Twitter Card) por página, en `src/lib/seo/metadata.ts`.
- Imágenes Open Graph generadas dinámicamente en build (`next/og`) — una por idioma en `/`, una por proyecto en `/projects/[id]`.
- JSON-LD tipado con `schema-dts` (`src/lib/seo/jsonld.ts`): `Person`, `ProfilePage`, `WebSite`, y cada proyecto como `CreativeWork`.
- `sitemap.xml` y `robots.txt` generados por el App Router (`src/app/sitemap.ts`, `src/app/robots.ts`).

## Internacionalización

Español e inglés, sin enrutado por idioma: las URLs se mantienen siempre como `/` y `/projects/[id]`. El locale activo vive en contexto de cliente + `localStorage` (`src/i18n/`), detectado por idioma del navegador en el primer mount y conmutable desde la Dynamic Island. El servidor siempre renderiza en español — el swap ocurre después de montar, para no generar un mismatch de hidratación.

## Deploy

Pensado para [Vercel](https://vercel.com/new), sin configuración adicional más allá de las variables de entorno de arriba. Vercel detecta `pnpm` automáticamente a partir de `pnpm-lock.yaml` — no requiere ningún ajuste manual de "Install Command".

## Contacto

**Ivo Zanacchi** — Full-Stack Developer, Tucumán, Argentina

- GitHub: [github.com/Izan0501](https://github.com/Izan0501)
- LinkedIn: [ivo-zanacchi](https://www.linkedin.com/in/ivo-zanacchi-87822326a)
