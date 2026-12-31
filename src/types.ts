export interface ProductImage {
  id: string;
  file?: File;
  previewUrl: string;
  originalName: string;
  suggestedFilename: string;
  altText: string;
  size: number;
  mimeType: string;
  position: number;
  isPrimary: boolean;
  base64Data?: string; // base64 without prefix for API
}

export interface ProductFolder {
  id: string;
  folderName: string;
  parentFolder?: string; // e.g. "handmade product hero image"
  userContext?: string; // Merchant notes/context for AI accuracy
  hasCustomContext?: boolean; // True when merchant explicitly customized context for this product
  title: string;
  handle: string;
  descriptionHtml: string;
  shortDescription: string;
  category: string; // e.g. "Apparel & Accessories > Handbags, Wallets & Cases > Handbags"
  shopifyCategoryId?: string; // Official Shopify Taxonomy Category GID/ID if mapped
  productType: string; // e.g. "Handbag"
  vendor: 'Madhues' | (string & {}); // defaults to 'Madhues'
  tags: string[];
  trendingKeywords: string[];
  sku: string;
  barcode?: string;
  price: number;
  compareAtPrice?: number;
  costPerItem?: number;
  inventoryQuantity: number; // default: 1
  inventoryPolicy?: 'continue' | 'deny'; // default: 'continue' (Continue selling when out of stock: ALLOW)
  chargesTax?: boolean; // default: false ("charges tax: no")
  salesChannels?: string[]; // default: ['all'] ("channels: all")
  publishedScope?: 'global' | 'web'; // default: 'global' (All sales channels)
  seoTitle: string;
  seoDescription: string;
  images: ProductImage[];
  status: 'pending' | 'analyzing' | 'completed' | 'error';
  errorMessage?: string;
  aiEngineUsed?: 'gemini' | 'ollama' | 'lmstudio' | 'local-offline';
  modelUsed?: string; // Specific model id used e.g. 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.7-flash'
  lastModified: number;
}

export type AiEngineType = 'gemini' | 'ollama' | 'lmstudio' | 'local-offline';

export interface GeminiModelInfo {
  id: string;
  name: string;
  version: string;
  description: string;
  badge: string;
  badgeColor: string;
  isPrimaryCandidate?: boolean;
}

export const SUPPORTED_GEMINI_MODELS: GeminiModelInfo[] = [
  {
    id: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    version: '3.8',
    description: 'Flagship multimodal vision & high-speed reasoning model. Best for deep Shopify taxonomy.',
    badge: 'Flagship Model',
    badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    isPrimaryCandidate: true,
  },
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash Lite',
    version: '3.5 Lite',
    description: 'High-availability low-latency multimodal model with instant failover reliability.',
    badge: 'High Availability',
    badgeColor: 'bg-green-500/20 text-green-300 border-green-500/30',
    isPrimaryCandidate: true,
  },
  {
    id: 'gemini-3.5-flash',
    name: 'Gemini 3.5 Flash',
    version: '3.5',
    description: 'Balanced vision & rich HTML catalog copywriting with consistent throughput.',
    badge: 'Fast & Stable',
    badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/30',
    isPrimaryCandidate: true,
  },
  {
    id: 'gemini-3.6-flash',
    name: 'Gemini 3.6 Flash',
    version: '3.6',
    description: 'Next-gen Flash model with fast structured output and broad category comprehension.',
    badge: 'Free Tier',
    badgeColor: 'bg-emerald-600/20 text-emerald-300 border-emerald-600/30',
    isPrimaryCandidate: true,
  },
  {
    id: 'gemini-flash-latest',
    name: 'Gemini Flash Latest',
    version: 'Latest',
    description: 'Always points to the newest stable Flash multimodal model endpoint with high availability.',
    badge: 'Stable Latest',
    badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
    isPrimaryCandidate: true,
  },
  {
    id: 'gemini-3.1-flash-lite',
    name: 'Gemini 3.1 Flash Lite',
    version: '3.1',
    description: 'Ultra-low latency model. Instant backup during high-traffic surges.',
    badge: 'Ultra Fast',
    badgeColor: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
    isPrimaryCandidate: true,
  },
  {
    id: 'gemini-3.1-flash-lite-preview',
    name: 'Gemini 3.1 Flash Lite Preview',
    version: '3.1 Preview',
    description: 'Dedicated preview tier providing independent request quota for seamless failover.',
    badge: 'Independent Quota',
    badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
    isPrimaryCandidate: true,
  },
  {
    id: 'gemini-3.7-flash',
    name: 'Gemini 3.7 Flash',
    version: '3.7',
    description: 'Gemini 3.7 vision model with hybrid reasoning for complex e-commerce cataloging.',
    badge: 'Deep Reasoning',
    badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
    isPrimaryCandidate: true,
  },
  {
    id: 'gemini-3.1-pro-preview',
    name: 'Gemini 3.1 Pro',
    version: '3.1 Pro',
    description: 'Complex category classification and nuanced e-commerce product feature analysis.',
    badge: 'Pro Tier',
    badgeColor: 'bg-violet-500/20 text-violet-300 border-violet-500/30',
    isPrimaryCandidate: true,
  },
];

