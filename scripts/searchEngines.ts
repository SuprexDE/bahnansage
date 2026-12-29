import type { HtmlTagDescriptor, Plugin } from "vite";

const summary =
  "Build your own German railway announcements from real recordings.";

function addressOf(siteUrl: string): string {
  const { protocol, origin } = new URL(siteUrl);
  if (protocol !== "https:" && protocol !== "http:") {
    throw new Error("SITE_URL has to start with https://");
  }
  return `${origin}/`;
}

function tagsFor(address: string, page: string): HtmlTagDescriptor[] {
  const property = (name: string, content: string): HtmlTagDescriptor => ({
    tag: "meta",
    attrs: { property: name, content },
    injectTo: "head",
  });
  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Bahnansage",
    alternateName: new URL(address).hostname,
    url: address,
  };
  const application = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Bahnansage",
    url: address,
    description: summary,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
  };
  return [
    {
      tag: "link",
      attrs: { rel: "canonical", href: page },
      injectTo: "head",
    },
    property("og:url", page),
    property("og:image", `${address}preview.png`),
    property("og:image:width", "1200"),
    property("og:image:height", "630"),
    {
      tag: "script",
      attrs: { type: "application/ld+json" },
      children: JSON.stringify([website, application]),
      injectTo: "head",
    },
  ];
}

export const germanPage = "bahnhofsansagen.html";

const hiddenTag: HtmlTagDescriptor = {
  tag: "meta",
  attrs: { name: "robots", content: "noindex" },
  injectTo: "head",
};

export function searchEngines(siteUrl: string | undefined): Plugin {
  const address =
    siteUrl === undefined || siteUrl === "" ? null : addressOf(siteUrl);
  return {
    name: "search-engines",
    transformIndexHtml: (_, { path }) =>
      address === null
        ? [hiddenTag]
        : tagsFor(
            address,
            `${address}${path.replace(/^\/(index\.html)?/, "")}`,
          ),
    generateBundle() {
      const rules = [
        "User-agent: *",
        "Disallow: /api/",
        "Disallow: /recordings/",
      ];
      if (address !== null) {
        rules.push("", `Sitemap: ${address}sitemap.xml`);
        const locations = ["", germanPage]
          .map((page) => `<url><loc>${address}${page}</loc></url>`)
          .join("");
        this.emitFile({
          type: "asset",
          fileName: "sitemap.xml",
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${locations}</urlset>\n`,
        });
      }
      this.emitFile({
        type: "asset",
        fileName: "robots.txt",
        source: `${rules.join("\n")}\n`,
      });
    },
  };
}
