import { AiEngineConfig, ProductFolder } from '../types';
import { findBestMatchingCategory } from './shopifyCategories';
import { slugify } from './shopifyCsvExport';

export interface AnalysisResult {
  title: string;
  descriptionHtml: string;
  shortDescription: string;
  category: string;
  productType: string;
  vendor: string;
  tags: string[];
  trendingKeywords: string[];
  sku: string;
  price: number;
  compareAtPrice?: number;
  seoTitle: string;
  seoDescription: string;
  images: Array<{
    originalName: string;
    altText: string;
    suggestedFilename: string;
    visualAngle?: string;
    isPrimary?: boolean;
  }>;
  aiEngineUsed?: 'gemini' | 'ollama' | 'lmstudio' | 'local-offline';
  modelUsed?: string;
  fallbackNotice?: string;
}

/**
 * Resolve effective merchant context for a product.
 * Custom per-product context overrides global context; otherwise global context
 * takes precedence so edits or clears after upload always apply.
 */
export function resolveEffectiveUserContext(
  product: ProductFolder,
  config: AiEngineConfig
): string {
  if (product.hasCustomContext) {
    return (product.userContext || '').trim();
  }
  if (config.userContext !== undefined) {
    return config.userContext.trim();
  }
  return (product.userContext || '').trim();
}

/**
 * Main dispatcher to analyze a product with images based on selected AI engine
 */
export async function runProductAnalysis(
  product: ProductFolder,
  config: AiEngineConfig
): Promise<AnalysisResult> {
  if (config.type === 'gemini') {
    return runGeminiAnalysis(product, config);
  } else if (config.type === 'ollama') {
    return runOllamaAnalysis(product, config);
  } else if (config.type === 'lmstudio') {
    return runLmStudioAnalysis(product, config);
  } else {
    return runOfflineHeuristicAnalysis(product, config);
  }
}

/**
 * Server-side Gemini Vision API Call with resilient client-side image compression & instant fallback
 */
