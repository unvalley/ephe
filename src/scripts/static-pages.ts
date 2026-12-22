import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { type Plugin, runnerImport } from "vite";

const HOME_TITLE = "Ephe - Ephemeral Markdown Paper";
const HOME_DESCRIPTION =
  "Ephe is a free, open-source Markdown paper for daily todos and thoughts. One clean page in your browser. No installs, no sign-up.";
const LANDING_TITLE = "About Ephe - A Simple Markdown Todo and Notes Page";
const LANDING_DESCRIPTION =
  "Most todo and note apps are overloaded. Ephe gives you just one Markdown page to organize your day. Free, open source, and no sign-up.";

// Fail the build when index.html drifts, rather than silently shipping wrong metadata
const replaceOrThrow = (html: string, pattern: string | RegExp, replacement: string): string => {
  const replaced = html.replaceAll(
    typeof pattern === "string" ? pattern : new RegExp(pattern.source, "g"),
    () => replacement,
  );
  if (replaced === html) {
    throw new Error(`static-pages: ${pattern} not found in index.html`);
  }
  return replaced;
};

const JSON_LD = /\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/;
const NOSCRIPT = /\s*<noscript>[\s\S]*?<\/noscript>/;
const CANONICAL = '<link rel="canonical" href="https://ephe.app/" />';

const toLandingHtml = (indexHtml: string, landingMarkup: string): string =>
  [
    [HOME_TITLE, LANDING_TITLE],
    [HOME_DESCRIPTION, LANDING_DESCRIPTION],
    [CANONICAL, '<link rel="canonical" href="https://ephe.app/landing" />'],
    ['property="og:url" content="https://ephe.app/"', 'property="og:url" content="https://ephe.app/landing"'],
    [JSON_LD, ""],
    [NOSCRIPT, ""],
    ['<div id="root"></div>', `<div id="root">${landingMarkup}</div>`],
  ].reduce<string>((html, [from, to]) => replaceOrThrow(html, from, to as string), indexHtml);

const toNotFoundHtml = (indexHtml: string): string =>
  [
    [HOME_TITLE, "Page not found - Ephe"],
    [CANONICAL, '<meta name="robots" content="noindex" />'],
    [JSON_LD, ""],
    [NOSCRIPT, ""],
  ].reduce<string>((html, [from, to]) => replaceOrThrow(html, from, to as string), indexHtml);

/**
 * Emits landing.html and 404.html next to index.html. Cloudflare Pages serves them for
 * /landing and for unknown URLs (with a real 404 status), so crawlers get per-page
 * metadata and content without running JavaScript.
 */
export const staticPages = (): Plugin => ({
  name: "ephe:static-pages",
  apply: "build",
  enforce: "post",
  generateBundle: {
    order: "post",
    async handler(_options, bundle) {
      const index = bundle["index.html"];
      if (index?.type !== "asset") {
        throw new Error("static-pages: index.html not found in the bundle");
      }
      const indexHtml = index.source.toString();
      // Loaded through Vite because Node cannot import TSX from the config file by itself
      const { module } = await runnerImport<typeof import("../page/landing-page")>("./src/page/landing-page.tsx");
      const landingMarkup = renderToStaticMarkup(createElement(module.LandingPage));
      this.emitFile({ type: "asset", fileName: "landing.html", source: toLandingHtml(indexHtml, landingMarkup) });
      this.emitFile({ type: "asset", fileName: "404.html", source: toNotFoundHtml(indexHtml) });
    },
  },
});
