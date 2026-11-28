const origin = 'https://ally-community.pages.dev';
const publicPosts = "FROM posts p JOIN categories c ON c.id = p.category WHERE p.status = 'public' AND c.hidden = 0";
const sitemapHeaders = {
  'Content-Type': 'application/xml; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);

  if (url.hostname === 'ally-community.pages.dev' && url.pathname === '/' &&
      ['GET', 'HEAD'].includes(request.method)) {
    const destination = new URL('https://ally-community-prueba-acceso.brunoceuta1998.workers.dev/');
    destination.search = url.search;
    return new Response(null, {
      status: 307,
      headers: { Location: destination.href, 'Cache-Control': 'no-store' },
    });
  }
  if (!['GET', 'HEAD'].includes(request.method)) return next();

  if (url.pathname === '/sitemap.xml') {
    try {
      const { results } = await env.DB.prepare(
        `SELECT p.id ${publicPosts} ORDER BY p.id DESC LIMIT 49999`
      ).all();
      const locations = ['/', ...results.map(({ id }) => '/?post=' + id)];
      const entries = locations.map(path => `  <url><loc>${origin}${path}</loc></url>`);
      const xml = ['<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...entries, '</urlset>', ''].join('\n');
      return new Response(request.method === 'HEAD' ? null : xml, { headers: sitemapHeaders });
    } catch {
      return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
  }

  if (url.pathname !== '/' || !url.searchParams.has('post')) return next();
  const response = await next();
  if (!response.ok) return response;

  const id = url.searchParams.get('post');
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store');
  headers.delete('ETag');
  headers.delete('Content-Length');
  let post;
  try {
    if (/^[1-9][0-9]*$/.test(id) && Number.isSafeInteger(Number(id))) {
      post = await env.DB.prepare(`SELECT p.title, p.body ${publicPosts} AND p.id = ?`)
        .bind(Number(id)).first();
    }
  } catch {
    return new Response(response.body, { status: 503, headers });
  }

  // Keep the interactive shell available to authors viewing their pending posts.
  if (!post) {
    headers.set('X-Robots-Tag', 'noindex');
    return new Response(response.body, { status: 404, headers });
  }

  const canonical = origin + '/?post=' + id;
  const description = post.body.replace(/\s+/g, ' ').trim().slice(0, 160) || post.title;
  const title = post.title + ' · Ally Community';
  return new HTMLRewriter()
    .on('title', { element: element => element.setInnerContent(title) })
    .on('meta[name="description"]', { element: element => element.setAttribute('content', description) })
    .on('link[rel="canonical"]', { element: element => element.setAttribute('href', canonical) })
    .on('#feed', { element: element => element.setAttribute('hidden', '') })
    .on('#thread', { element: element => {
      element.removeAttribute('hidden');
      element.append('<article>', { html: true });
      element.append('<h1>', { html: true });
      element.append(post.title);
      element.append('</h1><p>', { html: true });
      element.append(post.body);
      element.append('</p></article>', { html: true });
    } })
    .transform(new Response(response.body, { headers }));
}