async function runGeminiAnalysis(
  product: ProductFolder,
  config: AiEngineConfig
): Promise<AnalysisResult> {
  // Take ONLY the first primary image to generate product data
  const targetImages = product.images.slice(0, 1);
  
  const preparedImages = await Promise.all(
    targetImages.map(async (img) => {
      let createdObjectUrl: string | null = null;
      try {
        let rawSource = img.previewUrl || '';
        if (!rawSource && img.file) {
          createdObjectUrl = URL.createObjectURL(img.file);
          rawSource = createdObjectUrl;
        }

        if (rawSource) {
          const optimized = await compressImageForVision(rawSource, 1024, 0.82);
          return {
            originalName: img.originalName,
            mimeType: 'image/jpeg',
            base64Data: optimized,
          };
        }
      } catch (e) {
        console.warn('Image optimization skipped for', img.originalName, e);
      } finally {
        if (createdObjectUrl) {
          URL.revokeObjectURL(createdObjectUrl);
        }
      }

      // Fallback to raw base64 if canvas compression fails
      let base64 = img.base64Data;
      if (!base64 && img.file) {
        base64 = await fileToBase64(img.file);
      } else if (!base64 && img.previewUrl?.startsWith('data:')) {
        base64 = img.previewUrl.split(',')[1];
      }
      return {
        originalName: img.originalName,
        mimeType: img.mimeType || 'image/jpeg',
        base64Data: base64 || '',
      };
    })
  );

  const validImages = preparedImages.filter((img) => img.base64Data && img.base64Data.length > 0);

  // If no base64 (e.g. sample remote URLs), fetch the first image only
  if (validImages.length === 0 && product.images.length > 0) {
    const firstImg = product.images[0];
    if (firstImg?.previewUrl?.startsWith('http')) {
      try {
        const res = await fetch(firstImg.previewUrl);
        const blob = await res.blob();
        const b64 = await blobToBase64(blob);
        validImages.push({
          originalName: firstImg.originalName,
          mimeType: blob.type || 'image/jpeg',
          base64Data: b64,
        });
      } catch (e) {
        console.warn('Could not fetch sample image for Gemini analysis:', e);
      }
    }
  }

  // Include all image filenames in metadata so Gemini can generate alt text/SEO names for all files while analyzing the 1st photo
  const allImageNames = product.images.map((img) => img.originalName);

  const effectiveUserContext = resolveEffectiveUserContext(product, config);

  try {
    const response = await fetch('/api/analyze-gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        folderName: product.folderName,
        images: validImages,
        allImageNames: allImageNames,
        userContext: effectiveUserContext,
        options: {
          geminiModel: config.geminiModel || 'gemini-3.8-flash',
          geminiFallbackModels: config.geminiFallbackModels,
          enableModelFallback: config.enableModelFallback !== false,
          tone: config.tone,
          defaultVendor: config.defaultVendor,
          skuPrefix: config.skuPrefix,
          defaultPrice: config.defaultPrice,
          userContext: effectiveUserContext,
        },
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Gemini analysis failed (${response.status})`);
    }

    const result = await response.json();

    // Check if server indicated fallback (e.g. quota limit or 503 high demand)
    if (result.fallback || !result.data) {
      console.warn('Gemini returned fallback status, using smart heuristic engine:', result.fallbackReason);
      const fallbackData = await runOfflineHeuristicAnalysis(product, config);
      const reasonText =
        result.fallbackReason === 'quota_exceeded'
          ? 'Gemini free quota limit reached'
          : result.fallbackReason === 'high_demand'
          ? 'Gemini high demand'
          : 'Gemini server unavailable';

      return {
        ...fallbackData,
        aiEngineUsed: 'local-offline',
        modelUsed: 'local-offline',
        fallbackNotice: `Generated via Smart Heuristic (${reasonText})`,
      };
    }

    return {
      ...result.data,
      aiEngineUsed: 'gemini',
      modelUsed: result.modelUsed || config.geminiModel || 'gemini-3.8-flash',
      fallbackNotice: result.fallbackNotice,
    };
  } catch (err: any) {
    console.warn('Gemini request failed, falling back to smart heuristic:', err.message);
    // If the network or server threw an error, fall back to offline heuristic so merchant workflow continues
    const fallbackData = await runOfflineHeuristicAnalysis(product, config);
    return {
      ...fallbackData,
      aiEngineUsed: 'local-offline',
      modelUsed: 'local-offline',
      fallbackNotice: `Generated via Smart Heuristic (${err.message.slice(0, 60)})`,
    };
  }
}

/**
 * Local Ollama Vision API Call
 */
async function runOllamaAnalysis(
  product: ProductFolder,
  config: AiEngineConfig
): Promise<AnalysisResult> {
  const imagesBase64: string[] = [];

  // ONLY use the first image to generate data
  for (const img of product.images.slice(0, 1)) {
    if (img.file) {
      const b64 = await fileToBase64(img.file);
      imagesBase64.push(b64);
    } else if (img.base64Data) {
      imagesBase64.push(img.base64Data.replace(/^data:[^;]+;base64,/i, '').trim());
    }
  }

  const effectiveUserContext = resolveEffectiveUserContext(product, config);

  const prompt = `You are a Shopify e-commerce expert. Analyze the attached image(s) of this product in folder "${product.folderName}".
${effectiveUserContext ? `Merchant context & product details: "${effectiveUserContext}". Incorporate these facts and guidelines closely.` : ''}
Return ONLY a valid JSON object with no extra text or markdown code fences:
{
  "title": "Clear catchy title",
  "shortDescription": "2 sentence summary",
  "descriptionHtml": "<p>Overview</p><h3>Features</h3><ul><li>Feature 1</li><li>Feature 2</li></ul>",
  "category": "Official Shopify standard category path",
  "productType": "Specific type",
  "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"],
  "trendingKeywords": ["keyword1", "keyword2", "keyword3"],
  "sku": "${config.skuPrefix ? config.skuPrefix + '-' : ''}PROD-001",
  "price": 39.99,
  "compareAtPrice": 49.99,
  "seoTitle": "High CTR SEO title under 60 chars",
  "seoDescription": "Meta description under 160 chars",
  "images": [
    ${product.images.map((img, idx) => `{"originalName": ${JSON.stringify(img.originalName)}, "altText": "Descriptive alt text for SEO", "suggestedFilename": "seo-friendly-product-view.jpg", "isPrimary": ${idx === 0}}`).join(',\n    ')}
  ]
}`;

  try {
    // Try via proxy first
    const res = await fetch('/api/proxy-local-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        endpoint: config.ollamaEndpoint || 'http://localhost:11434',
        type: 'ollama',
        payload: {
          model: config.ollamaModel || 'llava',
          prompt: prompt,
          images: imagesBase64,
          stream: false,
          format: 'json',
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Ollama proxy failed with status ${res.status}`);
    }

    const data = await res.json();
    const rawResponse = data.data?.response || data.response || '{}';
    const cleanJson = extractJsonFromString(rawResponse);
    const parsed = JSON.parse(cleanJson);
    return normalizeLocalResult(parsed, product, config, 'ollama', config.ollamaModel || 'llava');
  } catch (err: any) {
    console.warn('Ollama proxy failed, falling back to local heuristic with notification:', err);
    throw new Error(`Ollama model error: ${err.message}. Please check if Ollama is running with OLLAMA_ORIGINS="*" ollama serve`);
  }
}

