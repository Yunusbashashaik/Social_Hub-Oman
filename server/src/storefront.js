import fs from 'node:fs/promises';
import path from 'node:path';

// Both storage modes embed only the public catalog. The API refreshes it after mount.
export async function sendStorefront(req, res, dist, publicServices) {
  let html = await fs.readFile(path.join(dist, 'index.html'), 'utf8');
  if (/^\/complaint\/?$/.test(req.path)) {
    html = html.replaceAll('https://socialhubomr.com/"', 'https://socialhubomr.com/complaint"')
      .replace(/<title>.*?<\/title>/, '<title>Submit a Complaint — Social Hub Oman</title>')
      .replace(/<meta name="description"[^>]*>/, '<meta name="description" content="Contact Social Hub Oman about an issue with your subscription." />')
      .replace(/<link rel="preload" as="image"[^>]*>/g, '');
    return res.set('Cache-Control', 'no-store').type('html').send(html);
  }
  let catalog = null;
  try { catalog = await publicServices(); }
  catch (error) { console.error('Initial catalog unavailable:', error.code || error.name); }
  const json = JSON.stringify(catalog).replace(/</g, '\\u003c');
  const bootstrap = '<script type="application/json" id="initial-public-catalog">' + json + '</script>';
  res.set('Cache-Control', 'no-store').type('html').send(html.replace('<head>', () => '<head>' + bootstrap));
}
