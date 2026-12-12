export default async function handler(req, res) {
  const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
  const fileId = req.query.file_id;

  if (!BOT_TOKEN || !fileId) {
    return res.status(400).json({ error: 'Missing file_id or server config' });
  }

  try {
    const infoRes = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/getFile?file_id=${encodeURIComponent(fileId)}`
    );
    const infoData = await infoRes.json();

    if (!infoData.ok || !infoData.result?.file_path) {
      return res.status(404).json({
        error: infoData.description || 'Telegram file not found or exceeds 20MB Bot API limit',
      });
    }

    const filePath = infoData.result.file_path;
    const downloadUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}`;

    const fileRes = await fetch(downloadUrl);
    if (!fileRes.ok) {
      return res.status(502).json({ error: 'Failed to download file stream from Telegram' });
    }

    const contentType = filePath.toLowerCase().endsWith('.pdf')
      ? 'application/pdf'
      : 'application/epub+zip';

    const arrayBuffer = await fileRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', buffer.length);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.end(buffer);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'File proxy error' });
  }
}