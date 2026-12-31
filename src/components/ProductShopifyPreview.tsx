import React, { useState, useEffect } from 'react';
import { 
  ShoppingBag, 
  Star, 
  ShieldCheck, 
  Truck, 
  RotateCcw, 
  Share2, 
  Heart, 
  Search, 
  FileSpreadsheet, 
  Check, 
  Copy, 
  Sparkles, 
  Tag, 
  ExternalLink,
  ChevronRight,
  ChevronDown,
  Layers,
  ArrowLeft,
  GripVertical,
  Move
} from 'lucide-react';
import { ProductFolder, ProductImage, formatModelDisplayName } from '../types';

interface ProductShopifyPreviewProps {
  product: ProductFolder;
  allProducts?: ProductFolder[];
  onSelectProduct?: (product: ProductFolder) => void;
  onClose?: () => void;
  onEdit?: (product: ProductFolder) => void;
  onReorderImages?: (reorderedImages: ProductImage[]) => void;
}

export const ProductShopifyPreview: React.FC<ProductShopifyPreviewProps> = ({
  product,
  allProducts,
  onSelectProduct,
  onClose,
  onEdit,
  onReorderImages,
}) => {
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [copiedCsv, setCopiedCsv] = useState(false);
  const [activeTab, setActiveTab] = useState<'store' | 'serp' | 'raw-csv'>('store');
  const [openAccordion, setOpenAccordion] = useState<'desc' | 'shipping' | 'care' | ''>('desc');
  const [draggedImgIdx, setDraggedImgIdx] = useState<number | null>(null);
  const [dragOverImgIdx, setDragOverImgIdx] = useState<number | null>(null);

  useEffect(() => {
    setActiveImageIdx(0);
    setQuantity(1);
  }, [product.id]);

  const images = product.images || [];
  const currentImage = images[activeImageIdx] || images[0];

  const handleDragStart = (e: React.DragEvent, idx: number) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
    setDraggedImgIdx(idx);
  };

  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverImgIdx !== idx) {
      setDragOverImgIdx(idx);
    }
  };

  const handleDragLeave = () => {
    setDragOverImgIdx(null);
  };

  const handleDrop = (e: React.DragEvent, targetIdx: number) => {
    e.preventDefault();
    if (draggedImgIdx === null || draggedImgIdx === targetIdx) {
      setDraggedImgIdx(null);
      setDragOverImgIdx(null);
      return;
    }

    const reordered = [...images];
    const [moved] = reordered.splice(draggedImgIdx, 1);
    reordered.splice(targetIdx, 0, moved);

    if (activeImageIdx === draggedImgIdx) {
      setActiveImageIdx(targetIdx);
    } else if (draggedImgIdx < activeImageIdx && targetIdx >= activeImageIdx) {
      setActiveImageIdx(activeImageIdx - 1);
    } else if (draggedImgIdx > activeImageIdx && targetIdx <= activeImageIdx) {
      setActiveImageIdx(activeImageIdx + 1);
    }

    setDraggedImgIdx(null);
    setDragOverImgIdx(null);

    if (onReorderImages) {
      onReorderImages(reordered);
    }
  };

  const handleCopyHandle = () => {
    navigator.clipboard.writeText(product.handle || product.title);
    setCopiedCsv(true);
    setTimeout(() => setCopiedCsv(false), 2000);
  };

  return (
    <div className="bg-[#0C0C0E] rounded-2xl border border-slate-800/80 overflow-hidden shadow-2xl">
      
      {/* Top Bar: Selector & View Modes */}
      <div className="p-4 bg-[#121215] text-white flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
        <div className="flex items-center gap-3">
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-white rounded-lg transition"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Shopify Live Storefront Preview
              </span>
              <span className="text-xs text-slate-400">| Dawn Theme 2.0</span>
              {(product.modelUsed || product.aiEngineUsed) && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-950/70 text-emerald-300 border border-emerald-800/80">
                  <Sparkles className="w-2.5 h-2.5 text-emerald-400" />
                  <span>{formatModelDisplayName(product.modelUsed || product.aiEngineUsed)}</span>
                </span>
              )}
            </div>
            <h3 className="text-sm font-bold text-white truncate max-w-md">
              {product.title || product.folderName}
            </h3>
          </div>
        </div>

        {/* Product Dropdown if multiple products exist */}
        {allProducts && allProducts.length > 1 && onSelectProduct && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Select Product:</span>
            <select
              value={product.id}
              onChange={(e) => {
                const found = allProducts.find((p) => p.id === e.target.value);
                if (found) {
                  onSelectProduct(found);
                  setActiveImageIdx(0);
                }
              }}
              className="bg-[#18181B] text-slate-200 text-xs rounded-lg px-2.5 py-1.5 border border-slate-700 focus:outline-none focus:border-emerald-500"
            >
              {allProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title || p.folderName}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* View Switcher Tabs */}
        <div className="flex items-center bg-[#18181B] p-0.5 rounded-lg border border-slate-800 text-xs">
          <button
            onClick={() => setActiveTab('store')}
            className={`px-3 py-1 rounded-md transition font-medium ${
              activeTab === 'store' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Storefront Page
          </button>
          <button
            onClick={() => setActiveTab('serp')}
            className={`px-3 py-1 rounded-md transition font-medium ${
              activeTab === 'serp' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Google SERP SEO
          </button>
          <button
            onClick={() => setActiveTab('raw-csv')}
            className={`px-3 py-1 rounded-md transition font-medium ${
              activeTab === 'raw-csv' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            CSV Mapping
          </button>
        </div>

      </div>

      {/* Main Content Areas */}
      {activeTab === 'store' && (
        <div className="p-6 md:p-8 bg-[#0C0C0E]">
          
          {/* Mock Shopify Breadcrumbs */}
          <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-6 flex-wrap">
            <span>Home</span>
            <ChevronRight className="w-3 h-3" />
            <span>Catalog</span>
            <ChevronRight className="w-3 h-3" />
            <span className="text-white font-medium">{product.category || 'General'}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
            
            {/* Left Column: Image Gallery */}
            <div className="lg:col-span-7 space-y-4">
              {/* Main Display Image */}
              <div className="relative aspect-square rounded-2xl bg-[#18181B] border border-slate-800 overflow-hidden shadow-xl">
                {currentImage ? (
                  <img
                    src={currentImage.previewUrl}
                    alt={currentImage.altText || product.title}
                    className="w-full h-full object-contain p-4 transition-all duration-300"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-500">
                    No image available
                  </div>
                )}

                {/* Compare At Price Discount Pill */}
                {product.compareAtPrice && product.compareAtPrice > product.price && (
                  <span className="absolute top-4 left-4 px-2.5 py-1 bg-rose-600 text-white text-xs font-bold uppercase rounded-md shadow-xs">
                    Save {Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)}%
                  </span>
                )}

                {/* Renamed Filename & Alt Text Floating Overlay */}
                {currentImage && (
                  <div className="absolute bottom-3 left-3 right-3 bg-black/85 backdrop-blur-md text-white text-[11px] p-2.5 rounded-xl border border-slate-800 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-emerald-400 truncate">
                        🏷️ {currentImage.suggestedFilename || currentImage.originalName}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {activeImageIdx + 1} of {images.length}
                      </span>
                    </div>
                    <p className="text-slate-300 text-[10px] line-clamp-1 italic">
                      Alt: "{currentImage.altText || product.title}"
                    </p>
                  </div>
                )}
              </div>

              {/* Thumbnail Gallery with Drag & Drop */}
              {images.length > 1 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <GripVertical className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Drag thumbnails to reorder gallery</span>
                    </span>
                    <span className="text-emerald-400 font-mono text-[10px]">#1 = Hero Photo</span>
                  </div>

                  <div className="grid grid-cols-5 gap-3">
                    {images.map((img, idx) => {
                      const isDragging = draggedImgIdx === idx;
                      const isDragOver = dragOverImgIdx === idx;

                      return (
                        <div
                          key={img.id || idx}
                          draggable
                          onDragStart={(e) => handleDragStart(e, idx)}
                          onDragOver={(e) => handleDragOver(e, idx)}
                          onDragLeave={handleDragLeave}
                          onDrop={(e) => handleDrop(e, idx)}
                          onDragEnd={() => {
                            setDraggedImgIdx(null);
                            setDragOverImgIdx(null);
                          }}
                          onClick={() => setActiveImageIdx(idx)}
                          className={`relative aspect-square rounded-xl bg-[#18181B] border overflow-hidden p-1 transition cursor-grab active:cursor-grabbing select-none group/prevthumb ${
                            isDragging
                              ? 'opacity-30 scale-95 border-dashed border-emerald-500'
                              : isDragOver
                              ? 'border-emerald-400 ring-2 ring-emerald-500 scale-105 shadow-md shadow-emerald-950'
                              : activeImageIdx === idx
                              ? 'border-emerald-500 ring-2 ring-emerald-950 shadow-xs'
                              : 'border-slate-800 hover:border-slate-700 opacity-75 hover:opacity-100'
                          }`}
                          title={`#${idx + 1}: ${img.suggestedFilename || img.originalName} (Drag to rearrange)`}
                        >
                          <img
                            src={img.previewUrl}
                            alt={img.altText}
                            className="w-full h-full object-cover rounded-lg pointer-events-none"
                            referrerPolicy="no-referrer"
                          />

                          {/* Position Badge */}
                          <span
                            className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold leading-none shadow-xs ${
                              idx === 0 ? 'bg-emerald-600 text-white' : 'bg-black/80 text-slate-300'
                            }`}
                          >
                            {idx === 0 ? '★1' : `#${idx + 1}`}
                          </span>

                          {/* Hover drag overlay */}
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/prevthumb:opacity-100 flex items-center justify-center transition-opacity pointer-events-none rounded-lg">
                            <Move className="w-4 h-4 text-white drop-shadow" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Product Purchase Panel & Details */}
            <div className="lg:col-span-5 space-y-6">
              
              <div>
                {/* Vendor & Rating */}
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    {product.vendor || 'Madhues'}
                  </span>
                  <div className="flex items-center gap-1 text-amber-400 text-xs font-semibold">
                    <div className="flex items-center">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                    <span className="text-slate-400 font-normal">(4.9 · 128 reviews)</span>
                  </div>
                </div>

                {/* Product Title */}
                <h1 className="text-2xl font-extrabold text-white leading-tight">
                  {product.title || product.folderName}
                </h1>

                {/* SKU & Stock Info */}
                <div className="flex items-center gap-3 mt-2 text-xs text-slate-400 font-mono">
                  <span>SKU: <strong className="text-slate-200">{product.sku || 'N/A'}</strong></span>
                  <span>•</span>
                  <span className="text-emerald-400 font-sans font-medium flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                    In stock ({product.inventoryQuantity !== undefined ? product.inventoryQuantity : 1} {product.inventoryQuantity === 1 ? 'unit' : 'units'} ready)
                  </span>
                </div>
              </div>

              {/* Price Display */}
              <div className="flex items-baseline gap-3 pb-4 border-b border-slate-800">
                <span className="text-3xl font-black text-white">
                  ${Number(product.price || 39.99).toFixed(2)}
                </span>
                {Number(product.compareAtPrice) > Number(product.price || 0) && (
                  <span className="text-lg text-slate-500 line-through">
                    ${Number(product.compareAtPrice).toFixed(2)}
                  </span>
                )}
                <span className="text-xs text-slate-400">
                  {product.chargesTax ? 'Taxes included.' : 'No tax charged (Tax exempt).'} Shipping calculated at checkout.
                </span>
              </div>

              {/* Quantity and Add to Cart Buttons */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex items-center border border-slate-800 rounded-xl bg-[#121215]">
                    <button
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      className="px-3.5 py-2.5 text-slate-400 hover:bg-[#18181B] rounded-l-xl transition"
                    >
                      -
                    </button>
                    <span className="px-4 py-2.5 font-bold text-white text-sm">
                      {quantity}
                    </span>
                    <button
                      onClick={() => setQuantity(quantity + 1)}
                      className="px-3.5 py-2.5 text-slate-400 hover:bg-[#18181B] rounded-r-xl transition"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    className="flex-1 flex items-center justify-center gap-2 py-3 px-6 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm rounded-xl shadow-md shadow-emerald-950 transition cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Add to Cart</span>
                  </button>
                </div>

                {/* Shopify Shop Pay Direct Checkout Button */}
                <button
                  type="button"
                  className="w-full py-3.5 px-6 bg-[#5A31F4] hover:bg-[#4B26DC] text-white font-bold text-sm rounded-xl shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Buy with</span>
                  <span className="bg-white text-[#5A31F4] px-2 py-0.5 rounded font-black text-xs">
                    Shop Pay
                  </span>
                </button>
              </div>

              {/* Guarantees */}
              <div className="grid grid-cols-2 gap-2 pt-2 text-xs text-slate-300">
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[#121215] border border-slate-800">
                  <Truck className="w-4 h-4 text-emerald-400" />
                  <span>Free Express Shipping</span>
                </div>
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[#121215] border border-slate-800">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>30-Day Money Guarantee</span>
                </div>
              </div>

              {/* Collapsible Accordions (Description, Materials, Shipping) */}
              <div className="border-t border-slate-800 pt-4 space-y-3">
                
                {/* Description Accordion */}
                <div className="border border-slate-800 rounded-xl bg-[#121215] overflow-hidden">
                  <button
                    onClick={() => setOpenAccordion(openAccordion === 'desc' ? '' : 'desc')}
                    className="w-full p-4 flex items-center justify-between text-left font-bold text-sm text-white"
                  >
                    <span>Product Description & Features</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${openAccordion === 'desc' ? 'rotate-180' : ''}`} />
                  </button>

                  {openAccordion === 'desc' && (
                    <div className="p-4 pt-0 text-xs text-slate-300 space-y-3 border-t border-slate-800/60">
                      {/* Rendered HTML */}
                      <div
                        className="prose prose-invert prose-xs max-w-none text-slate-300 space-y-2 [&>h3]:font-bold [&>h3]:text-white [&>h3]:text-xs [&>h3]:mt-2 [&>ul]:list-disc [&>ul]:pl-4 [&>ul>li]:mb-1"
                        dangerouslySetInnerHTML={{ __html: product.descriptionHtml }}
                      />
                    </div>
                  )}
                </div>

                {/* Tags & Keywords Pill Box */}
                {product.tags && product.tags.length > 0 && (
                  <div className="p-3 bg-[#121215] rounded-xl border border-slate-800 space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5 text-slate-400" />
                      Trending Shopify Tags ({product.tags.length})
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {product.tags.map((t, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 bg-[#18181B] text-slate-300 text-[10px] font-medium rounded-md border border-slate-800"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              </div>

              {/* Edit Trigger */}
              {onEdit && (
                <button
                  onClick={() => onEdit(product)}
                  className="w-full py-2 bg-[#18181B] hover:bg-[#27272A] text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 transition"
                >
                  Edit Product Details & HTML Specs
                </button>
              )}

            </div>

          </div>

        </div>
      )}

      {/* Google SERP SEO Preview Tab */}
      {activeTab === 'serp' && (
        <div className="p-8 bg-[#0C0C0E] space-y-6">
          <div>
            <h4 className="text-sm font-bold text-white">Google Search Engine Snippet (SERP)</h4>
            <p className="text-xs text-slate-400">Live preview of how this product appears on Google Search results.</p>
          </div>

          {/* Google SERP Card */}
          <div className="max-w-2xl bg-[#121215] p-5 rounded-xl border border-slate-800 shadow-xl space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-800/80 flex items-center justify-center font-bold text-[10px]">
                S
              </div>
              <div className="text-xs text-slate-300">
                <span className="font-semibold">{product.vendor || 'YourStore'}</span>
                <span className="text-slate-500 ml-1 text-[11px]">https://yourstore.com/products/{product.handle}</span>
              </div>
            </div>

            <h3 className="text-lg text-blue-400 hover:underline font-medium cursor-pointer leading-snug">
              {product.seoTitle || product.title}
            </h3>

            <p className="text-xs text-slate-300 leading-relaxed">
              <span className="text-slate-500">{new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} — </span>
              {product.seoDescription || product.shortDescription || 'Shop premium products on our official store.'}
            </p>

            <div className="pt-2 flex items-center gap-3 text-[11px] text-slate-400 border-t border-slate-800">
              <span className="font-semibold text-emerald-400">★ 4.9 (128)</span>
              <span>•</span>
              <span className="font-bold text-white">${Number(product.price || 39.99).toFixed(2)}</span>
              <span>•</span>
              <span className="text-emerald-400 font-medium">In stock</span>
            </div>
          </div>

          {/* SEO Metadata Details */}
          <div className="max-w-2xl grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-[#121215] rounded-xl border border-slate-800 text-xs space-y-1">
              <div className="flex justify-between text-slate-400 font-medium">
                <span>SEO Title</span>
                <span className={product.seoTitle?.length > 60 ? 'text-amber-400' : 'text-emerald-400'}>
                  {product.seoTitle?.length || 0} / 60 chars
                </span>
              </div>
              <p className="font-semibold text-white">{product.seoTitle}</p>
            </div>

            <div className="p-4 bg-[#121215] rounded-xl border border-slate-800 text-xs space-y-1">
              <div className="flex justify-between text-slate-400 font-medium">
                <span>SEO Description</span>
                <span className={product.seoDescription?.length > 160 ? 'text-amber-400' : 'text-emerald-400'}>
                  {product.seoDescription?.length || 0} / 160 chars
                </span>
              </div>
              <p className="text-slate-300 line-clamp-2">{product.seoDescription}</p>
            </div>
          </div>

        </div>
      )}

      {/* Raw Shopify CSV Mapping View */}
      {activeTab === 'raw-csv' && (
        <div className="p-6 bg-[#0C0C0E] text-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold text-white">Shopify CSV Mapping Specification</h4>
              <p className="text-xs text-slate-400">Exact rows and columns generated for this product.</p>
            </div>

            <button
              onClick={handleCopyHandle}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#18181B] hover:bg-[#27272A] text-xs font-semibold rounded-lg border border-slate-700 text-white transition"
            >
              {copiedCsv ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCsv ? 'Copied Handle!' : 'Copy Handle'}</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#121215] font-mono text-xs p-4 space-y-2">
            <div className="grid grid-cols-4 gap-2 text-slate-400 border-b border-slate-800 pb-2 font-bold">
              <span>Field Name</span>
              <span className="col-span-3">Assigned Value</span>
            </div>

            <div className="grid grid-cols-4 gap-2 py-1">
              <span className="text-emerald-400">Handle:</span>
              <span className="col-span-3 text-slate-300">{product.handle}</span>
            </div>
            <div className="grid grid-cols-4 gap-2 py-1">
              <span className="text-emerald-400">Title:</span>
              <span className="col-span-3 text-white font-sans font-bold">{product.title}</span>
            </div>
            <div className="grid grid-cols-4 gap-2 py-1">
              <span className="text-emerald-400">Product Category:</span>
              <span className="col-span-3 text-slate-300">{product.category}</span>
            </div>
            <div className="grid grid-cols-4 gap-2 py-1">
              <span className="text-emerald-400">Vendor:</span>
              <span className="col-span-3 text-slate-300">{product.vendor}</span>
            </div>
            <div className="grid grid-cols-4 gap-2 py-1">
              <span className="text-emerald-400">Variant SKU:</span>
              <span className="col-span-3 text-amber-400">{product.sku}</span>
            </div>
            <div className="grid grid-cols-4 gap-2 py-1">
              <span className="text-emerald-400">Variant Price:</span>
              <span className="col-span-3 text-slate-300">${Number(product.price || 0).toFixed(2)}</span>
            </div>
            <div className="grid grid-cols-4 gap-2 py-1">
              <span className="text-emerald-400">Tags:</span>
              <span className="col-span-3 text-slate-300">{product.tags?.join(', ')}</span>
            </div>
            <div className="grid grid-cols-4 gap-2 py-1">
              <span className="text-emerald-400">Images ({images.length}):</span>
              <div className="col-span-3 space-y-1 text-[11px]">
                {images.map((img, idx) => (
                  <div key={idx} className="bg-[#18181B] p-1.5 rounded border border-slate-800">
                    <span className="text-emerald-400 font-bold">#{idx + 1}: </span>
                    <span className="text-white">{img.suggestedFilename}</span>
                    <span className="text-slate-400 block text-[10px]">Alt: "{img.altText}"</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
