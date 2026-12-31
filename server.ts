import express from "express";
import path from "path";
import dns from "node:dns";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config();

// Enforce IPv4 resolution first in container environment to prevent IPv6 routing timeouts ("fetch failed")
try {
  dns.setDefaultResultOrder("ipv4first");
} catch {
  // Ignore in environments where not supported
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// High payload limit for batch image base64 data
app.use(express.json({ limit: "60mb" }));
app.use(express.urlencoded({ extended: true, limit: "60mb" }));

// Lazy/Shared Gemini initialization with User-Agent telemetry
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in environment variables.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// Health check
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
});

// Sleep helper for backoff
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function extractJsonObject(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = raw.indexOf("{");
  const lastBrace = raw.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return raw.slice(firstBrace, lastBrace + 1).trim();
  }
  return raw.trim();
}

function sanitizeFilename(name: string, fallback: string): string {
  const cleaned = String(name || "")
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, "-")
    .replace(/\.\.+/g, ".")
    .trim();
  return cleaned || fallback;
}

function normalizeShopifyDomain(input: string): string | null {
  const trimmed = String(input || "").trim();
  if (!trimmed) return null;

  const adminMatch = trimmed.match(/admin\.shopify\.com\/store\/([a-zA-Z0-9-]+)/i);
  if (adminMatch && adminMatch[1]) {
    return `${adminMatch[1].toLowerCase()}.myshopify.com`;
  }

  let withoutProto = trimmed.replace(/^https?:\/\//i, "");
  withoutProto = withoutProto.split(/[/?#]/)[0].trim().toLowerCase();

  if (!withoutProto || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(withoutProto)) {
    return null;
  }
  return withoutProto;
}

function validateLocalEndpoint(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    const isLocalhost =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "[::1]" ||
      host.endsWith(".local");
    const isPrivateIpv4 =
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(host);

    if (!isLocalhost && !isPrivateIpv4) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

// Gemini Vision Product Analysis Endpoint with automatic retry & fallback
app.post("/api/analyze-gemini", async (req, res) => {
  try {
    const { folderName, images, options = {} } = req.body;

    if (!images || !Array.isArray(images) || images.length === 0) {
      return res.status(400).json({ error: "No product images provided for analysis." });
    }

    const primaryModel = options.geminiModel || "gemini-3.8-flash";
    
    // Official valid Gemini models with guaranteed active endpoints and generous free quota
    const defaultFallbackChain = [
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash",
      "gemini-3.6-flash",
      "gemini-3.1-flash-lite-preview",
      "gemini-3.1-flash-lite",
      "gemini-3.8-flash",
      "gemini-flash-latest",
      "gemini-3.7-flash",
    ];

    const requestedFallbacks = Array.isArray(options.geminiFallbackModels) && options.geminiFallbackModels.length > 0
      ? options.geminiFallbackModels
      : defaultFallbackChain;

    const fallbackModels = options.enableModelFallback === false
      ? [primaryModel]
      : [primaryModel, ...requestedFallbacks, ...defaultFallbackChain].filter(
          (m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx
        );

    const tone = options.tone || "professional & high-converting";
    const vendor = options.defaultVendor || "Madhues";
    const skuPrefix = options.skuPrefix || "";
    const userContext = (options.userContext || req.body.userContext || "").trim();

    const allImageNamesList: string[] = Array.isArray(req.body.allImageNames) && req.body.allImageNames.length > 0
      ? req.body.allImageNames
      : images.map((img: { originalName: string }) => img.originalName);

    // Prepare image parts for Gemini (ONLY analyze the first/main image as requested)
    const imageParts = images.slice(0, 1).map((img: { mimeType?: string; base64Data: string; originalName: string }) => {
      // Strip data URL prefix if present
      const cleanBase64 = img.base64Data.replace(/^data:[^;]+;base64,/i, "").trim();
      return {
        inlineData: {
          mimeType: img.mimeType || "image/jpeg",
          data: cleanBase64,
        },
      };
    });

    const imageNamesList = allImageNamesList.map((name: string, idx: number) => `Image ${idx + 1}: ${name}`).join("\n");

    const userContextSection = userContext
      ? `
MERCHANT PROVIDED CONTEXT & PRODUCT SPECIFICATIONS:
"""
${userContext}
"""
CRITICAL INSTRUCTION: You MUST incorporate this merchant context deeply into the product title, features, materials, care instructions, SEO tags, and descriptions. Prioritize facts, materials, dimensions, craftsmanship, and brand guidelines from this context while aligning with what is visible in the primary image.
`
      : "";

    const promptText = `
You are an expert e-commerce catalog specialist and Shopify SEO copywriter.
Analyze the attached FIRST primary hero image for the product folder: "${folderName || "Product"}".
You MUST visually inspect this first image thoroughly to identify and classify the exact item, craftsmanship, materials, styling, and official Shopify taxonomy category.
${userContextSection}
The product folder contains the following image files:
${imageNamesList}

Requirements:
1. Product Title: Engaging, clear, high-converting, professional e-commerce title incorporating key materials, craftsmanship, style, brand context, and use-case derived from the attached first image. Do NOT name the product just "1" or "Product 1"; derive a rich, descriptive title from what is visible in the first photo and merchant context. Tone: ${tone}.
2. Body Description (Shopify HTML): Complete, beautifully structured HTML with:
   - An opening hook paragraph highlighting the product's benefits, craftsmanship, brand story, and aesthetics
   - An <h3>Key Features & Highlights</h3> with a <ul> of 4-6 detailed bullet points
   - An <h3>Materials & Specifications</h3> section (incorporating merchant context details)
   - An <h3>Care Instructions / Usage Tips</h3> section
   - High conversion formatting ready for Shopify store templates.
3. Short Description: 2-3 crisp sentences summarizing the product.
4. Shopify Category: Official Shopify Standard Product Taxonomy format accurately matched to the visual item in the first image (e.g., "Home & Garden > Kitchen & Dining > Tableware > Drinkware > Mugs" or "Home & Garden > Linens & Bedding > Bedding > Blankets" or "Home & Garden > Decor > Clocks" or "Home & Garden > Decor > Home Fragrances > Candles" or "Apparel & Accessories > Handbags, Wallets & Cases > Wallets & Money Clips").
5. Product Type: Specific product type term (e.g. "Ceramic Mug", "Wool Throw Blanket", "Desk Clock", "Soy Candle", "Leather Wallet").
6. Trending Keywords & Tags: 8 to 15 high-volume search tags and trending Shopify tags (e.g. ["handmade", "ceramic mug", "artisan pottery", "cozy home", "gift idea"]).
7. SKU: Generate an intelligent inventory SKU format (e.g. "${skuPrefix ? skuPrefix + "-" : ""}HM-MUG-001" based on material, category, color, code).
8. SEO Title: High-CTR title under 60 characters with key search terms.
9. SEO Description: Compelling Google SERP meta description under 160 characters with a strong call-to-action.
10. Estimated Price: Realistic USD retail price (number) and realistic compareAtPrice (approx 15-30% higher for discount display).
11. Images Alt Text & Renaming: For each image file listed above:
   - originalName: Must match the original file name
   - altText: Highly descriptive, accessibility-compliant alt text including product title, angle/view, and key attributes for Shopify SEO.
   - suggestedFilename: SEO-optimized, lowercase kebab-case filename (e.g. "artisan-ceramic-mug-hero-front.jpg", "artisan-ceramic-mug-detail-glaze.jpg") maintaining original extension or .jpg.
   - visualAngle: "front", "back", "detail", "side", "in-use", or "packaging".
   - isPrimary: true for the first image (Image 1), false for others.
`;

    const ai = getGeminiClient();
    let lastError: any = null;
    let successfulResult: any = null;
    let modelUsed = primaryModel;

    // Fast-failover multi-model loop across models
    for (const modelCandidate of fallbackModels) {
      modelUsed = modelCandidate;
      try {
        const response = await ai.models.generateContent({
          model: modelCandidate,
          contents: {
            parts: [
              ...imageParts,
              { text: promptText },
            ],
          },
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                descriptionHtml: { type: Type.STRING },
                shortDescription: { type: Type.STRING },
                category: { type: Type.STRING },
                productType: { type: Type.STRING },
                vendor: { type: Type.STRING },
                tags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                trendingKeywords: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                sku: { type: Type.STRING },
                price: { type: Type.NUMBER },
                compareAtPrice: { type: Type.NUMBER },
                seoTitle: { type: Type.STRING },
                seoDescription: { type: Type.STRING },
                images: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      originalName: { type: Type.STRING },
                      altText: { type: Type.STRING },
                      suggestedFilename: { type: Type.STRING },
                      visualAngle: { type: Type.STRING },
                      isPrimary: { type: Type.BOOLEAN },
                    },
                    required: ["originalName", "altText", "suggestedFilename"],
                  },
                },
              },
              required: [
                "title",
                "descriptionHtml",
                "category",
                "productType",
                "tags",
                "sku",
                "seoTitle",
                "seoDescription",
                "images",
              ],
            },
          },
        });

        const rawText = response.text || "{}";
        successfulResult = JSON.parse(extractJsonObject(rawText));
        console.log(`[Gemini Engine] Successfully cataloged product using ${modelCandidate}`);
        break; // Succeeded!
      } catch (err: any) {
        lastError = err;
        const errMsg = err?.message || String(err);
        const is503 = errMsg.includes("503") || errMsg.includes("UNAVAILABLE") || errMsg.includes("high demand");
        const is429 = errMsg.includes("429") || errMsg.includes("RESOURCE_EXHAUSTED") || errMsg.includes("quota");

        if (is503) {
          console.warn(`[Gemini Engine] ${modelCandidate} high demand (503). Instantly switching to next fallback tier in cascade...`);
        } else if (is429) {
          console.warn(`[Gemini Engine] ${modelCandidate} rate limit reached (429). Switching to next fallback model...`);
          await sleep(200);
        } else {
          console.warn(`[Gemini Engine] ${modelCandidate} error: ${errMsg}. Moving to next fallback model...`);
        }
      }
    }

    if (successfulResult) {
      if (!successfulResult.vendor) successfulResult.vendor = vendor;
      const numericPrice = Number(successfulResult.price);
      successfulResult.price = Number.isFinite(numericPrice) && numericPrice > 0
        ? numericPrice
        : Number(options.defaultPrice) || 39.99;
      if (successfulResult.compareAtPrice !== undefined && successfulResult.compareAtPrice !== null) {
        const numericCompare = Number(successfulResult.compareAtPrice);
        successfulResult.compareAtPrice = Number.isFinite(numericCompare) && numericCompare > 0
          ? numericCompare
          : undefined;
      }

      // Ensure every image from the folder has alt text & SEO filename
      const returnedImages = Array.isArray(successfulResult.images) ? successfulResult.images : [];
      const titleSlug = (successfulResult.title || folderName || "product")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");

      const completeImages = allImageNamesList.map((filename, idx) => {
        const existing = returnedImages.find((img: any) => img.originalName === filename);
        const ext = filename.includes(".") ? filename.split(".").pop() || "jpg" : "jpg";
        const angle = idx === 0 ? "hero-front" : idx === 1 ? "angle-detail" : idx === 2 ? "craftsmanship-view" : `view-${idx + 1}`;
        const fallbackFilename = `${titleSlug || "product"}-${angle}.${ext}`;
        if (existing) {
          return {
            ...existing,
            suggestedFilename: sanitizeFilename(existing.suggestedFilename, fallbackFilename),
            isPrimary: idx === 0,
          };
        }
        return {
          originalName: filename,
          altText: `${successfulResult.title || folderName} - ${angle.replace(/-/g, " ")} view`,
          suggestedFilename: sanitizeFilename(fallbackFilename, `product-${idx + 1}.${ext}`),
          visualAngle: idx === 0 ? "front" : idx === 1 ? "detail" : "side",
          isPrimary: idx === 0,
        };
      });

      successfulResult.images = completeImages;

      return res.json({
        success: true,
        data: successfulResult,
        modelUsed,
        fallbackNotice: modelUsed !== primaryModel ? `Switched to ${modelUsed} due to high demand on primary model` : undefined,
      });
    }

    // If all Gemini attempts failed (e.g. daily quota reached or temporary outage):
    console.log("[Gemini Engine] All models cascaded. Serving smart heuristic cataloging response...");
    const isQuotaExceeded = String(lastError?.message || "").includes("429") || String(lastError?.message || "").includes("RESOURCE_EXHAUSTED");
    const isHighDemand = String(lastError?.message || "").includes("503") || String(lastError?.message || "").includes("UNAVAILABLE");

    return res.status(200).json({
      success: true,
      fallback: true,
      fallbackReason: isQuotaExceeded ? "quota_exceeded" : isHighDemand ? "high_demand" : "service_unavailable",
      errorDetails: lastError?.message || "Gemini service temporarily unavailable",
      data: null, // Client will handle instant offline heuristic generation
    });

  } catch (error: any) {
    console.error("Gemini Product Analysis Error:", error);
    return res.status(500).json({
      error: error.message || "Failed to analyze product images with Gemini API.",
      details: error.toString(),
    });
  }
});

