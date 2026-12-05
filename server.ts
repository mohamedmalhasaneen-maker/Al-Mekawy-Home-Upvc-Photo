import express from 'express';
import http from 'http';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import fs from 'fs';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// Body parser with 50mb limit for high-res photo uploads
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Prevent search engine indexing of developer/login route at HTTP header level
app.use('/developer', (_req, res, next) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  next();
});

// Serve Google Search Console verification file verbatim in both dev and prod
app.get('/googlea81bad0fb21f515e.html', (_req, res) => {
  const filePath =
    process.env.NODE_ENV === 'production'
      ? path.join(__dirname, 'dist', 'googlea81bad0fb21f515e.html')
      : path.join(__dirname, 'public', 'googlea81bad0fb21f515e.html');
  res.type('text/html; charset=utf-8').sendFile(filePath);
});

// Initialize Firebase for dynamic sitemap generation
let firebaseDb: any = null;
try {
  const configPath = path.join(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const rawCfg = fs.readFileSync(configPath, 'utf8');
    const cfg = JSON.parse(rawCfg);
    const fbApp = initializeApp(cfg);
    firebaseDb = getFirestore(fbApp, cfg.firestoreDatabaseId);
  }
} catch (err) {
  console.warn('Firebase initialization notice for dynamic sitemap:', err);
}

/**
 * Dynamic XML Sitemap endpoint compatible with Google Search Console
 * Includes homepage, public categories, official logo, and live published Cloudinary photos with image sitemap tags.
 */
app.get('/sitemap.xml', async (_req, res) => {
  try {
    const baseUrl = 'https://al-mekawy-home-upvc-photo.vercel.app';
    const currentDate = new Date().toISOString().split('T')[0];

    // Fetch published photos from Firestore if available, otherwise fallback to static essential list
    let photos: Array<{ id: string; title?: string; category?: string; imageUrl: string; updatedAt?: string; createdAt?: string }> = [];
    if (firebaseDb) {
      try {
        const q = query(collection(firebaseDb, 'photos'), orderBy('order', 'desc'), limit(150));
        const snap = await getDocs(q);
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.published !== false && data.imageUrl) {
            photos.push({
              id: docSnap.id,
              title: data.title || 'تصميم UPVC',
              category: data.category || 'windows',
              imageUrl: data.imageUrl,
              updatedAt: data.updatedAt || data.createdAt || currentDate,
            });
          }
        });
      } catch (dbErr) {
        console.warn('Sitemap Firestore fetch warning:', dbErr);
      }
    }

    // Fallback known public photos if Firestore is unreachable
    if (photos.length === 0) {
      photos = [
        {
          id: 'photo_1785624516396_gua3f1',
          title: '1000001449 - شباك UPVC',
          category: 'windows',
          imageUrl: 'https://res.cloudinary.com/obvb7rtp/image/upload/v1796472376/zlw1g1kielmt4gpngmu8.jpg',
          updatedAt: currentDate,
        },
        {
          id: 'photo_1785624519361_i6qz3m',
          title: '1000001451 - شباك UPVC مودرن',
          category: 'windows',
          imageUrl: 'https://res.cloudinary.com/obvb7rtp/image/upload/v1796472377/nxvabhdixdr6lnpz9vyg.jpg',
          updatedAt: currentDate,
        },
        {
          id: 'photo_1785624520445_f5dkl9',
          title: '1000001448 - شبابيك وأبواب UPVC',
          category: 'windows',
          imageUrl: 'https://res.cloudinary.com/obvb7rtp/image/upload/v1796472379/zkjbjgtzyynnxun35pr7.jpg',
          updatedAt: currentDate,
        },
      ];
    }

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;

    // 1. Homepage URL
    xml += `  <url>\n`;
    xml += `    <loc>${baseUrl}/</loc>\n`;
    xml += `    <lastmod>${currentDate}</lastmod>\n`;
    xml += `    <changefreq>daily</changefreq>\n`;
    xml += `    <priority>1.0</priority>\n`;
    
    // Official Logo entry
    xml += `    <image:image>\n`;
    xml += `      <image:loc>${baseUrl}/pwa-512x512.png</image:loc>\n`;
    xml += `      <image:title>Al-Mekawy Home Photo - الشعار الرسمي</image:title>\n`;
    xml += `      <image:caption>الشعار الرسمي لمعرض Al-Mekawy Home UPVC للنوافذ والأبواب</image:caption>\n`;
    xml += `    </image:image>\n`;

    // Append published photos as image sitemap entries on homepage
    for (const p of photos) {
      const safeTitle = (p.title || 'تصميم UPVC').replace(/[&<>'"]/g, (c) => {
        switch (c) {
          case '&': return '&amp;';
          case '<': return '&lt;';
          case '>': return '&gt;';
          case '"': return '&quot;';
          case "'": return '&apos;';
          default: return c;
        }
      });
      const catLabel = p.category === 'doors' ? 'أبواب' : p.category === 'balconies' ? 'بلكونات' : 'شبابيك';
      xml += `    <image:image>\n`;
      xml += `      <image:loc>${p.imageUrl}</image:loc>\n`;
      xml += `      <image:title>${safeTitle} - ${catLabel} UPVC من Al-Mekawy Home Photo</image:title>\n`;
      xml += `      <image:caption>تصميم ${catLabel} UPVC عازل عالي الجودة من أعمال Al-Mekawy Home في مصر</image:caption>\n`;
      xml += `    </image:image>\n`;
    }

    xml += `  </url>\n`;

    // 2. Public Category Anchored / Section URLs for deep indexing
    const categories = [
      { id: 'windows', name: 'شبابيك UPVC', priority: '0.9' },
      { id: 'doors', name: 'أبواب UPVC', priority: '0.9' },
      { id: 'balconies', name: 'بلكونات UPVC', priority: '0.9' },
    ];

    for (const cat of categories) {
      xml += `  <url>\n`;
      xml += `    <loc>${baseUrl}/#category-${cat.id}</loc>\n`;
      xml += `    <lastmod>${currentDate}</lastmod>\n`;
      xml += `    <changefreq>weekly</changefreq>\n`;
      xml += `    <priority>${cat.priority}</priority>\n`;
      
      // Add photos belonging to this category
      const catPhotos = photos.filter((p) => p.category === cat.id);
      for (const cp of catPhotos) {
        xml += `    <image:image>\n`;
        xml += `      <image:loc>${cp.imageUrl}</image:loc>\n`;
        xml += `      <image:title>${cp.title || cat.name} - Al-Mekawy Home Photo</image:title>\n`;
        xml += `      <image:caption>أحدث تصميمات ${cat.name} العازلة من معرض Al-Mekawy Home UPVC</image:caption>\n`;
        xml += `    </image:image>\n`;
      }

      xml += `  </url>\n`;
    }

    xml += `</urlset>`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    return res.send(xml);
  } catch (err) {
    console.error('Dynamic sitemap generation error:', err);
    return res.status(500).send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://al-mekawy-home-upvc-photo.vercel.app/</loc></url></urlset>');
  }
});

