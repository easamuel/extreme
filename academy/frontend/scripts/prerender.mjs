import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const ssrDir = path.join(rootDir, 'dist-ssr');

const PUBLIC_ROUTES = [
  '/',
  '/programmes',
  '/programmes/ai-software-development',
  '/programmes/ai-automation',
  '/programmes/product-management',
  '/programmes/no-code-web-development',
  '/programmes/frontend-development',
  '/programmes/backend-development',
  '/programmes/social-media-management',
  '/platform',
  '/how-it-works',
  '/pricing',
  '/about',
  '/refunds',
  '/terms',
  '/privacy',
  '/guides',
  '/guides/tech-skills-to-learn-in-nigeria-2027',
  '/guides/frontend-vs-backend-development',
  '/guides/learn-backend-development-nigeria',
  '/guides/switch-to-tech-without-cs-degree-nigeria',
  '/guides/1-on-1-mentorship-vs-self-learning-tutorials',
  '/partners',
  '/scholarship',
  '/404',
];

function escapeAttr(val) {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeText(val) {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function applySeoToTemplate(template, seo) {
  if (!seo) return template;

  const robotsContent = seo.noindex
    ? 'noindex, nofollow'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  let out = template;
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeText(seo.title)}</title>`);
  out = out.replace(
    /<meta\s+name="description"[\s\S]*?\/>/i,
    `<meta name="description" content="${escapeAttr(seo.description)}" />`
  );
  out = out.replace(
    /<meta\s+name="robots"[\s\S]*?\/>/i,
    `<meta name="robots" content="${escapeAttr(robotsContent)}" />`
  );
  out = out.replace(
    /<link\s+rel="canonical"[\s\S]*?\/>/i,
    `<link rel="canonical" href="${escapeAttr(seo.canonicalUrl)}" />`
  );
  const socialTitle = seo.socialTitle || seo.title;
  out = out.replace(
    /<meta\s+itemprop="name"[\s\S]*?\/>/i,
    `<meta itemprop="name" content="${escapeAttr(socialTitle)}" />`
  );
  out = out.replace(
    /<meta\s+itemprop="description"[\s\S]*?\/>/i,
    `<meta itemprop="description" content="${escapeAttr(seo.socialDescription)}" />`
  );
  out = out.replace(
    /<meta\s+itemprop="image"[\s\S]*?\/>/i,
    `<meta itemprop="image" content="${escapeAttr(seo.ogImage)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:url"[\s\S]*?\/>/i,
    `<meta property="og:url" content="${escapeAttr(seo.canonicalUrl)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:title"[\s\S]*?\/>/i,
    `<meta property="og:title" content="${escapeAttr(socialTitle)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:description"[\s\S]*?\/>/i,
    `<meta property="og:description" content="${escapeAttr(seo.socialDescription)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:image"[\s\S]*?\/>/i,
    `<meta property="og:image" content="${escapeAttr(seo.ogImage)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:image:secure_url"[\s\S]*?\/>/i,
    `<meta property="og:image:secure_url" content="${escapeAttr(seo.ogImage)}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:url"[\s\S]*?\/>/i,
    `<meta name="twitter:url" content="${escapeAttr(seo.canonicalUrl)}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
    `<meta name="twitter:title" content="${escapeAttr(socialTitle)}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
    `<meta name="twitter:description" content="${escapeAttr(seo.socialDescription)}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:image"[\s\S]*?\/>/i,
    `<meta name="twitter:image" content="${escapeAttr(seo.ogImage)}" />`
  );

  if (seo.jsonLdString) {
    const safeJson = seo.jsonLdString.replace(/<\/script>/gi, '<\\/script>');
    out = out.replace(
      '</head>',
      `    <script type="application/ld+json" data-seo-jsonld="route">${safeJson}</script>\n  </head>`
    );
  }

  return out;
}

async function run() {
  const ssrEntry = path.join(ssrDir, 'entry-prerender.js');
  if (!fs.existsSync(ssrEntry)) {
    throw new Error(`SSR entry not found at ${ssrEntry}`);
  }

  const baseTemplate = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  // Preserve clean SPA shell for authenticated & dynamic routes (/dashboard, /admin, /tutor, /checkout, etc.)
  fs.writeFileSync(path.join(distDir, 'app-shell.html'), baseTemplate, 'utf8');

  const { renderRoute } = await import(pathToFileURL(ssrEntry).href);

  for (const route of PUBLIC_ROUTES) {
    const { html, seo } = renderRoute(route);
    let pageHtml = applySeoToTemplate(baseTemplate, seo);
    pageHtml = pageHtml.replace('<div id="root"></div>', `<div id="root">${html}</div>`);

    let outPath;
    if (route === '/') {
      outPath = path.join(distDir, 'index.html');
    } else if (route === '/404') {
      outPath = path.join(distDir, '404.html');
    } else {
      const dir = path.join(distDir, route.replace(/^\//, ''));
      fs.mkdirSync(dir, { recursive: true });
      outPath = path.join(dir, 'index.html');
    }

    fs.writeFileSync(outPath, pageHtml, 'utf8');
    console.log(`[prerender] ${route} -> ${path.relative(distDir, outPath)} (${html.length} chars)`);
  }

  // Clean up temporary SSR bundle
  fs.rmSync(ssrDir, { recursive: true, force: true });
}

run().catch((err) => {
  console.error('[prerender] Failed:', err);
  process.exit(1);
});