// Local Ollama / LM Studio Proxy endpoint (helps bypass browser CORS issues if running local models)
app.post("/api/proxy-local-ai", async (req, res) => {
  try {
    const { endpoint, payload, type } = req.body;
    if (!endpoint) {
      return res.status(400).json({ error: "Local endpoint URL is required." });
    }

    const parsedEndpoint = validateLocalEndpoint(endpoint);
    if (!parsedEndpoint) {
      return res.status(400).json({
        error: "Invalid local AI endpoint. Use an http(s) localhost or private LAN URL (e.g. http://localhost:11434).",
      });
    }

    const targetUrl = parsedEndpoint.toString().replace(/\/+$/, "");
    const fullUrl = type === "ollama" ? `${targetUrl}/api/generate` : `${targetUrl}/chat/completions`;

    const fetchRes = await fetch(fullUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!fetchRes.ok) {
      const errText = await fetchRes.text();
      return res.status(fetchRes.status).json({ error: `Local AI returned error: ${errText}` });
    }

    const data = await fetchRes.json();
    return res.json({ success: true, data });
  } catch (err: any) {
    return res.status(500).json({
      error: `Failed to connect to local AI at ${req.body.endpoint}: ${err.message}. Make sure Ollama or LM Studio is running.`,
    });
  }
});