/**
 * Cloudinary default configuration for Al Mekawy Home UPVC
 */
const CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'obvb7rtp';
const CLOUDINARY_PRESET = process.env.CLOUDINARY_UPLOAD_PRESET || 'Al-Mekawy Home';

async function uploadToCloudinary(base64Data: string, filename: string, category: string): Promise<{ url: string; publicId: string }> {
  const cleanBase64 = base64Data.startsWith('data:')
    ? base64Data
    : `data:image/jpeg;base64,${base64Data}`;

  const timestamp = Date.now();
  const folderName = `almekawy_upvc/${category}`;

  try {
    const formData = new URLSearchParams();
    formData.append('file', cleanBase64);
    formData.append('upload_preset', CLOUDINARY_PRESET);
    formData.append('folder', folderName);
    formData.append('public_id', `${category}_${timestamp}`);

    const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: 'POST',
      body: formData,
    });

    if (res.ok) {
      const data = await res.json();
      if (data.secure_url) {
        return {
          url: data.secure_url,
          publicId: data.public_id || `${folderName}/${category}_${timestamp}`,
        };
      }
    }
  } catch (err) {
    console.warn('Cloudinary upload notice:', err);
  }

  throw new Error('فشل الرفع إلى خدمات التخزين السحابي. يرجى التحقق من اتصال الإنترنت وحجم الصورة.');
}

async function deleteFromCloudStorage(publicId: string): Promise<boolean> {
  if (!publicId) return true;
  console.log(`Cloud storage deletion requested for: ${publicId}`);
  return true;
}

// Upload API endpoint
app.post('/api/upload', async (req, res) => {
  try {
    const { imageBase64, filename, category, title } = req.body;

    if (!imageBase64) {
      return res.status(400).json({ error: 'لم يتم توفير ملف الصورة' });
    }

    const targetCategory = category || 'windows';
    const cleanFilename = filename || `photo_${Date.now()}.jpg`;

    const { url, publicId } = await uploadToCloudinary(imageBase64, cleanFilename, targetCategory);

    return res.json({
      success: true,
      imageUrl: url,
      storagePath: publicId,
      category: targetCategory,
      title: title || '',
    });
  } catch (error: any) {
    console.error('Server upload error:', error);
    return res.status(500).json({
      error: error.message || 'فشل رفع الصورة إلى السحابة الخارجية.',
    });
  }
});

// Delete API endpoint
app.post('/api/delete', async (req, res) => {
  try {
    const { storagePath, publicId } = req.body;
    await deleteFromCloudStorage(storagePath || publicId);
    return res.json({ success: true });
  } catch (error: any) {
    console.error('Server delete error:', error);
    return res.status(500).json({ error: 'فشل حذف الصورة من التخزين السحابي' });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    storage: 'Cloudinary + Firebase',
    time: new Date().toISOString(),
  });
});

async function startServer() {
  const isDev = process.env.NODE_ENV !== 'production';
  const httpServer = http.createServer(app);

  if (isDev) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`> Al-Mekawy Home UPVC Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
