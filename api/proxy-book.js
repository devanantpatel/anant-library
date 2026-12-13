function extractGoogleDriveFileId(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (!u.hostname.includes('google.com')) return null;

    const idParam = u.searchParams.get('id');
    if (idParam) return idParam;

    const match = u.pathname.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (match?.[1]) return match[1];
  } catch {
    return null;
  }
  return null;
}

async function fetchGoogleDriveBinary(fileId) {
  const apiKey = (process.env.GOOGLE_API_KEY || '').trim();

  // 1. Try Official Google Drive v3 Media Endpoint first
  if (apiKey) {
    const apiMediaUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?alt=media&key=${encodeURIComponent(apiKey)}`;

    const apiRes = await fetch(apiMediaUrl, {
      headers: {
        Accept: 'application/pdf,application/epub+zip,application/octet-stream,*/*',
      },
    });

    if (apiRes.ok) {
      return apiRes;
    }
  }

  // 2. Fallback to Google UserContent CDN with confirm=t
  const directCdnUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(
    fileId
  )}&export=download&authuser=0&confirm=t`;

  let res = await fetch(directCdnUrl, {
    redirect: 'follow',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
      Accept: 'application/pdf,application/epub+zip,application/octet-stream,*/*',
    },
  });

  const cType = res.headers.get('content-type') || '';
  if (cType.includes('text/html')) {
    const html = await res.text();

    // Check if Google Drive returned a login/access-denied page
    if (html.includes('ServiceLogin') || html.includes('accounts.google.com')) {
      throw new Error(
        'This Google Drive file is Restricted (Private). Open Google Drive -> Share -> Change to "Anyone with the link".'
      );
    }

    // Extract confirm & uuid hidden inputs from Google virus-scan warning page
    const confirmMatch =
      html.match(/name="confirm"\s+value="([^"]+)"/i) ||
      html.match(/confirm=([0-9A-Za-z_-]+)/i);
    const uuidMatch = html.match(/name="uuid"\s+value="([^"]+)"/i);

    if (confirmMatch?.[1]) {
      const retryUrl = new URL('https://drive.usercontent.google.com/download');
      retryUrl.searchParams.set('id', fileId);
      retryUrl.searchParams.set('export', 'download');
      retryUrl.searchParams.set('confirm', confirmMatch[1]);
      if (uuidMatch?.[1]) retryUrl.searchParams.set('uuid', uuidMatch[1]);

      res = await fetch(retryUrl.toString(), {
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
        },
      });
    } else {
      throw new Error(
        'Google Drive returned a webpage instead of the file. Make sure the file is shared as "Anyone with the link".'
      );
    }
  }

  return res;
}

export default async function handler(req, res) {
  const targetUrl = req.query?.url;
  if (!targetUrl) {
    return res.status(400).json({ error: 'Missing url parameter' });
  }

  let parsed;
  try {
    parsed = new URL(targetUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return res.status(400).json({ error: 'Invalid protocol' });
    }
  } catch {
    return res.status(400).json({ error: 'Invalid URL' });
  }

  try {
    const driveFileId = extractGoogleDriveFileId(parsed.toString());

    const upstream = driveFileId
      ? await fetchGoogleDriveBinary(driveFileId)
      : await fetch(parsed.toString(), {
          redirect: 'follow',
          headers: {
            'User-Agent': 'AnantLibrary-Reader/1.0 (+https://anant-library.vercel.app)',
            Accept: 'application/epub+zip,application/pdf,application/octet-stream,*/*',
          },
        });

    if (!upstream.ok) {
      return res
        .status(upstream.status)
        .json({ error: `Upstream server returned ${upstream.status}` });
    }

    const arrayBuffer = await upstream.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const headPreview = buffer.subarray(0, 120).toString('utf8').trimStart().toLowerCase();
    if (headPreview.startsWith('<!doctype') || headPreview.startsWith('<html')) {
      return res.status(422).json({
        error:
          'Google Drive file is Restricted (Private) or not publicly shared. Set file access to "Anyone with the link" in Google Drive.',
      });
    }

    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=86400');

    res.status(200).send(buffer);
  } catch (err) {
    res.status(502).json({ error: err.message || 'Failed to fetch book from storage' });
  }
}