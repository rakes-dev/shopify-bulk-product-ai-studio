import React, { useState, useEffect, useRef } from 'react';
import { 
  Header 
} from './components/Header';
import { 
  FolderUploader 
} from './components/FolderUploader';
import { 
  ProductCard 
} from './components/ProductCard';
import { 
  ProductShopifyPreview 
} from './components/ProductShopifyPreview';
import { 
  ProductEditorModal 
} from './components/ProductEditorModal';
import { 
  AiEngineModal 
} from './components/AiEngineModal';
import { 
  ShopifyDirectSyncModal 
} from './components/ShopifyDirectSyncModal';
import { 
  ImagesManagerView 
} from './components/ImagesManagerModal';
import { 
  BatchActionsBar 
} from './components/BatchActionsBar';
import { 
  ProductFolder, 
  ProductImage,
  AiEngineConfig,
  formatModelDisplayName,
  DEFAULT_FALLBACK_MODELS,
  SUPPORTED_GEMINI_MODELS
} from './types';
import { 
  downloadShopifyCsv 
} from './lib/shopifyCsvExport';
import { 
  downloadProductZipBundle 
} from './lib/zipExporter';
import { 
  runProductAnalysis,
  runOfflineHeuristicAnalysis,
  AnalysisResult
} from './lib/localAiRunner';
import { 
  Layers, 
  Info,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

const escapeHtml = (text: string): string =>
  String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const MERCHANT_NOTE_REGEX = /<p class="product-merchant-note">[\s\S]*?<\/p>/i;

const applyContextToPendingProduct = (
  product: ProductFolder,
  nextContext: string
): ProductFolder => {
  const trimmed = nextContext.trim();
  const nextUserContext = trimmed || undefined;
  let descriptionHtml = product.descriptionHtml;
  let shortDescription = product.shortDescription;

  if (product.status === 'pending') {
    const noteHtml = trimmed
      ? `<p class="product-merchant-note"><em>${escapeHtml(trimmed)}</em></p>`
      : '';

    if (MERCHANT_NOTE_REGEX.test(descriptionHtml)) {
      descriptionHtml = descriptionHtml.replace(MERCHANT_NOTE_REGEX, () => noteHtml);
    } else if (trimmed && descriptionHtml.includes('Ready for AI Vision cataloging.')) {
      descriptionHtml = `${descriptionHtml}${noteHtml}`;
    }

    const defaultShort = `${product.title} featuring handcrafted build with ${product.images.length} studio images.`;
    const looksLikeDefaultShort =
      shortDescription === defaultShort ||
      shortDescription.startsWith(`${product.title} - `) ||
      shortDescription.startsWith(`${product.title} featuring handcrafted build`);

    if (looksLikeDefaultShort) {
      shortDescription = trimmed
        ? `${product.title} - ${trimmed.slice(0, 90)}${trimmed.length > 90 ? '...' : ''}`
        : defaultShort;
    }
  }

  if (
    product.userContext === nextUserContext &&
    product.hasCustomContext === false &&
    product.descriptionHtml === descriptionHtml &&
    product.shortDescription === shortDescription
  ) {
    return product;
  }

  return {
    ...product,
    userContext: nextUserContext,
    hasCustomContext: false,
    descriptionHtml,
    shortDescription,
    lastModified: Date.now(),
  };
};

const DEFAULT_AI_CONFIG: AiEngineConfig = {
  type: 'gemini',
  geminiModel: 'gemini-3.8-flash',
  geminiFallbackModels: DEFAULT_FALLBACK_MODELS,
  enableModelFallback: true,
  ollamaEndpoint: 'http://localhost:11434',
  ollamaModel: 'llava',
  lmStudioEndpoint: 'http://localhost:1234/v1',
  lmStudioModel: 'default',
  tone: 'professional',
  defaultVendor: 'Madhues',
  skuPrefix: 'SHOP',
  skuPattern: '{CAT}-{NUM}',
  includeHtmlFormatting: true,
  currency: 'USD',
  defaultPrice: 39.99,
};

export default function App() {
  const [products, setProducts] = useState<ProductFolder[]>(() => {
    const saved = localStorage.getItem('shopify_catalog_products');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Filter out legacy mock data if present and reset interrupted analyzing states
        if (Array.isArray(parsed) && parsed.every((p: any) => !p.id?.startsWith('sample-'))) {
          return parsed.map((p: ProductFolder) =>
            p.status === 'analyzing' ? { ...p, status: 'pending' } : p
          );
        }
      } catch (e) {
        console.error('Failed to parse saved catalog:', e);
      }
    }
    return [];
  });

  const [aiConfig, setAiConfig] = useState<AiEngineConfig>(() => {
    const savedContext = localStorage.getItem('shopify_user_context') || '';
    const saved = localStorage.getItem('shopify_ai_engine_config');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const supportedIds = SUPPORTED_GEMINI_MODELS.map((m) => m.id);
        const hasSavedFallbacks = Array.isArray(parsed.geminiFallbackModels);
        const validExistingFallbacks = hasSavedFallbacks
          ? parsed.geminiFallbackModels.filter((id: string) => supportedIds.includes(id))
          : DEFAULT_FALLBACK_MODELS;
        return {
          ...DEFAULT_AI_CONFIG,
          ...parsed,
          geminiModel: supportedIds.includes(parsed.geminiModel) ? parsed.geminiModel : DEFAULT_AI_CONFIG.geminiModel,
          geminiFallbackModels: hasSavedFallbacks ? validExistingFallbacks : DEFAULT_FALLBACK_MODELS,
          userContext: parsed.userContext !== undefined ? parsed.userContext : savedContext,
        };
      } catch (e) {}
    }
    return {
      ...DEFAULT_AI_CONFIG,
      userContext: savedContext,
    };
  });

  const [activeTab, setActiveTab] = useState<'catalog' | 'images' | 'shopify-preview'>('catalog');
  const [editingProduct, setEditingProduct] = useState<ProductFolder | null>(null);
  const [previewProductId, setPreviewProductId] = useState<string | null>(null);
  const [isAiSettingsOpen, setIsAiSettingsOpen] = useState(false);
  const [isShopifySyncOpen, setIsShopifySyncOpen] = useState(false);

  // Search and Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed' | 'error'>('all');

  // Batch Processing State
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0, currentProduct: '' });
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Save changes to localStorage
  useEffect(() => {
    try {
      // Clean non-serializable File objects for localStorage
      const serializable = products.map((p) => ({
        ...p,
        images: p.images.map(({ file, ...rest }) => rest),
      }));
      localStorage.setItem('shopify_catalog_products', JSON.stringify(serializable));
    } catch (e) {
      console.warn('Storage quota exceeded or error:', e);
    }
  }, [products]);

  useEffect(() => {
    localStorage.setItem('shopify_ai_engine_config', JSON.stringify(aiConfig));
  }, [aiConfig]);

  const showToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToastMessage({ text, type });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const mergeAnalysisIntoProduct = (
    p: ProductFolder,
    result: AnalysisResult,
    engineFallback: ProductFolder['aiEngineUsed'],
    modelFallback?: string
  ): ProductFolder => {
    const updatedImages = p.images.map((img, idx) => {
      const aiImg =
        result.images?.find((i) => i.originalName === img.originalName) ||
        result.images?.[idx];
      return {
        ...img,
        altText: aiImg?.altText || `${result.title} view ${idx + 1}`,
        suggestedFilename: aiImg?.suggestedFilename || img.suggestedFilename,
        isPrimary: aiImg?.isPrimary ?? (idx === 0),
      };
    });

    const numPrice = Number(result.price);
    const numCompare = Number(result.compareAtPrice);

    return {
      ...p,
      title: result.title || p.title,
      descriptionHtml: result.descriptionHtml || p.descriptionHtml,
      shortDescription: result.shortDescription || p.shortDescription,
      category: result.category || p.category,
      productType: result.productType || p.productType,
      vendor: result.vendor || p.vendor,
      tags: Array.isArray(result.tags) ? result.tags : p.tags,
      trendingKeywords: Array.isArray(result.trendingKeywords) ? result.trendingKeywords : p.trendingKeywords,
      sku: result.sku || p.sku,
      price: Number.isFinite(numPrice) && numPrice > 0 ? numPrice : p.price,
      compareAtPrice: Number.isFinite(numCompare) && numCompare > 0 ? numCompare : p.compareAtPrice,
      seoTitle: result.seoTitle || p.seoTitle,
      seoDescription: result.seoDescription || p.seoDescription,
      images: updatedImages,
      status: 'completed',
      aiEngineUsed: result.aiEngineUsed || engineFallback,
      modelUsed: result.modelUsed || modelFallback,
      lastModified: Date.now(),
    };
  };

  // Add loaded folders
  const handleFoldersLoaded = (newFolders: ProductFolder[]) => {
    setProducts((prev) => [...newFolders, ...prev]);
    showToast(`Loaded ${newFolders.length} product folders ready for AI generation!`, 'success');
  };

  // Run AI Analysis for a single product
  const handleAnalyzeSingle = async (productToAnalyze: ProductFolder) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productToAnalyze.id ? { ...p, status: 'analyzing', errorMessage: undefined } : p))
    );

    try {
      const result = await runProductAnalysis(productToAnalyze, aiConfig);

      setProducts((prev) =>
        prev.map((p) =>
          p.id !== productToAnalyze.id
            ? p
            : mergeAnalysisIntoProduct(
                p,
                result,
                aiConfig.type,
                result.aiEngineUsed === 'local-offline' ? 'local-offline' : aiConfig.geminiModel
              )
        )
      );

      const modelName = formatModelDisplayName(result.modelUsed || result.aiEngineUsed);
      if (result.fallbackNotice) {
        showToast(`Cataloged "${result.title}" (${result.fallbackNotice})`, 'info');
      } else {
        showToast(`AI analysis completed for "${result.title || productToAnalyze.folderName}" via ${modelName}`, 'success');
      }
    } catch (err: any) {
      console.error('Analysis error for product:', err);
      // Try safety heuristic fallback so user is never stranded
      try {
        const fallbackResult = await runOfflineHeuristicAnalysis(productToAnalyze, aiConfig);
        setProducts((prev) =>
          prev.map((p) =>
            p.id !== productToAnalyze.id
              ? p
              : mergeAnalysisIntoProduct(p, fallbackResult, 'local-offline', 'local-offline')
          )
        );
        showToast(`Cataloged "${fallbackResult.title}" using Smart Heuristic fallback`, 'info');
      } catch {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === productToAnalyze.id ? { ...p, status: 'error', errorMessage: err.message || 'AI analysis failed' } : p
          )
        );
        showToast(`Analysis error: ${err.message}`, 'error');
      }
    }
  };

  // Run Batch AI on all pending (or all) products
  const handleRunBatchAi = async () => {
    const targetProducts = products.filter((p) => p.status === 'pending');
    const toProcess = targetProducts.length > 0 ? targetProducts : products;

    if (toProcess.length === 0) return;

    setIsProcessingBatch(true);
    setBatchProgress({ current: 0, total: toProcess.length, currentProduct: '' });

    let successCount = 0;
    let fallbackCount = 0;

    for (let i = 0; i < toProcess.length; i++) {
      const prod = toProcess[i];
      setBatchProgress({
        current: i + 1,
        total: toProcess.length,
        currentProduct: prod.title || prod.folderName,
      });

      // Set status analyzing
      setProducts((prev) =>
        prev.map((p) => (p.id === prod.id ? { ...p, status: 'analyzing', errorMessage: undefined } : p))
      );

      // Throttling delay between batch requests (800ms) to respect rate limits
      if (i > 0) {
        await new Promise((r) => setTimeout(r, 800));
      }

      try {
        const result = await runProductAnalysis(prod, aiConfig);

        setProducts((prev) =>
          prev.map((p) =>
            p.id !== prod.id
              ? p
              : mergeAnalysisIntoProduct(
                  p,
                  result,
                  aiConfig.type,
                  result.aiEngineUsed === 'local-offline' ? 'local-offline' : aiConfig.geminiModel
                )
          )
        );
        if (result.aiEngineUsed === 'local-offline' || result.fallbackNotice) {
          fallbackCount++;
        }
        successCount++;
      } catch (err: any) {
        console.warn('Batch error on product, attempting smart heuristic fallback:', prod.folderName, err);
        // Automatic heuristic fallback so batch never fails or leaves un-cataloged items
        try {
          const fallbackResult = await runOfflineHeuristicAnalysis(prod, aiConfig);

          setProducts((prev) =>
            prev.map((p) =>
              p.id !== prod.id
                ? p
                : mergeAnalysisIntoProduct(p, fallbackResult, 'local-offline', 'local-offline')
            )
          );
          fallbackCount++;
          successCount++;
        } catch {
          setProducts((prev) =>
            prev.map((p) =>
              p.id === prod.id ? { ...p, status: 'error', errorMessage: err.message || 'AI analysis failed' } : p
            )
          );
        }
      }
    }

    setIsProcessingBatch(false);
    if (fallbackCount > 0) {
      showToast(
        `Batch finished: ${successCount} products cataloged (${fallbackCount} via Smart Heuristic fallback).`,
        'info'
      );
    } else {
      showToast(`Batch AI finished: ${successCount} of ${toProcess.length} products cataloged!`, 'success');
    }
  };

  // Update global context and sync it to all products following global context
  const handleGlobalContextChange = (nextContext: string) => {
    localStorage.setItem('shopify_user_context', nextContext);
    setAiConfig((prev) => ({ ...prev, userContext: nextContext }));
    setProducts((prev) => {
      let changed = false;
      const updated = prev.map((p) => {
        if (p.hasCustomContext) return p;
        const nextProd = applyContextToPendingProduct(p, nextContext);
        if (nextProd !== p) changed = true;
        return nextProd;
      });
      return changed ? updated : prev;
    });
  };

  // Save product from editor
  const handleSaveEditedProduct = (updated: ProductFolder) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== updated.id) return p;
        const prevTrimmed = (p.userContext || '').trim();
        const nextTrimmed = (updated.userContext || '').trim();
        let hasCustomContext = p.hasCustomContext ?? false;
        let userContext = nextTrimmed || undefined;

        if (nextTrimmed !== prevTrimmed) {
          hasCustomContext = Boolean(nextTrimmed);
        }

        return {
          ...updated,
          userContext,
          hasCustomContext,
        };
      })
    );
    setEditingProduct(null);
    showToast(`Saved changes to "${updated.title}"`, 'success');
  };

  // Update specific image filename/alt from images matrix
  const handleUpdateImageDetails = (
    productId: string,
    imageId: string,
    updates: { suggestedFilename?: string; altText?: string }
  ) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        return {
          ...p,
          images: p.images.map((img) => (img.id === imageId ? { ...img, ...updates } : img)),
        };
      })
    );
  };

  // Reorder product images (e.g. from drag & drop thumbnails)
  const handleReorderProductImages = (productId: string, reorderedImages: ProductImage[]) => {
    const updatedImages = reorderedImages.map((img, idx) => ({
      ...img,
      position: idx + 1,
      isPrimary: idx === 0,
    }));

    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        return {
          ...p,
          images: updatedImages,
          lastModified: Date.now(),
        };
      })
    );
    showToast('Image thumbnail order rearranged!', 'info');
  };

  // Delete product
  const handleDeleteProduct = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    showToast('Product folder removed.', 'info');
  };

  // Clear all
  const handleClearAll = () => {
    setProducts([]);
    showToast('Catalog cleared.', 'info');
  };

  // Export Shopify CSV
  const handleExportCsv = () => {
    if (products.length === 0) return;
    downloadShopifyCsv(products, `shopify_products_${new Date().toISOString().slice(0, 10)}.csv`);
    showToast('Shopify CSV exported successfully! Ready for Admin import.', 'success');
  };

  // Export ZIP bundle
  const handleExportZip = async () => {
    if (products.length === 0) return;
    showToast('Preparing ZIP archive with renamed image assets and CSV...', 'info');
    try {
      await downloadProductZipBundle(products);
      showToast('ZIP bundle downloaded!', 'success');
    } catch (err: any) {
      console.error('ZIP export failed:', err);
      showToast(`ZIP export failed: ${err?.message || 'Unknown error'}`, 'error');
    }
  };

  // Filter products for display
  const queryLower = searchQuery.toLowerCase();
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      (p.title || '').toLowerCase().includes(queryLower) ||
      (p.folderName || '').toLowerCase().includes(queryLower) ||
      (p.sku || '').toLowerCase().includes(queryLower) ||
      (p.category || '').toLowerCase().includes(queryLower) ||
      (p.tags || []).some((t) => String(t).toLowerCase().includes(queryLower));

    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const activePreviewProduct = products.find((p) => p.id === previewProductId) || products[0] || null;

  return (
    <div className="min-h-screen bg-[#09090B] text-slate-300 flex flex-col selection:bg-emerald-900/50 selection:text-emerald-200">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-2xl border flex items-center gap-2.5 text-xs font-semibold animate-in slide-in-from-bottom-5 duration-200 backdrop-blur-md ${
            toastMessage.type === 'success'
              ? 'bg-emerald-950/90 text-emerald-100 border-emerald-800/80 shadow-emerald-950/50'
              : toastMessage.type === 'error'
              ? 'bg-rose-950/90 text-rose-100 border-rose-800/80 shadow-rose-950/50'
              : 'bg-[#121215]/95 text-slate-100 border-slate-700/80 shadow-black/60'
          }`}
        >
          {toastMessage.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {toastMessage.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
          {toastMessage.type === 'info' && <Info className="w-4 h-4 text-emerald-400 shrink-0" />}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Main App Header */}
      <Header
        products={products}
        aiConfig={aiConfig}
        onOpenAiSettings={() => setIsAiSettingsOpen(true)}
        onOpenShopifySync={() => setIsShopifySyncOpen(true)}
        onExportCsv={handleExportCsv}
        onExportZip={handleExportZip}
        onRunBatchAi={handleRunBatchAi}
        isProcessingBatch={isProcessingBatch}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      {/* Main Workspace Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        
        {/* VIEW 1: Catalog Main Tab */}
        {activeTab === 'catalog' && (
          <div className="space-y-6">
            
            {/* Folder Dropzone */}
            <FolderUploader
              onFoldersLoaded={handleFoldersLoaded}
              productCount={products.length}
              globalContext={aiConfig.userContext}
              defaultVendor={aiConfig.defaultVendor}
              onContextChange={handleGlobalContextChange}
            />

            {/* Batch Controls Bar */}
            {products.length > 0 && (
              <BatchActionsBar
                products={products}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
                isProcessingBatch={isProcessingBatch}
                batchProgress={batchProgress}
                onRunBatchAi={handleRunBatchAi}
                onClearAll={handleClearAll}
                onExportCsv={handleExportCsv}
                onExportZip={handleExportZip}
              />
            )}

            {/* Product Cards Grid */}
            {products.length === 0 ? (
              <div className="bg-[#0C0C0E] rounded-2xl border border-slate-800/80 p-12 text-center space-y-3 shadow-xl">
                <div className="w-12 h-12 rounded-2xl bg-[#18181B] text-slate-400 flex items-center justify-center mx-auto border border-slate-800">
                  <Layers className="w-6 h-6 text-emerald-400" />
                </div>
                <h3 className="text-sm font-bold text-white">
                  No Product Folders Uploaded Yet
                </h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Drag and drop a master folder (e.g. <span className="text-emerald-300 font-mono">handmade product hero image</span>) with product sub-folders (<span className="text-slate-300 font-mono">1, 2, 3, 4</span>) above to begin AI vision cataloging.
                </p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="bg-[#0C0C0E] rounded-2xl border border-slate-800/80 p-8 text-center text-xs text-slate-400 shadow-lg">
                No products match your search filter "{searchQuery}".
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onEdit={(p) => setEditingProduct(p)}
                    onPreview={(p) => {
                      setPreviewProductId(p.id);
                      setActiveTab('shopify-preview');
                    }}
                    onAnalyzeSingle={handleAnalyzeSingle}
                    onDelete={handleDeleteProduct}
                    onReorderImages={(newImages) => handleReorderProductImages(product.id, newImages)}
                  />
                ))}
              </div>
            )}

          </div>
        )}

        {/* VIEW 2: Images Manager Matrix View */}
        {activeTab === 'images' && (
          <ImagesManagerView
            products={products}
            onUpdateImage={handleUpdateImageDetails}
            onReorderImages={handleReorderProductImages}
            onExportZip={handleExportZip}
          />
        )}

        {/* VIEW 3: Live Shopify Store Preview View */}
        {activeTab === 'shopify-preview' && (
          <div>
            {products.length === 0 ? (
              <div className="bg-[#0C0C0E] p-12 rounded-2xl text-center space-y-3 border border-slate-800 shadow-xl">
                <div className="w-12 h-12 rounded-2xl bg-[#18181B] text-slate-400 flex items-center justify-center mx-auto border border-slate-800">
                  <Layers className="w-6 h-6 text-emerald-400" />
                </div>
                <h3 className="text-sm font-bold text-white">No Products in Catalog</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">Upload a product folder from the Catalog tab to view the live Shopify store preview.</p>
                <button
                  onClick={() => setActiveTab('catalog')}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg shadow-sm shadow-emerald-950 transition cursor-pointer"
                >
                  Go to Catalog & Upload Folder
                </button>
              </div>
            ) : (
              <ProductShopifyPreview
                product={activePreviewProduct!}
                allProducts={products}
                onSelectProduct={(p) => setPreviewProductId(p.id)}
                onEdit={(p) => setEditingProduct(p)}
                onReorderImages={(newImages) => handleReorderProductImages(activePreviewProduct!.id, newImages)}
              />
            )}
          </div>
        )}

      </main>

      {/* MODAL 1: Product Specification Editor Modal */}
      {editingProduct && (
        <ProductEditorModal
          product={editingProduct}
          onSave={handleSaveEditedProduct}
          onClose={() => setEditingProduct(null)}
        />
      )}

      {/* MODAL 2: AI Engine Selection & Settings Modal */}
      {isAiSettingsOpen && (
        <AiEngineModal
          config={aiConfig}
          onSave={(newConfig) => {
            setAiConfig((prev) => ({ ...newConfig, userContext: prev.userContext }));
            showToast(`Switched AI engine to ${newConfig.type.toUpperCase()}`, 'info');
          }}
          onClose={() => setIsAiSettingsOpen(false)}
        />
      )}

      {/* MODAL 3: Shopify Direct Store Push Sync Modal */}
      {isShopifySyncOpen && (
        <ShopifyDirectSyncModal
          products={products}
          onClose={() => setIsShopifySyncOpen(false)}
        />
      )}

    </div>
  );
}
