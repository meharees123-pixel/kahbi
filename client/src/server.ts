import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { join } from 'node:path';
import { env } from 'node:process';
import { blogArticles, cuisinePages, locationPages, publicSeoPages } from './app/marketplace/public-content';

const browserDistFolder = join(import.meta.dirname, '../browser');
const siteOrigin = 'https://kabhiofficial.com';

const app = express();
const angularApp = new AngularNodeAppEngine();
const apiUpstream = new URL(env['API_UPSTREAM'] || 'http://127.0.0.1:3000');

function escapeXml(value: string): string {
  const replacements: Record<string, string> = {
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&apos;',
    '"': '&quot;',
  };
  return value.replace(/[<>&'"]/g, (character) => replacements[character] || character);
}

function slugify(value: string): string {
  return value.normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'restaurant';
}

async function getSeoSitemapEntries(type: 'restaurants' | 'dishes', maxEntries: number): Promise<{ id: string; name: string; updatedAt: string | null; restaurantId?: string }[]> {
  const entries: { id: string; name: string; updatedAt: string | null; restaurantId?: string }[] = [];
  let cursor = '';
  const seenCursors = new Set<string>();

  while (entries.length < maxEntries) {
    const url = new URL('/api/public/seo/index', apiUpstream);
    url.searchParams.set('type', type);
    if (cursor) url.searchParams.set('after', cursor);
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`SEO index request returned ${response.status}.`);
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new Error('SEO index response was invalid.');
    }
    const page = payload as { items?: unknown; nextCursor?: unknown };
    if (!Array.isArray(page.items) ||
      !(page.nextCursor === null || (typeof page.nextCursor === 'string' && /^[a-f\d]{24}$/i.test(page.nextCursor)))) {
      throw new Error('SEO index response was incomplete.');
    }
    for (const item of page.items) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const entry = item as { id?: unknown; name?: unknown; updatedAt?: unknown; restaurantId?: unknown };
      if (typeof entry.id !== 'string' || !/^[a-f\d]{24}$/i.test(entry.id) || typeof entry.name !== 'string') continue;
      if (type === 'dishes' && (typeof entry.restaurantId !== 'string' || !/^[a-f\d]{24}$/i.test(entry.restaurantId))) continue;
      entries.push({
        id: entry.id,
        name: entry.name,
        updatedAt: typeof entry.updatedAt === 'string' && Number.isFinite(Date.parse(entry.updatedAt))
          ? new Date(entry.updatedAt).toISOString()
          : null,
        ...(type === 'dishes' ? { restaurantId: entry.restaurantId as string } : {}),
      });
    }
    if (page.nextCursor === null || entries.length >= maxEntries) return entries;
    if (seenCursors.has(page.nextCursor)) throw new Error('SEO index pagination repeated a cursor.');
    seenCursors.add(page.nextCursor);
    cursor = page.nextCursor;
  }
  return entries;
}

app.get('/robots.txt', (_req, res) => {
  res.type('text/plain').set('Cache-Control', 'public, max-age=3600').send([
    'User-agent: *',
    'Allow: /',
    'Disallow: /app/',
    'Disallow: /partner/',
    'Disallow: /admin/',
    'Disallow: /login/',
    'Disallow: /activate-restaurant',
    `Sitemap: ${siteOrigin}/sitemap.xml`,
    '',
  ].join('\n'));
});

app.get('/sitemap.xml', async (_req, res) => {
  try {
    const staticPaths = [
      '/',
      '/marketplace',
      '/restaurants',
      '/cuisines',
      '/locations',
      '/marketplace-chat',
      '/explore',
      '/blog',
      '/privacy-policy',
      '/terms-and-conditions',
      '/platform-policies',
      '/cookie-policy',
      '/data-deletion',
      '/whatsapp-policy',
      '/restaurant-partner-terms',
      '/refund-cancellation-policy',
      ...cuisinePages.map((cuisine) => `/cuisine/${cuisine.slug}`),
      ...locationPages.map((location) => `/location/${location.slug}`),
      ...blogArticles.map((article) => `/blog/${article.slug}`),
      ...publicSeoPages.map((page) => `/${page.slug}`),
    ];
    const uniqueStaticPaths = [...new Set(staticPaths)];
    const urls = uniqueStaticPaths.map((path) => `<url><loc>${escapeXml(`${siteOrigin}${path}`)}</loc></url>`);
    const maxDynamicEntries = Math.floor((49999 - uniqueStaticPaths.length) / 2);
    const [restaurants, dishes] = await Promise.all([
      getSeoSitemapEntries('restaurants', maxDynamicEntries),
      getSeoSitemapEntries('dishes', maxDynamicEntries),
    ]);
    for (const restaurant of restaurants) {
      const path = `/restaurant/${slugify(restaurant.name)}-${restaurant.id}`;
      const lastmod = restaurant.updatedAt ? `<lastmod>${restaurant.updatedAt}</lastmod>` : '';
      urls.push(`<url><loc>${escapeXml(`${siteOrigin}${path}`)}</loc>${lastmod}</url>`);
    }
    for (const dish of dishes) {
      const path = `/dish/${slugify(dish.name)}-${dish.restaurantId}-${dish.id}`;
      const lastmod = dish.updatedAt ? `<lastmod>${dish.updatedAt}</lastmod>` : '';
      urls.push(`<url><loc>${escapeXml(`${siteOrigin}${path}`)}</loc>${lastmod}</url>`);
    }
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`;
    res.type('application/xml').set('Cache-Control', 'public, max-age=900, stale-while-revalidate=3600').send(sitemap);
  } catch (error) {
    console.error('Marketplace sitemap generation failed:', error instanceof Error ? error.message : 'Unknown error');
    res.status(502).type('text').send('The marketplace sitemap is temporarily unavailable.');
  }
});

app.use('/api', (req, res, next) => {
  const headers = { ...req.headers };
  delete headers.host;
  delete headers.origin;
  delete headers.connection;
  const requestOptions = {
    protocol: apiUpstream.protocol,
    hostname: apiUpstream.hostname,
    port: apiUpstream.port || undefined,
    method: req.method,
    path: req.originalUrl,
    headers,
  };
  const makeRequest = apiUpstream.protocol === 'https:' ? httpsRequest : httpRequest;
  const upstreamRequest = makeRequest(requestOptions, (upstreamResponse) => {
    if (!upstreamResponse.statusCode) {
      next(new Error('The API upstream returned no HTTP status.'));
      return;
    }
    res.writeHead(upstreamResponse.statusCode, upstreamResponse.headers);
    upstreamResponse.pipe(res);
  });
  upstreamRequest.on('error', (error) => {
    if (res.headersSent) res.destroy(error);
    else next(error);
  });
  req.on('aborted', () => upstreamRequest.destroy());
  req.pipe(upstreamRequest);
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || env['pm_id']) {
  const port = env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
