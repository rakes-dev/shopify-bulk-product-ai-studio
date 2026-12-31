import React, { useState } from 'react';
import { 
  Sparkles, 
  ExternalLink, 
  Edit3, 
  Trash2, 
  Tag, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Eye, 
  Image as ImageIcon, 
  Layers, 
  DollarSign, 
  Barcode,
  Search,
  GripVertical,
  Move,
  Zap
} from 'lucide-react';
import { ProductFolder, ProductImage, formatModelDisplayName } from '../types';

interface ProductCardProps {
  product: ProductFolder;
  onEdit: (product: ProductFolder) => void;
  onPreview: (product: ProductFolder) => void;
  onAnalyzeSingle: (product: ProductFolder) => void;
  onDelete: (id: string) => void;
  onReorderImages?: (newImages: ProductImage[]) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onEdit,
  onPreview,
  onAnalyzeSingle,
  onDelete,
  onReorderImages,
}) => {
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [draggedImgIdx, setDraggedImgIdx] = useState<number | null>(null);
  const [dragOverImgIdx, setDragOverImgIdx] = useState<number | null>(null);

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

    // Update active index to follow moved image if active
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

  return (
    <div className="bg-[#0C0C0E] rounded-xl border border-slate-800/80 hover:border-slate-700 transition-all shadow-lg hover:shadow-2xl flex flex-col justify-between overflow-hidden group">
      
      {/* Top Bar: Subfolder Name & Status */}
      <div className="p-3.5 bg-[#121215] border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Layers className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span className="font-mono text-xs font-semibold text-slate-300 truncate" title={product.parentFolder ? `${product.parentFolder}/${product.folderName}` : product.folderName}>
            {product.parentFolder ? (
              <span>
                <span className="text-slate-500">{product.parentFolder}/</span>
                <span className="text-emerald-400 font-bold ml-0.5">{product.folderName}</span>
              </span>
            ) : (
              <span>📁 {product.folderName}</span>
            )}
          </span>
        </div>

        {/* Status Pill */}
        <div>
          {product.status === 'analyzing' ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-950/70 text-blue-300 animate-pulse border border-blue-800/70">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Analyzing...</span>
            </span>
          ) : product.status === 'completed' ? (
            product.aiEngineUsed === 'local-offline' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-950/70 text-amber-300 border border-amber-800/70" title="Cataloged using Smart E-Commerce Heuristic Fallback">
                <CheckCircle2 className="w-3 h-3 text-amber-400" />
                <span>Smart Heuristic</span>
              </span>
            ) : product.modelUsed ? (
              <span 
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-950/70 text-emerald-300 border border-emerald-800/70" 
                title={`Cataloged via ${formatModelDisplayName(product.modelUsed)}`}
              >
                <Sparkles className="w-3 h-3 text-emerald-400" />
                <span>{formatModelDisplayName(product.modelUsed)}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-950/70 text-emerald-300 border border-emerald-800/70" title="Cataloged using Google Gemini Vision AI">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span>Gemini Vision</span>
              </span>
            )
          ) : product.status === 'error' ? (
            <button
              onClick={() => onAnalyzeSingle(product)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-800/80 transition cursor-pointer"
              title={`${product.errorMessage || 'Analysis failed'} - Click to Retry`}
            >
              <AlertCircle className="w-3 h-3 text-rose-400" />
              <span>Retry</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#18181B] text-slate-400 border border-slate-800">
              <span>Ready for AI</span>
            </span>
          )}
        </div>
      </div>

      {/* Main Card Content */}
      <div className="p-4 space-y-3.5">
        
        {/* Image Display & Thumbnails */}
        <div className="flex gap-3">
          {/* Main Thumbnail */}
          <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-lg bg-[#18181B] border border-slate-800 overflow-hidden shrink-0 group/img">
            {currentImage ? (
              <img
                src={currentImage.previewUrl}
                alt={currentImage.altText || product.title}
                className="w-full h-full object-cover object-center"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-600">
                <ImageIcon className="w-6 h-6" />
                <span className="text-[10px] mt-1">No Image</span>
              </div>
            )}

            {/* Total Images Count Badge */}
            <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 bg-black/80 backdrop-blur-xs text-slate-200 text-[10px] font-medium rounded-md border border-slate-800">
              {images.length} {images.length === 1 ? 'img' : 'imgs'}
            </span>
          </div>

          {/* Product Meta & Highlights */}
          <div className="flex-1 min-w-0 flex flex-col justify-between">
            <div>
              {/* Category Breadcrumb */}
              <div className="text-[11px] text-emerald-400 font-medium truncate mb-1" title={product.category}>
                {product.category || 'Uncategorized'}
              </div>

              {/* Title */}
              <h4 className="text-sm font-bold text-white line-clamp-2 leading-snug" title={product.title}>
                {product.title || product.folderName}
              </h4>

              {/* Merchant Context indicator if present */}
              {product.userContext && (
                <div className="mt-1 text-[10px] text-emerald-400/90 line-clamp-1 italic bg-emerald-950/30 px-1.5 py-0.5 rounded border border-emerald-900/40" title={product.userContext}>
                  “{product.userContext}”
                </div>
              )}
            </div>

            {/* Price & SKU */}
            <div className="flex flex-wrap items-center justify-between gap-1 pt-1 text-xs">
              <div className="flex items-center gap-1 font-bold text-white">
                <span>${Number(product.price || 0).toFixed(2)}</span>
                {Number(product.compareAtPrice) > Number(product.price || 0) && (
                  <span className="text-[11px] font-normal text-slate-500 line-through">
                    ${Number(product.compareAtPrice).toFixed(2)}
                  </span>
                )}
              </div>
              <div className="font-mono text-[11px] text-slate-400 bg-[#18181B] px-1.5 py-0.5 rounded border border-slate-800 truncate max-w-[120px]" title={product.sku}>
                {product.sku || 'NO-SKU'}
              </div>
            </div>

          </div>
        </div>

        {/* Image Thumbnail Strip with Drag & Drop Rearrangement */}
        {images.length > 1 && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
              <span className="flex items-center gap-1">
                <GripVertical className="w-3 h-3 text-slate-500" />
                <span>Drag thumbnails to reorder</span>
              </span>
              <span className="text-emerald-500/80 font-sans">#1 is Main Photo</span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 pt-0.5 scrollbar-thin">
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
                    className={`relative w-10 h-10 rounded-lg overflow-hidden border shrink-0 transition-all cursor-grab active:cursor-grabbing group/thumb select-none ${
                      isDragging
                        ? 'opacity-40 scale-95 border-dashed border-emerald-400'
                        : isDragOver
                        ? 'border-emerald-400 ring-2 ring-emerald-500/50 scale-105 shadow-md shadow-emerald-950'
                        : activeImageIdx === idx
                        ? 'border-emerald-500 ring-2 ring-emerald-950/80'
                        : 'border-slate-800 opacity-75 hover:opacity-100 hover:border-slate-600'
                    }`}
                    title={`#${idx + 1}: ${img.suggestedFilename || img.originalName} (Drag to rearrange)`}
                  >
                    <img
                      src={img.previewUrl}
                      alt={img.altText}
                      className="w-full h-full object-cover pointer-events-none"
                      referrerPolicy="no-referrer"
                    />

                    {/* Position Badge */}
                    <span
                      className={`absolute top-0.5 left-0.5 px-1 py-0.2 rounded text-[8px] font-mono font-bold leading-none shadow-xs ${
                        idx === 0
                          ? 'bg-emerald-600 text-white'
                          : 'bg-black/75 text-slate-300'
                      }`}
                    >
                      {idx === 0 ? '★1' : `#${idx + 1}`}
                    </span>

                    {/* Hover Drag Grip Indicator */}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity pointer-events-none">
                      <Move className="w-3.5 h-3.5 text-white drop-shadow-md" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tags Pills Preview */}
        {product.tags && product.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {product.tags.slice(0, 4).map((tag, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#18181B] text-slate-300 border border-slate-800"
              >
                <Tag className="w-2.5 h-2.5 text-slate-500" />
                <span>{tag}</span>
              </span>
            ))}
            {product.tags.length > 4 && (
              <span className="text-[10px] text-slate-500 self-center font-medium">
                +{product.tags.length - 4} more
              </span>
            )}
          </div>
        )}

        {/* Publishing Defaults Badges */}
        <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono px-2 py-1 bg-[#141418] rounded-md border border-slate-800/80">
          <span className="text-emerald-400 font-semibold truncate max-w-[80px]" title={`Vendor: ${product.vendor || 'Madhues'}`}>
            @{product.vendor || 'Madhues'}
          </span>
          <span title="Inventory Quantity">Qty: {product.inventoryQuantity !== undefined ? product.inventoryQuantity : 1}</span>
          <span className="text-emerald-400/90 font-sans font-medium" title="Variant Inventory Policy: Continue selling when out of stock">
            OOS: {product.inventoryPolicy === 'deny' ? 'Deny' : 'Allow'}
          </span>
          <span className="text-blue-400 font-medium" title={`Published Scope: ${product.publishedScope === 'web' ? 'Online Store Only' : 'All Sales Channels'}`}>
            {product.publishedScope === 'web' ? 'Online Store' : 'All Channels'}
          </span>
        </div>

        {/* SEO Meta Snippet Preview */}
        {product.seoTitle && (
          <div className="bg-[#121215] p-2.5 rounded-lg border border-slate-800/80 text-[11px] space-y-0.5">
            <div className="flex items-center gap-1 text-emerald-400 font-semibold truncate">
              <Search className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="truncate">{product.seoTitle}</span>
            </div>
            <div className="text-slate-400 line-clamp-1 text-[10px]">
              {product.seoDescription || product.shortDescription}
            </div>
          </div>
        )}

      </div>

      {/* Card Actions Footer */}
      <div className="p-3 bg-[#121215] border-t border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            id={`btn-preview-${product.id}`}
            onClick={() => onPreview(product)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-[#18181B] hover:bg-[#27272A] border border-slate-700/80 rounded-lg transition shadow-xs"
            title="Preview Live Shopify Store Page"
          >
            <Eye className="w-3.5 h-3.5 text-slate-400" />
            <span>Store Preview</span>
          </button>

          <button
            id={`btn-edit-${product.id}`}
            onClick={() => onEdit(product)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-[#18181B] hover:bg-[#27272A] border border-slate-700/80 rounded-lg transition shadow-xs"
            title="Edit Title, HTML, SEO, Category & Alt Text"
          >
            <Edit3 className="w-3.5 h-3.5 text-slate-400" />
            <span>Edit</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            id={`btn-analyze-${product.id}`}
            onClick={() => onAnalyzeSingle(product)}
            disabled={product.status === 'analyzing'}
            className="p-1.5 text-emerald-300 bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-800/80 rounded-lg transition disabled:opacity-50"
            title="Re-run AI Analysis for this product"
          >
            {product.status === 'analyzing' ? (
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
            ) : (
              <Sparkles className="w-4 h-4 text-emerald-400" />
            )}
          </button>

          <button
            id={`btn-delete-${product.id}`}
            onClick={() => onDelete(product.id)}
            className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition"
            title="Remove product folder"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

    </div>
  );
};