// Ping endpoint for local AI status check
app.post("/api/check-local-ai", async (req, res) => {
  try {
    const { endpoint, type } = req.body;
    const rawEndpoint = endpoint || (type === "lmstudio" ? "http://localhost:1234/v1" : "http://localhost:11434");
    const parsedEndpoint = validateLocalEndpoint(rawEndpoint);
    if (!parsedEndpoint) {
      return res.json({
        online: false,
        message: "Invalid local AI endpoint. Use an http(s) localhost or private LAN URL.",
      });
    }
    const targetUrl = parsedEndpoint.toString().replace(/\/+$/, "");
    const checkUrl = type === "lmstudio" ? `${targetUrl}/models` : `${targetUrl}/api/tags`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const checkRes = await fetch(checkUrl, {
      method: "GET",
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (checkRes.ok) {
      const data = await checkRes.json();
      return res.json({ online: true, models: data.models || data.data || [] });
    } else {
      return res.json({ online: false, message: `Server responded with status ${checkRes.status}` });
    }
  } catch (err: any) {
    return res.json({ online: false, message: err.message || "Connection refused" });
  }
});

// Direct Shopify Store API Push (REST Admin API + GraphQL Publications)
app.post("/api/shopify/push-product", async (req, res) => {
  try {
    const {
      shopDomain,
      accessToken,
      apiVersion = "2026-01",
      product,
      publishStatus = "ACTIVE",
      publishedScope,
      publishToAllChannels,
    } = req.body;

    if (!shopDomain || !accessToken) {
      return res.status(400).json({ error: "Shop domain and Admin Access Token are required." });
    }

    // Format and validate shop domain (supports .myshopify.com and admin.shopify.com/store/<slug> URLs)
    const cleanDomain = normalizeShopifyDomain(shopDomain);
    if (!cleanDomain) {
      return res.status(400).json({ error: "Invalid Shopify store domain. Use a domain like your-store.myshopify.com." });
    }
    const apiUrl = `https://${cleanDomain}/admin/api/${apiVersion}/products.json`;

    // Determine sales channel preference (modal selection overrides product-level fallback)
    const effectiveScope: "global" | "web" =
      publishToAllChannels === false ||
      publishedScope === "web" ||
      (publishToAllChannels === undefined && !publishedScope && product?.publishedScope === "web")
        ? "web"
        : "global";
    const shouldPublishAllChannels = effectiveScope === "global";

    // Process image attachments: Extract pure base64 and remove any data URL headers
    const processedImages: Array<{ attachment?: string; src?: string; alt?: string; position: number; filename?: string }> = [];

    if (Array.isArray(product.images) && product.images.length > 0) {
      for (let idx = 0; idx < product.images.length; idx++) {
        const img = product.images[idx];
        const rawB64 = (img.base64Data || img.attachment || (img.previewUrl?.startsWith("data:") ? img.previewUrl : "") || "").trim();

        if (rawB64) {
          // Remove prefix: data:image/png;base64, or any data URL schema
          const cleanB64 = rawB64.replace(/^data:[^;]+;base64,/, "").trim();
          if (cleanB64.length > 0) {
            processedImages.push({
              attachment: cleanB64,
              alt: img.altText || product.title || "Product Photo",
              position: idx + 1,
              filename: img.suggestedFilename || img.originalName || `product-image-${idx + 1}.jpg`,
            });
          }
        } else if (img.src && (img.src.startsWith("http://") || img.src.startsWith("https://"))) {
          processedImages.push({
            src: img.src,
            alt: img.altText || product.title || "Product Photo",
            position: idx + 1,
            filename: img.suggestedFilename || img.originalName,
          });
        } else if (img.previewUrl && (img.previewUrl.startsWith("http://") || img.previewUrl.startsWith("https://"))) {
          processedImages.push({
            src: img.previewUrl,
            alt: img.altText || product.title || "Product Photo",
            position: idx + 1,
            filename: img.suggestedFilename || img.originalName,
          });
        }
      }
    }

    // Construct Shopify Product payload with:
    // 1. Default vendor: "Madhues"
    // 2. Charges tax: no (taxable: false)
    // 3. Inventory quantity: 1
    // 4. Variant Inventory policy: "continue" (Allow selling when out of stock: Default ALLOW)
    // 5. Published Scope + GraphQL multi-channel publications (works for BOTH active and draft products)
    const isDraft = publishStatus === "DRAFT";
    const shopifyPayload: any = {
      product: {
        title: product.title || product.folderName || "Handcrafted Product",
        body_html: product.descriptionHtml || `<p>${product.title || "Handcrafted Product"}</p>`,
        vendor: product.vendor || "Madhues",
        product_type: product.productType || product.category?.split(" > ").pop() || "General",
        tags: Array.isArray(product.tags) ? product.tags.join(", ") : (product.tags || "handmade, artisan"),
        status: isDraft ? "draft" : "active",
        published: !isDraft,
        published_at: isDraft ? null : new Date().toISOString(),
        published_scope: effectiveScope,
        variants: [
          {
            sku: product.sku || `SKU-${Date.now().toString(36).toUpperCase()}`,
            price: product.price ? String(product.price) : "39.99",
            compare_at_price: product.compareAtPrice ? String(product.compareAtPrice) : null,
            inventory_quantity: product.inventoryQuantity !== undefined ? Number(product.inventoryQuantity) : 1,
            inventory_management: "shopify",
            inventory_policy: product.inventoryPolicy || "continue", // Default: "continue" (allow out of stock purchasing)
            taxable: Boolean(product.chargesTax ?? req.body.chargesTax ?? false), // Default: false ("charges tax: no")
            requires_shipping: true,
          },
        ],
        metafields_global_title_tag: product.seoTitle || product.title,
        metafields_global_description_tag: product.seoDescription || product.shortDescription,
      },
    };

    if (processedImages.length > 0) {
      shopifyPayload.product.images = processedImages;
    }

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": accessToken,
      },
      body: JSON.stringify(shopifyPayload),
    });

    const responseText = await response.text();
    let responseData: any = {};
    try {
      responseData = responseText ? JSON.parse(responseText) : {};
    } catch {
      responseData = { errors: responseText || `HTTP ${response.status}` };
    }

    if (!response.ok) {
      return res.status(response.status).json({
        error: responseData.errors || `Shopify API returned HTTP ${response.status}.`,
        shopifyResponse: responseData,
      });
    }

    const createdProduct = responseData.product;
    const uploadedImagesCount = createdProduct?.images?.length || 0;
    const publishedChannelsList: string[] = [];
    let channelWarning: string | undefined;

    // Assign sales channels via GraphQL publishablePublish for BOTH Active and Draft products.
    // In Shopify, Product.status (DRAFT/ACTIVE) and Publications (sales channels) are independent;
    // REST API ignores published_scope for drafts, so GraphQL publishablePublish is required to
    // select sales channels on draft products in Shopify Admin.
    if (createdProduct?.id) {
      try {
        const graphqlUrl = `https://${cleanDomain}/admin/api/${apiVersion}/graphql.json`;

        const runGraphql = async (query: string, variables?: Record<string, any>) => {
          const gRes = await fetch(graphqlUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Shopify-Access-Token": accessToken,
            },
            body: JSON.stringify(variables ? { query, variables } : { query }),
          });
          const text = await gRes.text();
          let json: any = null;
          try {
            json = JSON.parse(text);
          } catch {
            json = null;
          }
          return { ok: gRes.ok, status: gRes.status, json, rawText: text };
        };

        // 1. Fetch store sales channel publications (modern catalogType: APP schema, avoiding removed Publication.name)
        let pubsResult = await runGraphql(`
          query GetSalesChannelPublications {
            publications(first: 50, catalogType: APP) {
              nodes {
                id
                catalog {
                  __typename
                  ... on AppCatalog {
                    title
                    apps(first: 5) {
                      nodes {
                        handle
                        title
                      }
                    }
                  }
                }
              }
            }
          }
        `);

        // Fallback query if an older/custom API version rejects catalogType or AppCatalog.apps
        if (!pubsResult.ok || pubsResult.json?.errors?.length) {
          const firstErrMsg = pubsResult.json?.errors?.map((e: any) => e.message).join("; ") || "";
          const isAccessDenied =
            firstErrMsg.toLowerCase().includes("access denied") ||
            firstErrMsg.toLowerCase().includes("read_publications");

          if (!isAccessDenied) {
            const fallbackResult = await runGraphql(`
              query GetPublicationsFallback {
                publications(first: 50) {
                  nodes {
                    id
                    catalog {
                      __typename
                      title
                    }
                  }
                }
              }
            `);
            if (fallbackResult.ok && !fallbackResult.json?.errors?.length) {
              pubsResult = fallbackResult;
            }
          }
        }

        if (!pubsResult.ok || pubsResult.json?.errors?.length) {
          const errMsg =
            pubsResult.json?.errors?.map((e: any) => e.message).join("; ") ||
            `HTTP ${pubsResult.status}`;
          const missingScope =
            errMsg.toLowerCase().includes("access denied") ||
            errMsg.toLowerCase().includes("read_publications");
          channelWarning = missingScope
            ? "Sales channels not updated: Shopify token is missing 'read_publications' / 'write_publications' API scopes."
            : `Could not fetch Shopify sales channels: ${errMsg}`;
          console.warn("[Shopify Sales Channels]", channelWarning);
        } else {
          const rawPublications = pubsResult.json?.data?.publications?.nodes || [];
          const normalizedPublications: Array<{ id: string; name: string; handle: string }> = rawPublications.map(
            (pub: any, idx: number) => {
              const appNode = pub.catalog?.apps?.nodes?.[0];
              const channelTitle =
                pub.catalog?.title ||
                appNode?.title ||
                `Channel ${idx + 1}`;
              const channelHandle = appNode?.handle || "";
              return {
                id: String(pub.id),
                name: String(channelTitle),
                handle: String(channelHandle),
              };
            }
          );

          const targetPublications = shouldPublishAllChannels
            ? normalizedPublications
            : normalizedPublications.filter(
                (p) =>
                  p.handle === "online_store" ||
                  p.name.toLowerCase().includes("online store")
              );

          if (targetPublications.length === 0) {
            channelWarning = shouldPublishAllChannels
              ? "No sales channel publications found in this Shopify store."
              : "Online Store publication was not found in this Shopify store.";
          } else {
            // 2. Assign the new product (Active or Draft) to the selected sales channels
            const publishInputs = targetPublications.map((pub) => ({
              publicationId: pub.id,
            }));

            const publishResult = await runGraphql(
              `
                mutation PublishToSalesChannels($id: ID!, $input: [PublicationInput!]!) {
                  publishablePublish(id: $id, input: $input) {
                    publishable {
                      ... on Product {
                        id
                        status
                      }
                    }
                    userErrors {
                      field
                      message
                    }
                  }
                }
              `,
              {
                id: `gid://shopify/Product/${createdProduct.id}`,
                input: publishInputs,
              }
            );

            const gqlErrors = publishResult.json?.errors;
            const userErrors = publishResult.json?.data?.publishablePublish?.userErrors;

            if (!publishResult.ok || (Array.isArray(gqlErrors) && gqlErrors.length > 0)) {
              const errMsg =
                gqlErrors?.map((e: any) => e.message).join("; ") ||
                `HTTP ${publishResult.status}`;
              const missingScope =
                errMsg.toLowerCase().includes("access denied") ||
                errMsg.toLowerCase().includes("write_publications");
              channelWarning = missingScope
                ? "Sales channels not updated: Shopify token is missing 'write_publications' API scope."
                : `Failed to assign sales channels: ${errMsg}`;
              console.warn("[Shopify Sales Channels]", channelWarning);
            } else if (Array.isArray(userErrors) && userErrors.length > 0) {
              channelWarning = userErrors.map((e: any) => e.message).join("; ");
              console.warn("[Shopify Sales Channels userErrors]", channelWarning);
            } else {
              targetPublications.forEach((p) => {
                if (p.name && !publishedChannelsList.includes(p.name)) {
                  publishedChannelsList.push(p.name);
                }
              });
            }
          }
        }
      } catch (pubErr: any) {
        channelWarning = `Sales channel assignment error: ${pubErr?.message || String(pubErr)}`;
        console.warn("[Shopify Sales Channels Warning]", pubErr);
      }
    }

    if (!isDraft && publishedChannelsList.length === 0 && !channelWarning) {
      publishedChannelsList.push(shouldPublishAllChannels ? "Online Store (Global Scope)" : "Online Store");
    }

    return res.json({
      success: true,
      shopifyProduct: createdProduct,
      uploadedImagesCount,
      publishedChannels: publishedChannelsList,
      channelWarning,
      publishStatus: isDraft ? "DRAFT" : "ACTIVE",
      inventoryPolicy: product.inventoryPolicy || "continue",
      adminUrl: `https://${cleanDomain}/admin/products/${createdProduct?.id}`,
    });
  } catch (error: any) {
    console.error("Shopify Push Error:", error);
    return res.status(500).json({ error: error.message || "Failed to push product to Shopify." });
  }
});

// Vite middleware for development or Static files for production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vitePromise = createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });

    vitePromise.catch((err) => {
      console.error("Failed to initialize Vite dev server:", err);
      process.exit(1);
    });

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Shopify Bulk Product AI Studio Server running on http://localhost:${PORT}`);
  });

  server.on("error", (err) => {
    console.error("Server listen error:", err);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