/**
 * Local LM Studio / OpenAI-Compatible Vision API Call
 */
async function runLmStudioAnalysis(
  product: ProductFolder,
  config: AiEngineConfig
): Promise<AnalysisResult> {
  const imageContents: any[] = [];

  // ONLY use the first image to generate data
  for (const img of product.images.slice(0, 1)) {
    let b64 = img.base64Data;
    if (!b64 && img.file) {
      b64 = await fileToBase64(img.file);
    }
    if (b64) {
      imageContents.push({
        type: 'image_url',
        image_url: {
          url: `data:${img.mimeType || 'image/jpeg'};base64,${b64.replace(/^data:[^;]+;base64,/i, '').trim()}`,
        },
      });
    }
  }

  const effectiveUserContext = resolveEffectiveUserContext(product, config);

  const prompt = `Analyze this product from folder "${product.folderName}". ${effectiveUserContext ? `Merchant context & product details: "${effectiveUserContext}".` : ''} Output JSON with title, descriptionHtml, category, productType, tags (array), sku, price, seoTitle, seoDescription, images (array with originalName, altText, suggestedFilename).`;

  const payload = {
    model: config.lmStudioModel || 'default',
    messages: [
      {
        role: 'user',
        content: [{ type: 'text', text: prompt }, ...imageContents],
      },
    ],
    temperature: 0.7,
  };

  const res = await fetch('/api/proxy-local-ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      endpoint: config.lmStudioEndpoint || 'http://localhost:1234/v1',
      type: 'lmstudio',
      payload,
    }),
  });

  if (!res.ok) {
    throw new Error(`LM Studio call failed (${res.status})`);
  }

  const data = await res.json();
  const text = data.data?.choices?.[0]?.message?.content || '{}';
  const cleanJson = extractJsonFromString(text);
  const parsed = JSON.parse(cleanJson);
  return normalizeLocalResult(parsed, product, config, 'lmstudio', config.lmStudioModel || 'default');
}

/**
 * Offline Smart E-Commerce Heuristic & Taxonomy Engine (Zero external dependencies)
 */