export const DEFAULT_FALLBACK_MODELS: string[] = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite-preview',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
  'gemini-flash-latest',
  'gemini-3.7-flash',
];

export function formatModelDisplayName(modelId?: string): string {
  if (!modelId) return 'Gemini AI';
  const found = SUPPORTED_GEMINI_MODELS.find((m) => m.id === modelId);
  if (found) return found.name;
  if (modelId === 'local-offline') return 'Smart Heuristic';
  if (modelId === 'ollama') return 'Local Ollama';
  if (modelId === 'lmstudio') return 'Local LM Studio';
  return modelId
    .replace('models/', '')
    .replace('-preview-12-2025', '')
    .replace('-preview-02-2025', '')
    .replace('-preview', '');
}

export interface AiEngineConfig {
  type: AiEngineType;
  // Gemini options
  geminiModel: string;
  geminiFallbackModels?: string[];
  enableModelFallback?: boolean;
  // Local Ollama options
  ollamaEndpoint: string; // e.g. "http://localhost:11434"
  ollamaModel: string; // e.g. "llava", "moondream", "llama3.2-vision", "qwen2.5-vl"
  // LM Studio / OpenAI compatible options
  lmStudioEndpoint: string; // e.g. "http://localhost:1234/v1"
  lmStudioModel: string;
  // Custom Prompts / Preferences
  tone: 'professional' | 'luxurious' | 'trendy' | 'minimalist' | 'seo-aggressive';
  defaultVendor: string; // 'Madhues'
  skuPrefix: string;
  skuPattern: string; // e.g. "{CAT}-{NUM}" or "{VENDOR}-{BRAND}-{NUM}"
  includeHtmlFormatting: boolean;
  currency: string;
  defaultPrice: number;
  defaultInventoryQuantity?: number; // 1
  defaultInventoryPolicy?: 'continue' | 'deny'; // 'continue' (Default Allow out of stock purchase)
  defaultChargesTax?: boolean; // false
  userContext?: string; // Global catalog/brand context
}

export interface AnalysisProgress {
  total: number;
  completed: number;
  currentProduct?: string;
  isProcessing: boolean;
  errors: number;
}

export interface ShopifySyncConfig {
  shopDomain: string; // e.g. "my-brand.myshopify.com"
  accessToken: string; // "shpat_..."
  apiVersion: string; // e.g. "2026-01"
  publishStatus: 'DRAFT' | 'ACTIVE';
  publishedScope?: 'global' | 'web'; // 'global' = all sales channels
  publishToAllChannels?: boolean; // default: true (Publishes to Online Store, POS, Shop App, Socials)
  inventoryPolicy?: 'continue' | 'deny'; // default: 'continue' (Continue selling when out of stock: Allow)
  salesChannels?: string[]; // ['all']
  chargesTax?: boolean; // false
}
