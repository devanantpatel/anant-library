export default async function handler(req, res) {
  const { url } = req.query;

  if (!url) {
    return res.status(400).json({ error: 'Missing url parameter' });
  }

  // Allow only trusted public domain book hosts
  const allowedHosts = [
    'www.gutenberg.org',
    'gutenberg.org',
    'aleph.gutenberg.org',
    'archive.org',
    'openlibrary.org',
  ];

  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    return res.status(400).json({ error: 'Invalid URL' });
  }

  const isAllowed =
    allowedHosts.includes(parsedUrl.hostname) ||
    parsedUrl.hostname.endsWith('.archive.org') ||
    parsedUrl.hostname.endsWith('.gutenberg.org');

  if (!isAllowed) {
    return res.status(403).json({ error: 'Host not allowed' });
  }

  try {
    const upstream = await fetch(url, {
      redirect: 'follow',
      headers: {
        'User-Agent': 'AnantLibrary-Reader/1.0',
      },
    });

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: `Upstream failed: ${upstream.status}` });
    }

    const arrayBuffer = await upstream.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'application/epub+zip');
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');

    return res.status(200).send(buffer);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}