export async function runOfflineHeuristicAnalysis(
  product: ProductFolder,
  config: AiEngineConfig
): Promise<AnalysisResult> {
  const isNumeric = /^\d+$/.test(product.folderName.trim());
  const effectiveUserContext = resolveEffectiveUserContext(product, config);

  // Check folder name, image filenames, and user context for category hints
  const allImageNames = product.images.map((img) => img.originalName.toLowerCase()).join(' ');
  const combinedText = `${product.folderName.toLowerCase()} ${allImageNames} ${effectiveUserContext.toLowerCase()}`;

  let detectedConcept = '';
  if (/mug|cup|coffee|ceramic|pottery|stoneware/i.test(combinedText)) {
    detectedConcept = 'Ceramic Coffee Mug';
  } else if (/blanket|throw|knit|merino|wool|bedding/i.test(combinedText)) {
    detectedConcept = 'Chunky Knit Wool Throw Blanket';
  } else if (/clock|dial|quartz|timepiece/i.test(combinedText)) {
    detectedConcept = 'Carved Wooden Desk Clock';
  } else if (/candle|wax|wick|fragrance|aromatherapy/i.test(combinedText)) {
    detectedConcept = 'Botanical Soy Scented Candle';
  } else if (/wallet|cardholder|leather|bifold|purse|clutch/i.test(combinedText)) {
    detectedConcept = 'Vegetable-Tanned Leather Cardholder';
  } else if (/bag|messenger|tote|backpack|satchel/i.test(combinedText)) {
    detectedConcept = 'Handcrafted Leather Bag';
  } else if (/lamp|light|lantern|sconce/i.test(combinedText)) {
    detectedConcept = 'Handmade Wood Table Lamp';
  } else if (/ring|earring|necklace|bracelet|jewelry/i.test(combinedText)) {
    detectedConcept = 'Artisan Handcrafted Jewelry';
  }

  // Clean folder name to words
  let cleanName = product.folderName
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

  if (isNumeric) {
    if (detectedConcept) {
      cleanName = `${detectedConcept} (Item #${product.folderName})`;
    } else if (product.parentFolder) {
      cleanName = `${product.parentFolder.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} #${product.folderName}`;
    } else {
      cleanName = `Handcrafted Artisan Item #${product.folderName}`;
    }
  }

  const categoryQuery = detectedConcept || cleanName;
  const category = findBestMatchingCategory(categoryQuery);
  const slug = slugify(detectedConcept || cleanName);

  // Generate Title
  const title = detectedConcept
    ? `Handcrafted ${detectedConcept} - Artisan Studio Quality`
    : `Handcrafted ${cleanName} - Premium Artisan Quality`;

  // Generate SKU
  const catCode = category.split('>').pop()?.trim().slice(0, 3).toUpperCase() || 'CAT';
  const prefix = config.skuPrefix ? `${config.skuPrefix}-` : '';
  const numCode = isNumeric ? product.folderName.padStart(3, '0') : `${Math.floor(100 + Math.random() * 900)}`;
  const sku = `${prefix}${catCode}-${slug.slice(0, 4).toUpperCase()}-${numCode}`;

  // Generate HTML Description
  const safeTitle = escapeHtml(title);
  const safeContext = escapeHtml(effectiveUserContext);
  const contextParagraph = effectiveUserContext
    ? `<p class="product-merchant-note"><em>${safeContext}</em></p>`
    : '';

  const descriptionHtml = `<p>Discover the exceptional handcrafted quality of the <strong>${safeTitle}</strong>. Meticulously made using premium artisan materials with careful attention to texture, durability, and modern aesthetics.</p>
${contextParagraph}
<h3>Key Features & Highlights</h3>
<ul>
  <li><strong>Artisanal Craftsmanship:</strong> Handcrafted with superior materials designed for enduring beauty and everyday functionality.</li>
  <li><strong>Multi-Angle Studio Quality:</strong> Evaluated and cataloged across ${product.images.length} distinct product views for confident online purchasing.</li>
  <li><strong>Sustainable & Durable:</strong> Built with eco-conscious practices and inspected for high quality standards.</li>
  <li><strong>Gift-Ready Presentation:</strong> Ideal for housewarmings, birthdays, anniversaries, and discerning home curators.</li>
</ul>
<h3>Materials & Specifications</h3>
<p>${effectiveUserContext ? `Crafted in accordance with merchant specifications: ${safeContext}. ` : ''}Handmade studio piece. Carefully packaged for safe shipping with tracking and transit insurance.</p>
<h3>Care Instructions</h3>
<p>Clean gently according to material guidelines. Avoid harsh abrasive cleaners or prolonged exposure to direct moisture.</p>`;

  const shortDescription = effectiveUserContext 
    ? `${title} - ${effectiveUserContext.slice(0, 100)}${effectiveUserContext.length > 100 ? '...' : ''}`
    : `Elevate your home with the ${title}. Handcrafted with premium materials and multi-angle studio photography.`;

  // Generate Tags & Trending keywords
  const contextTags = effectiveUserContext
    ? effectiveUserContext.toLowerCase().split(/[\s,.;]+/).filter(w => w.length > 3 && !['with', 'from', 'this', 'that', 'made', 'your', 'have', 'more'].includes(w)).slice(0, 4)
    : [];

  const baseTags = [
    ...(detectedConcept ? [detectedConcept.toLowerCase()] : []),
    ...contextTags,
    'handmade',
    'artisan crafted',
    'premium quality',
    'multi-view product',
    'gift idea',
    'sustainable home',
  ];

  // Process Images Alt Text and Renaming
  const imageResults = product.images.map((img, idx) => {
    const angle = idx === 0 ? 'hero-front' : idx === 1 ? 'side-angle' : idx === 2 ? 'detail-texture' : idx === 3 ? 'in-use-lifestyle' : `view-${idx + 1}`;
    const ext = img.originalName.includes('.') ? img.originalName.split('.').pop() : 'jpg';
    return {
      originalName: img.originalName,
      altText: `${title} - Studio ${angle.replace('-', ' ')} showing material texture, finish, and craftsmanship`,
      suggestedFilename: `${slug}-${angle}.${ext}`,
      visualAngle: angle,
      isPrimary: idx === 0,
    };
  });

  return {
    title,
    descriptionHtml,
    shortDescription,
    category,
    productType: detectedConcept || (isNumeric ? 'Handmade Item' : cleanName),
    vendor: config.defaultVendor || 'Madhues',
    tags: baseTags,
    trendingKeywords: [
      (detectedConcept || cleanName).toLowerCase(),
      'handmade artisan 2026',
      'shopify collection',
      'gift idea',
    ],
    sku,
    price: Number(config.defaultPrice) || 39.99,
    compareAtPrice: Math.round((Number(config.defaultPrice) || 39.99) * 1.25),
    seoTitle: `${title} | Artisan Collection`.slice(0, 60),
    seoDescription: `Shop the ${title}. Handcrafted with premium materials, multi-angle studio photography, and guaranteed satisfaction. Fast shipping.`.slice(0, 160),
    images: imageResults,
    aiEngineUsed: 'local-offline',
    modelUsed: 'local-offline',
  };
}

