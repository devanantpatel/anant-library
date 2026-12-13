import { PDFDocument } from 'pdf-lib';
import { xhrUploadWithProgress } from './transferTracker';

export async function optimizePdfIfNeeded(file, onProgress) {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf || file.size < 8 * 1024 * 1024) {
    return { file, originalBytes: file.size, finalBytes: file.size, compressed: false };
  }

  try {
    onProgress?.('Optimizing PDF structure in browser...');
    const arrayBuffer = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    pdfDoc.setProducer('AnantLibrary Optimizer');
    pdfDoc.setCreator('AnantLibrary');

    const compressedBytes = await pdfDoc.save({
      useObjectStreams: true,
      addDefaultPage: false,
    });

    if (compressedBytes.byteLength < file.size * 0.95) {
      const optimizedFile = new File([compressedBytes], file.name, {
        type: 'application/pdf',
      });
      return {
        file: optimizedFile,
        originalBytes: file.size,
        finalBytes: optimizedFile.size,
        compressed: true,
      };
    }
  } catch {
    // Fallback to original
  }

  return { file, originalBytes: file.size, finalBytes: file.size, compressed: false };
}

export async function lookupBookMetadata(rawFilename) {
  const cleanTitle = rawFilename
    .replace(/\.(pdf|epub)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  try {
    const res = await fetch(
      `https://openlibrary.org/search.json?title=${encodeURIComponent(cleanTitle)}&limit=1`
    );
    if (!res.ok) return { title: cleanTitle, author: '', coverUrl: '' };
    const data = await res.json();
    const doc = data.docs?.[0];
    if (!doc) return { title: cleanTitle, author: '', coverUrl: '' };

    return {
      title: doc.title || cleanTitle,
      author: doc.author_name?.[0] || '',
      coverUrl: doc.cover_i
        ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
        : '',
    };
  } catch {
    return { title: cleanTitle, author: '', coverUrl: '' };
  }
}

export async function uploadToPersonalGoogleDrive({
  file,
  googleToken,
  folderId,
  onProgress,
}) {
  if (!googleToken) throw new Error('Google Drive session expired. Please sign in with Google.');
  if (!folderId) throw new Error('Please link your Google Drive folder first.');

  onProgress?.(`Uploading ${file.name} to Google Drive...`);

  const metadata = { name: file.name, parents: [folderId] };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', file);

  const uploaded = await xhrUploadWithProgress({
    url: 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,webContentLink',
    headers: { Authorization: `Bearer ${googleToken}` },
    body: form,
    title: `Uploading: ${file.name}`,
  });

  if (!uploaded?.id) {
    throw new Error('Google Drive upload failed');
  }

  onProgress?.('Setting public reader permission...');
  const permRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${uploaded.id}/permissions?supportsAllDrives=true`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${googleToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone',
        allowFileDiscovery: false,
      }),
    }
  );

  if (!permRes.ok) {
    const errBody = await permRes.json().catch(() => ({}));
    throw new Error(
      errBody?.error?.message ||
        'File uploaded, but failed to set public reader permission on Google Drive.'
    );
  }

  const isImage = file.type.startsWith('image/');
  return {
    fileUrl: isImage
      ? `https://lh3.googleusercontent.com/d/${uploaded.id}=w800`
      : `https://drive.google.com/uc?export=download&id=${uploaded.id}`,
    externalRefId: uploaded.id,
    storageType: 'google_drive',
    fileSizeBytes: Number(uploaded.size || file.size),
  };
}

export async function uploadToCloudinary({ file, publicConfig, onProgress }) {
  const { cloudName, uploadPreset } = publicConfig || {};
  if (!cloudName || !uploadPreset) {
    throw new Error('Cloudinary credentials not configured.');
  }

  onProgress?.(`Uploading ${file.name} to Cloudinary...`);
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);

  const resourceType = file.type.startsWith('image/') ? 'image' : 'raw';
  const data = await xhrUploadWithProgress({
    url: `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
    body: formData,
    title: `Uploading: ${file.name}`,
  });

  return {
    fileUrl: data.secure_url,
    externalRefId: data.public_id || '',
    storageType: 'cloudinary',
    fileSizeBytes: Number(data.bytes || file.size),
  };
}

export async function uploadToSupabaseBucket({ file, publicConfig, onProgress }) {
  const { supabaseUrl, bucketName, anonKey } = publicConfig || {};
  if (!supabaseUrl || !bucketName || !anonKey) {
    throw new Error('Supabase storage credentials incomplete.');
  }

  onProgress?.(`Uploading ${file.name} to Supabase Storage...`);
  const cleanName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const cleanBase = supabaseUrl.replace(/\/+$/, '');

  await xhrUploadWithProgress({
    url: `${cleanBase}/storage/v1/object/${bucketName}/${cleanName}`,
    headers: {
      Authorization: `Bearer ${anonKey}`,
      apikey: anonKey,
      'Content-Type': file.type || 'application/octet-stream',
    },
    body: file,
    title: `Uploading: ${file.name}`,
  });

  return {
    fileUrl: `${cleanBase}/storage/v1/object/public/${bucketName}/${cleanName}`,
    externalRefId: cleanName,
    storageType: 'supabase',
    fileSizeBytes: file.size,
  };
}

// Resize & convert cover image to lightweight WebP/JPEG data URL fallback (when Direct Link mode is used)
export function compressCoverImageToDataUrl(imageFile, maxWidth = 480) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(imageFile);
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL('image/webp', 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Invalid image file'));
    };
    img.src = objectUrl;
  });
}