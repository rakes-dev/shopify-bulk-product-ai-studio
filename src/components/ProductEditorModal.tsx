import React, { useState } from 'react';
import { 
  X, 
  Save, 
  Sparkles, 
  Image as ImageIcon, 
  Tag, 
  Search, 
  Code, 
  Eye, 
  Check, 
  Trash2, 
  Plus, 
  Layers, 
  Star,
  RefreshCw,
  GripVertical,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  Move,
  ShoppingBag,
  Radio
} from 'lucide-react';
import { ProductFolder, ProductImage, formatModelDisplayName } from '../types';
import { SHOPIFY_STANDARD_CATEGORIES, getCategoriesByDepartment, searchCategories } from '../lib/shopifyCategories';
import { slugify } from '../lib/shopifyCsvExport';

interface ProductEditorModalProps {
  product: ProductFolder;
  onSave: (updatedProduct: ProductFolder) => void;
  onClose: () => void;
}

export const ProductEditorModal: React.FC<ProductEditorModalProps> = ({
  product,
  onSave,
  onClose,
}) => {
  const [formData, setFormData] = useState<ProductFolder>({
    ...product,
    inventoryPolicy: product.inventoryPolicy || 'continue', // Default allow out-of-stock purchases
    publishedScope: product.publishedScope || 'global',
    vendor: product.vendor || 'Madhues',
    chargesTax: product.chargesTax ?? false,
    inventoryQuantity: product.inventoryQuantity !== undefined ? product.inventoryQuantity : 1,
  });
  const [activeTab, setActiveTab] = useState<'general' | 'description' | 'images' | 'seo' | 'tags'>('general');
  const [newTag, setNewTag] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showCategoryBrowser, setShowCategoryBrowser] = useState(false);
  const [htmlViewMode, setHtmlViewMode] = useState<'raw' | 'rendered'>('rendered');
  const [draggedImgIdx, setDraggedImgIdx] = useState<number | null>(null);
  const [dragOverImgIdx, setDragOverImgIdx] = useState<number | null>(null);

  const filteredCategories = searchCategories(categorySearch).slice(0, 20);
  const departmentCategories = getCategoriesByDepartment();

  const handleTitleChange = (val: string) => {
    setFormData((prev) => ({
      ...prev,
      title: val,
      handle: prev.handle || slugify(val),
    }));
  };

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

    setFormData((prev) => {
      const reordered = [...prev.images];
      const [moved] = reordered.splice(draggedImgIdx, 1);
      reordered.splice(targetIdx, 0, moved);

      return {
        ...prev,
        images: reordered.map((img, idx) => ({
          ...img,
          position: idx + 1,
          isPrimary: idx === 0,
        })),
      };
    });

    setDraggedImgIdx(null);
    setDragOverImgIdx(null);
  };

  const handleMoveImage = (fromIdx: number, direction: 'prev' | 'next') => {
    const toIdx = direction === 'prev' ? fromIdx - 1 : fromIdx + 1;
    if (toIdx < 0 || toIdx >= formData.images.length) return;

    setFormData((prev) => {
      const reordered = [...prev.images];
      const [moved] = reordered.splice(fromIdx, 1);
      reordered.splice(toIdx, 0, moved);

      return {
        ...prev,
        images: reordered.map((img, idx) => ({
          ...img,
          position: idx + 1,
          isPrimary: idx === 0,
        })),
      };
    });
  };

  const handleAddTag = () => {
    if (!newTag.trim()) return;
    const clean = newTag.trim().toLowerCase();
    if (!formData.tags.includes(clean)) {
      setFormData((prev) => ({
        ...prev,
        tags: [...prev.tags, clean],
      }));
    }
    setNewTag('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setFormData((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tagToRemove),
    }));
  };

  const handleImageAltChange = (imgId: string, newAlt: string) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.map((img) =>
        img.id === imgId ? { ...img, altText: newAlt } : img
      ),
    }));
  };

  const handleImageFilenameChange = (imgId: string, newFilename: string) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.map((img) =>
        img.id === imgId ? { ...img, suggestedFilename: newFilename } : img
      ),
    }));
  };

  const handleSetPrimaryImage = (imgId: string) => {
    setFormData((prev) => {
      const selectedIndex = prev.images.findIndex((img) => img.id === imgId);
      if (selectedIndex === -1) return prev;
      const reordered = [...prev.images];
      const [primary] = reordered.splice(selectedIndex, 1);
      reordered.unshift(primary);
      return {
        ...prev,
        images: reordered.map((img, idx) => ({
          ...img,
          position: idx + 1,
          isPrimary: idx === 0,
        })),
      };
    });
  };

  const handleSave = () => {
    onSave({
      ...formData,
      lastModified: Date.now(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#0C0C0E] rounded-2xl border border-slate-800 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="p-5 bg-[#121215] text-white flex items-center justify-between border-b border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Product Specification Editor
              </span>
              <span className="text-xs text-slate-400">📁 {product.folderName}</span>
              {(product.modelUsed || product.aiEngineUsed) && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-950/70 text-emerald-300 border border-emerald-800/80">
                  <Sparkles className="w-2.5 h-2.5 text-emerald-400" />
                  <span>{formatModelDisplayName(product.modelUsed || product.aiEngineUsed)}</span>
                </span>
              )}
            </div>
            <h2 className="text-base font-bold text-white truncate max-w-xl">
              {formData.title || product.folderName}
            </h2>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-5 border-b border-slate-800 bg-[#121215] overflow-x-auto text-xs font-semibold">
          <button
            onClick={() => setActiveTab('general')}
            className={`py-3 px-3.5 border-b-2 transition ${
              activeTab === 'general'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            General & Pricing
          </button>
          <button
            onClick={() => setActiveTab('description')}
            className={`py-3 px-3.5 border-b-2 transition ${
              activeTab === 'description'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Shopify HTML Description
          </button>
          <button
            onClick={() => setActiveTab('images')}
            className={`py-3 px-3.5 border-b-2 transition ${
              activeTab === 'images'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Renamed Assets & Alt Text ({formData.images?.length || 0})
          </button>
          <button
            onClick={() => setActiveTab('seo')}
            className={`py-3 px-3.5 border-b-2 transition ${
              activeTab === 'seo'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Search Engine (SEO)
          </button>
          <button
            onClick={() => setActiveTab('tags')}
            className={`py-3 px-3.5 border-b-2 transition ${
              activeTab === 'tags'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Tags & Keywords ({formData.tags?.length || 0})
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          
          {/* TAB 1: General & Pricing */}
          {activeTab === 'general' && (
            <div className="space-y-5">
              
              {/* Product Title */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  Product Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-700 bg-[#18181B] focus:outline-none focus:border-emerald-500 font-semibold text-white"
                  placeholder="e.g. Artisan Full-Grain Leather Messenger Bag"
                />
              </div>

              {/* Handle & Category */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    URL Handle (Slug)
                  </label>
                  <input
                    type="text"
                    value={formData.handle}
                    onChange={(e) => setFormData({ ...formData, handle: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs font-mono rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Shopify Standard Category Dropdown */}
                <div className="relative">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                      Shopify Standard Product Category *
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowCategoryBrowser(!showCategoryBrowser)}
                      className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-medium transition cursor-pointer"
                    >
                      <Layers className="w-3 h-3" />
                      <span>{showCategoryBrowser ? 'Hide Categories' : 'Browse Taxonomy'}</span>
                    </button>
                  </div>
                  
                  <div className="relative">
                    <input
                      type="text"
                      value={formData.category}
                      onFocus={() => setShowCategoryDropdown(true)}
                      onBlur={() => setTimeout(() => setShowCategoryDropdown(false), 150)}
                      onChange={(e) => {
                        setFormData({ ...formData, category: e.target.value });
                        setCategorySearch(e.target.value);
                        setShowCategoryDropdown(true);
                      }}
                      placeholder="Search Shopify Standard Category (e.g. Apparel > Handbags)..."
                      className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                    />
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5 pointer-events-none" />
                  </div>

                  {/* Search Autocomplete Results */}
                  {showCategoryDropdown && !showCategoryBrowser && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-[#18181B] rounded-xl border border-slate-700 shadow-2xl z-30 max-h-56 overflow-y-auto p-1.5 text-xs">
                      <div className="px-2 py-1 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-800 mb-1 flex items-center justify-between">
                        <span>Official Shopify Categories</span>
                        <span className="text-emerald-400">{filteredCategories.length} matched</span>
                      </div>
                      {filteredCategories.length === 0 ? (
                        <div className="p-3 text-center text-slate-400 text-xs">No matching Shopify categories found</div>
                      ) : (
                        filteredCategories.map((cat, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setFormData({ ...formData, category: cat });
                              setShowCategoryDropdown(false);
                            }}
                            className="w-full text-left px-3 py-1.5 hover:bg-emerald-950/80 hover:text-emerald-300 rounded-lg text-slate-300 transition text-[12px] flex items-center justify-between group"
                          >
                            <span className="truncate">{cat}</span>
                            {formData.category === cat && <Check className="w-3 h-3 text-emerald-400 shrink-0" />}
                          </button>
                        ))
                      )}
                    </div>
                  )}

                  {/* Full Shopify Taxonomy Browser */}
                  {showCategoryBrowser && (
                    <div className="mt-2 bg-[#121215] rounded-xl border border-emerald-900/60 p-3 shadow-xl space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                        <div className="flex items-center gap-2">
                          <ShoppingBag className="w-4 h-4 text-emerald-400" />
                          <span className="text-xs font-bold text-slate-200 uppercase">Shopify Taxonomy Browser</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowCategoryBrowser(false)}
                          className="text-[11px] text-slate-400 hover:text-white"
                        >
                          Close
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto p-1 text-xs">
                        {Object.entries(departmentCategories).map(([dept, cats]) => (
                          <div key={dept} className="bg-[#18181B] p-2.5 rounded-lg border border-slate-800 space-y-1">
                            <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wide block">
                              {dept}
                            </span>
                            <div className="space-y-0.5 max-h-36 overflow-y-auto">
                              {cats.map((c, i) => (
                                <button
                                  key={i}
                                  type="button"
                                  onClick={() => {
                                    setFormData({ ...formData, category: c });
                                    setShowCategoryBrowser(false);
                                    setShowCategoryDropdown(false);
                                  }}
                                  className="w-full text-left px-1.5 py-1 text-[11px] text-slate-300 hover:bg-emerald-900/40 hover:text-white rounded truncate block"
                                  title={c}
                                >
                                  {c.split(' > ').slice(1).join(' > ')}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Vendor & Product Type */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    Vendor / Brand
                  </label>
                  <input
                    type="text"
                    value={formData.vendor}
                    onChange={(e) => setFormData({ ...formData, vendor: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">Default: Madhues</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    Product Type
                  </label>
                  <input
                    type="text"
                    value={formData.productType}
                    onChange={(e) => setFormData({ ...formData, productType: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Pricing & SKU */}
              <div className="p-4 bg-[#121215] rounded-xl border border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Price ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-700 bg-[#18181B] text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Compare-at Price ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.compareAtPrice || ''}
                    onChange={(e) => setFormData({ ...formData, compareAtPrice: parseFloat(e.target.value) || undefined })}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                    placeholder="Optional"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Inventory Stock
                  </label>
                  <input
                    type="number"
                    value={formData.inventoryQuantity}
                    onChange={(e) => setFormData({ ...formData, inventoryQuantity: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    SKU Code
                  </label>
                  <input
                    type="text"
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Inventory Policy, Tax & Channels Configuration */}
              <div className="p-4 bg-[#121215] rounded-xl border border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                {/* Continue selling when out of stock */}
                <div>
                  <label className="block text-xs font-bold text-slate-200 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span>Out of Stock Policy</span>
                    <span className="text-[10px] text-emerald-400 font-mono">DEFAULT: ALLOW</span>
                  </label>
                  <select
                    value={formData.inventoryPolicy || 'continue'}
                    onChange={(e) => setFormData({ ...formData, inventoryPolicy: e.target.value as any })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-emerald-300 font-medium focus:outline-none focus:border-emerald-500"
                  >
                    <option value="continue">Allow (Continue Selling When Out of Stock)</option>
                    <option value="deny">Deny (Stop Selling When Out of Stock)</option>
                  </select>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Shopify <code className="text-slate-300">inventory_policy: continue</code>. Buyers can checkout even if stock is 0.
                  </p>
                </div>

                {/* Charges Tax */}
                <div>
                  <label className="block text-xs font-bold text-slate-200 uppercase tracking-wider mb-1.5">
                    Charges Tax
                  </label>
                  <select
                    value={formData.chargesTax ? 'yes' : 'no'}
                    onChange={(e) => setFormData({ ...formData, chargesTax: e.target.value === 'yes' })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="no">No (Non-taxable / Tax Exempt - Default)</option>
                    <option value="yes">Yes (Charge tax on this item)</option>
                  </select>
                  <p className="text-[11px] text-slate-400 mt-1">Shopify default is non-taxable (charges tax: no).</p>
                </div>

                {/* Publishing Channels */}
                <div>
                  <label className="block text-xs font-bold text-slate-200 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span>Publishing Channels</span>
                    <span className="text-[10px] text-blue-400 font-mono">ALL CHANNELS</span>
                  </label>
                  <select
                    value={formData.publishedScope || 'global'}
                    onChange={(e) => setFormData({ ...formData, publishedScope: e.target.value as any })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-blue-300 font-medium focus:outline-none focus:border-emerald-500"
                  >
                    <option value="global">All Channels (Online Store, POS, Shop App, Socials)</option>
                    <option value="web">Online Store Only</option>
                  </select>
                  <p className="text-[11px] text-slate-400 mt-1">Publishes to all active store sales channels upon push/export.</p>
                </div>
              </div>

              {/* Product User Context & Merchant Notes */}
              <div className="p-4 bg-[#121215] rounded-xl border border-emerald-900/40 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-200 uppercase tracking-wider">
                    Merchant Context & Product Notes (for AI Accuracy)
                  </label>
                  <span className="text-[10px] text-emerald-400 font-mono">Custom Product Context</span>
                </div>
                <textarea
                  rows={3}
                  value={formData.userContext || ''}
                  onChange={(e) => setFormData({ ...formData, userContext: e.target.value })}
                  placeholder="e.g. Handmade in Portland using local red clay and food-safe matte glaze. Dishwasher safe, microwave safe, 12 oz capacity."
                  className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500 resize-y leading-relaxed"
                />
                <p className="text-[11px] text-slate-400">
                  Custom specifications, dimensions, care details, or artisan notes used during AI generation.
                </p>
              </div>

            </div>
          )}

          {/* TAB 2: Description HTML */}
          {activeTab === 'description' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                    Shopify Body HTML Description
                  </h4>
                  <p className="text-xs text-slate-400">
                    Styled with headings, lists, specifications, and care instructions.
                  </p>
                </div>

                <div className="flex items-center bg-[#18181B] p-0.5 rounded-lg border border-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setHtmlViewMode('rendered')}
                    className={`px-3 py-1 rounded-md transition font-medium flex items-center gap-1 ${
                      htmlViewMode === 'rendered' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    <span>Visual Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHtmlViewMode('raw')}
                    className={`px-3 py-1 rounded-md transition font-medium flex items-center gap-1 ${
                      htmlViewMode === 'raw' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Code className="w-3 h-3" />
                    <span>Raw HTML</span>
                  </button>
                </div>
              </div>

              {htmlViewMode === 'raw' ? (
                <textarea
                  rows={12}
                  value={formData.descriptionHtml}
                  onChange={(e) => setFormData({ ...formData, descriptionHtml: e.target.value })}
                  className="w-full p-4 font-mono text-xs text-slate-200 rounded-xl border border-slate-700 focus:outline-none focus:border-emerald-500 bg-[#121215]"
                />
              ) : (
                <div className="p-5 rounded-xl border border-slate-800 bg-[#121215] min-h-[250px]">
                  <div
                    className="prose prose-invert prose-xs max-w-none text-slate-300 [&>h3]:font-bold [&>h3]:text-white [&>h3]:text-sm [&>h3]:mt-3 [&>ul]:list-disc [&>ul]:pl-5 [&>ul>li]:mb-1"
                    dangerouslySetInnerHTML={{ __html: formData.descriptionHtml }}
                  />
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Images & SEO Renaming */}
          {activeTab === 'images' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                    Renamed Assets & Accessibility Alt Text
                  </h4>
                  <p className="text-xs text-slate-400">
                    Drag and drop thumbnails to reorder photo presentation. The 1st image becomes the Shopify featured photo.
                  </p>
                </div>
                <span className="text-xs font-semibold text-emerald-400 bg-emerald-950 px-2.5 py-1 rounded-lg border border-emerald-800">
                  {formData.images.length} Images in Folder
                </span>
              </div>

              {/* Drag & Drop Thumbnail Rearranger Strip */}
              {formData.images.length > 0 && (
                <div className="p-4 bg-[#141418] rounded-xl border border-slate-800/90 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-300 flex items-center gap-1.5">
                      <GripVertical className="w-4 h-4 text-emerald-400" />
                      <span>Drag Thumbnails to Rearrange Order</span>
                    </span>
                    <span className="text-[11px] text-emerald-400 font-mono">
                      ★ #1 is Main Featured Image
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 pt-1">
                    {formData.images.map((img, idx) => {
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
                          className={`relative rounded-xl overflow-hidden border p-2 bg-[#18181B] transition-all flex flex-col items-center gap-1.5 cursor-grab active:cursor-grabbing select-none group/thumb ${
                            isDragging
                              ? 'opacity-30 scale-95 border-dashed border-emerald-500'
                              : isDragOver
                              ? 'border-emerald-400 ring-2 ring-emerald-500 scale-105 shadow-xl shadow-emerald-950/80 z-10'
                              : img.isPrimary
                              ? 'border-emerald-600 ring-1 ring-emerald-800'
                              : 'border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          {/* Image preview */}
                          <div className="relative w-full aspect-square rounded-lg overflow-hidden bg-black/40 border border-slate-800/80">
                            <img
                              src={img.previewUrl}
                              alt={img.altText}
                              className="w-full h-full object-cover pointer-events-none"
                              referrerPolicy="no-referrer"
                            />

                            {/* Position Badge */}
                            <span
                              className={`absolute top-1 left-1 px-1.5 py-0.5 rounded-md text-[9px] font-mono font-bold shadow-md ${
                                idx === 0
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-black/80 text-slate-200'
                              }`}
                            >
                              {idx === 0 ? '★ Main (#1)' : `#${idx + 1}`}
                            </span>

                            {/* Hover Drag Icon Overlay */}
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity pointer-events-none">
                              <Move className="w-5 h-5 text-white drop-shadow-md" />
                            </div>
                          </div>

                          {/* Filename snippet */}
                          <span className="text-[10px] font-mono text-slate-400 truncate w-full text-center" title={img.suggestedFilename || img.originalName}>
                            {img.suggestedFilename || img.originalName}
                          </span>

                          {/* Quick Reorder Arrow Buttons */}
                          <div className="flex items-center justify-between w-full pt-1 border-t border-slate-800/80">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveImage(idx, 'prev');
                              }}
                              className="p-1 rounded bg-[#121215] text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                              title="Move Left"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>

                            {!img.isPrimary && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSetPrimaryImage(img.id);
                                }}
                                className="p-1 rounded text-slate-400 hover:text-emerald-400 hover:bg-emerald-950/50 transition cursor-pointer"
                                title="Make Featured Main Image"
                              >
                                <Star className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={idx === formData.images.length - 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveImage(idx, 'next');
                              }}
                              className="p-1 rounded bg-[#121215] text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                              title="Move Right"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Detailed Image SEO & Alt Cards */}
              <div className="space-y-3">
                {formData.images.map((img, idx) => (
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
                    className={`p-4 rounded-xl border transition flex flex-col sm:flex-row items-start sm:items-center gap-4 ${
                      draggedImgIdx === idx
                        ? 'opacity-40 border-dashed border-emerald-500'
                        : dragOverImgIdx === idx
                        ? 'border-emerald-400 ring-2 ring-emerald-500 scale-[1.01]'
                        : img.isPrimary
                        ? 'bg-emerald-950/30 border-emerald-800'
                        : 'bg-[#121215] border-slate-800'
                    }`}
                  >
                    {/* Drag Handle & Position Indicator */}
                    <div className="flex sm:flex-col items-center gap-1 text-slate-500 shrink-0 self-center">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveImage(idx, 'prev')}
                        className="p-1 rounded hover:text-white hover:bg-slate-800 disabled:opacity-20 cursor-pointer"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <div className="cursor-grab active:cursor-grabbing p-1 hover:text-emerald-400" title="Drag to rearrange position">
                        <GripVertical className="w-4 h-4" />
                      </div>
                      <button
                        type="button"
                        disabled={idx === formData.images.length - 1}
                        onClick={() => handleMoveImage(idx, 'next')}
                        className="p-1 rounded hover:text-white hover:bg-slate-800 disabled:opacity-20 cursor-pointer"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Thumbnail */}
                    <div className="relative w-20 h-20 rounded-lg overflow-hidden bg-[#18181B] border border-slate-800 shrink-0">
                      <img
                        src={img.previewUrl}
                        alt={img.altText}
                        className="w-full h-full object-cover pointer-events-none"
                        referrerPolicy="no-referrer"
                      />
                      <span
                        className={`absolute top-1 left-1 px-1 py-0.5 rounded text-[8px] font-mono font-bold shadow-xs ${
                          img.isPrimary ? 'bg-emerald-600 text-white' : 'bg-black/80 text-slate-300'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      {img.isPrimary && (
                        <span className="absolute top-1 right-1 bg-emerald-600 text-white p-1 rounded-md shadow-xs">
                          <Star className="w-3 h-3 fill-white" />
                        </span>
                      )}
                    </div>

                    {/* Inputs */}
                    <div className="flex-1 min-w-0 space-y-2 w-full">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
                        <span className="font-mono text-xs text-slate-400 truncate" title={img.originalName}>
                          Original: {img.originalName}
                        </span>
                        
                        <div className="flex items-center gap-2">
                          {!img.isPrimary && (
                            <button
                              type="button"
                              onClick={() => handleSetPrimaryImage(img.id)}
                              className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer"
                            >
                              <Star className="w-3.5 h-3.5" />
                              <span>Set as Main Photo</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Suggested Filename */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 uppercase">
                            Renamed SEO Filename
                          </label>
                          <input
                            type="text"
                            value={img.suggestedFilename}
                            onChange={(e) => handleImageFilenameChange(img.id, e.target.value)}
                            className="w-full px-2.5 py-1.5 font-mono text-xs text-white rounded-lg border border-slate-700 bg-[#18181B] focus:outline-none focus:border-emerald-500"
                          />
                        </div>

                        {/* Alt Text */}
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 uppercase">
                            Shopify Alt Text (SEO & Accessibility)
                          </label>
                          <input
                            type="text"
                            value={img.altText}
                            onChange={(e) => handleImageAltChange(img.id, e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs text-white rounded-lg border border-slate-700 bg-[#18181B] focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                      </div>
                    </div>

                  </div>
                ))}
              </div>

            </div>
          )}

          {/* TAB 4: Search Engine (SEO) */}
          {activeTab === 'seo' && (
            <div className="space-y-5">
              <div>
                <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                  Search Engine Listing Preview
                </h4>
                <p className="text-xs text-slate-400">
                  Configure how your product title and description appear on Google.
                </p>
              </div>

              {/* SERP Preview Box */}
              <div className="p-4 bg-[#121215] rounded-xl border border-slate-800 max-w-xl space-y-1">
                <div className="text-xs text-slate-400 truncate">
                  https://yourstore.com/products/{formData.handle}
                </div>
                <h3 className="text-base text-blue-400 font-medium leading-snug">
                  {formData.seoTitle || formData.title}
                </h3>
                <p className="text-xs text-slate-300 line-clamp-2">
                  {formData.seoDescription || formData.shortDescription}
                </p>
              </div>

              {/* SEO Title Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-300 uppercase">
                    Page Title (SEO Title)
                  </label>
                  <span className={`text-xs ${formData.seoTitle?.length > 60 ? 'text-amber-400 font-bold' : 'text-slate-400'}`}>
                    {formData.seoTitle?.length || 0} / 60 characters
                  </span>
                </div>
                <input
                  type="text"
                  value={formData.seoTitle}
                  onChange={(e) => setFormData({ ...formData, seoTitle: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* SEO Description Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-300 uppercase">
                    Meta Description (SEO Description)
                  </label>
                  <span className={`text-xs ${formData.seoDescription?.length > 160 ? 'text-amber-400 font-bold' : 'text-slate-400'}`}>
                    {formData.seoDescription?.length || 0} / 160 characters
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={formData.seoDescription}
                  onChange={(e) => setFormData({ ...formData, seoDescription: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

            </div>
          )}

          {/* TAB 5: Tags & Keywords */}
          {activeTab === 'tags' && (
            <div className="space-y-5">
              <div>
                <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                  Trending Tags & Search Keywords
                </h4>
                <p className="text-xs text-slate-400">
                  Used by Shopify smart collections, storefront filters, and on-site search.
                </p>
              </div>

              {/* Add Tag Input */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                  placeholder="Add a new tag and press Enter..."
                  className="flex-1 px-3.5 py-2 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Tag</span>
                </button>
              </div>

              {/* Tags Pills Box */}
              <div className="p-4 bg-[#121215] rounded-xl border border-slate-800">
                <div className="flex flex-wrap gap-2">
                  {formData.tags?.map((t, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#18181B] text-slate-200 text-xs font-medium rounded-lg border border-slate-700 shadow-2xs"
                    >
                      <Tag className="w-3 h-3 text-slate-400" />
                      <span>{t}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(t)}
                        className="text-slate-400 hover:text-rose-400 transition ml-1 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-[#121215] border-t border-slate-800 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
          >
            Cancel
          </button>

          <button
            id="btn-save-product-changes"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md shadow-emerald-950 transition cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Product Changes</span>
          </button>
        </div>

      </div>
    </div>
  );
};