// Helper utilities
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // remove data:*/*;base64,
      const base64 = result.split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeLocalResult(
  parsed: any,
  product: ProductFolder,
  config: AiEngineConfig,
  engine: 'ollama' | 'lmstudio',
  model: string
): AnalysisResult {
  const title = parsed.title || product.title || product.folderName;
  const slug = slugify(title || 'product');
  const returnedImages = Array.isArray(parsed.images) ? parsed.images : [];
  const completeImages = product.images.map((img, idx) => {
    const existing = returnedImages.find((i: any) => i.originalName === img.originalName);
    const ext = img.originalName.includes('.') ? img.originalName.split('.').pop() || 'jpg' : 'jpg';
    const angle = idx === 0 ? 'hero-front' : idx === 1 ? 'angle-detail' : `view-${idx + 1}`;
    return {
      originalName: img.originalName,
      altText: existing?.altText || `${title} - ${angle.replace(/-/g, ' ')} view`,
      suggestedFilename: existing?.suggestedFilename || `${slug}-${angle}.${ext}`,
      visualAngle: existing?.visualAngle || (idx === 0 ? 'front' : 'detail'),
      isPrimary: idx === 0,
    };
  });

  const numPrice = Number(parsed.price);
  const numCompare = Number(parsed.compareAtPrice);

  return {
    ...parsed,
    title,
    vendor: parsed.vendor || config.defaultVendor || 'Madhues',
    price: Number.isFinite(numPrice) && numPrice > 0 ? numPrice : Number(config.defaultPrice) || 39.99,
    compareAtPrice: Number.isFinite(numCompare) && numCompare > 0 ? numCompare : undefined,
    tags: Array.isArray(parsed.tags) ? parsed.tags : [],
    trendingKeywords: Array.isArray(parsed.trendingKeywords) ? parsed.trendingKeywords : [],
    images: completeImages,
    aiEngineUsed: engine,
    modelUsed: model,
  };
}

function extractJsonFromString(str: string): string {
  // Try finding json block ```json ... ```
  const jsonMatch = str.match(/```json\s*([\s\S]*?)\s*```/);
  if (jsonMatch && jsonMatch[1]) {
    return jsonMatch[1].trim();
  }
  // Try finding first { to last }
  const firstBrace = str.indexOf('{');
  const lastBrace = str.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1) {
    return str.slice(firstBrace, lastBrace + 1).trim();
  }
  return str.trim();
}

/**
 * Downscale and compress image to high-performance JPEG for Vision AI
 */
export function compressImageForVision(
  sourceUrl: string,
  maxDimension = 1024,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;

      if (!width || !height) {
        // Fallback if dimensions not detected
        return resolve(sourceUrl.replace(/^data:image\/[a-z]+;base64,/, ''));
      }

      // Calculate aspect-ratio downscale
      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        return resolve(sourceUrl.replace(/^data:image\/[a-z]+;base64,/, ''));
      }

      // Fill background in case of transparent PNG/WebP
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      try {
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] || '';
        resolve(base64);
      } catch (err) {
        resolve(sourceUrl.replace(/^data:image\/[a-z]+;base64,/, ''));
      }
    };

    img.onerror = (err) => {
      // Fallback
      if (sourceUrl.startsWith('data:')) {
        resolve(sourceUrl.split(',')[1] || '');
      } else {
        reject(err);
      }
    };

    img.src = sourceUrl;
  });
}
