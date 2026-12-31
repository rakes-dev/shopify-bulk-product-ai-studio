import React, { useState } from 'react';
import { 
  Image as ImageIcon, 
  Download, 
  Search, 
  Tag, 
  Sparkles, 
  Check, 
  Star, 
  ExternalLink,
  Edit2,
  FolderArchive,
  GripVertical,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { ProductFolder, ProductImage } from '../types';

interface ImagesManagerViewProps {
  products: ProductFolder[];
  onUpdateImage: (productId: string, imageId: string, updates: { suggestedFilename?: string; altText?: string }) => void;
  onReorderImages?: (productId: string, reorderedImages: ProductImage[]) => void;
  onExportZip: () => void;
}

export const ImagesManagerView: React.FC<ImagesManagerViewProps> = ({
  products,
  onUpdateImage,
  onReorderImages,
  onExportZip,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterFolder, setFilterFolder] = useState<string>('all');
  const [draggedImgKey, setDraggedImgKey] = useState<string | null>(null);
  const [dragOverImgKey, setDragOverImgKey] = useState<string | null>(null);

  // Flatten all images with parent product context
  const allImages = products.flatMap((product) =>
    (product.images || []).map((img, idx) => ({
      ...img,
      imageIndex: idx,
      productImageCount: (product.images || []).length,
      productId: product.id,
      productTitle: product.title || product.folderName,
      folderName: product.folderName,
    }))
  );

  const filteredImages = allImages.filter((img) => {
    const matchesSearch =
      img.originalName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      img.suggestedFilename.toLowerCase().includes(searchTerm.toLowerCase()) ||
      img.altText.toLowerCase().includes(searchTerm.toLowerCase()) ||
      img.productTitle.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesFolder = filterFolder === 'all' || img.folderName === filterFolder;
    return matchesSearch && matchesFolder;
  });

  const handleDragStart = (e: React.DragEvent, prodId: string, imgId: string, index: number) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', JSON.stringify({ prodId, imgId, index }));
    setDraggedImgKey(`${prodId}-${imgId}`);
  };

  const handleDragOver = (e: React.DragEvent, prodId: string, imgId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const key = `${prodId}-${imgId}`;
    if (dragOverImgKey !== key) {
      setDragOverImgKey(key);
    }
  };

  const handleDrop = (e: React.DragEvent, targetProdId: string, targetImgId: string, targetIdx: number) => {
    e.preventDefault();
    setDraggedImgKey(null);
    setDragOverImgKey(null);

    try {
      const data = JSON.parse(e.dataTransfer.getData('text/plain'));
      if (!data || data.prodId !== targetProdId || data.index === targetIdx) return;

      const targetProduct = products.find((p) => p.id === targetProdId);
      if (!targetProduct || !onReorderImages) return;

      const reordered = [...targetProduct.images];
      const [moved] = reordered.splice(data.index, 1);
      reordered.splice(targetIdx, 0, moved);

      onReorderImages(targetProdId, reordered);
    } catch (err) {}
  };

  const handleMoveStep = (prodId: string, currentIdx: number, direction: 'up' | 'down') => {
    const targetProduct = products.find((p) => p.id === prodId);
    if (!targetProduct || !onReorderImages) return;

    const targetIdx = direction === 'up' ? currentIdx - 1 : currentIdx + 1;
    if (targetIdx < 0 || targetIdx >= targetProduct.images.length) return;

    const reordered = [...targetProduct.images];
    const [moved] = reordered.splice(currentIdx, 1);
    reordered.splice(targetIdx, 0, moved);

    onReorderImages(prodId, reordered);
  };

  return (
    <div className="bg-[#0C0C0E] rounded-2xl border border-slate-800 shadow-xl overflow-hidden">
      
      {/* Top Controls */}
      <div className="p-5 border-b border-slate-800 bg-[#121215] flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-white">
              Renamed Image Assets & Alt Text Matrix
            </h3>
            <span className="px-2 py-0.5 bg-emerald-950 text-emerald-400 border border-emerald-800 font-bold text-xs rounded-full">
              {allImages.length} Assets
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Review original uploaded files vs AI-renamed SEO slugs and Shopify accessibility alt tags.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search filename or alt text..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 w-52 sm:w-64"
            />
          </div>

          {/* Folder Filter */}
          <select
            value={filterFolder}
            onChange={(e) => setFilterFolder(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
          >
            <option value="all">All Product Folders ({products.length})</option>
            {products.map((p) => (
              <option key={p.id} value={p.folderName}>
                📁 {p.folderName}
              </option>
            ))}
          </select>

          {/* Download Zip */}
          <button
            onClick={onExportZip}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition shadow-md shadow-emerald-950 cursor-pointer"
          >
            <FolderArchive className="w-3.5 h-3.5 text-white" />
            <span>Download All Renamed Images (.ZIP)</span>
          </button>
        </div>
      </div>

      {/* Table of Images */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="bg-[#18181B]/80 border-b border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <tr>
              <th className="py-3 px-4 w-20">Preview</th>
              <th className="py-3 px-4 w-48">Product Sub-Folder</th>
              <th className="py-3 px-4 w-48">Original Filename</th>
              <th className="py-3 px-4">AI Suggested SEO Filename</th>
              <th className="py-3 px-4">Shopify Image Alt Text</th>
              <th className="py-3 px-4 w-24 text-center">Position</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {filteredImages.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-500 text-xs">
                  No images found matching your search.
                </td>
              </tr>
            ) : (
              filteredImages.map((img, idx) => {
                const rowKey = `${img.productId}-${img.id}`;
                const isDragging = draggedImgKey === rowKey;
                const isDragOver = dragOverImgKey === rowKey;

                return (
                  <tr
                    key={rowKey}
                    draggable
                    onDragStart={(e) => handleDragStart(e, img.productId, img.id, img.imageIndex)}
                    onDragOver={(e) => handleDragOver(e, img.productId, img.id)}
                    onDrop={(e) => handleDrop(e, img.productId, img.id, img.imageIndex)}
                    onDragEnd={() => {
                      setDraggedImgKey(null);
                      setDragOverImgKey(null);
                    }}
                    className={`transition ${
                      isDragging
                        ? 'opacity-30 bg-emerald-950/20'
                        : isDragOver
                        ? 'bg-emerald-950/40 border-y border-emerald-500'
                        : 'hover:bg-[#18181B]/50'
                    }`}
                  >
                    
                    {/* Thumbnail & Drag Grip */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="cursor-grab active:cursor-grabbing text-slate-500 hover:text-emerald-400 p-0.5" title="Drag to rearrange within product">
                          <GripVertical className="w-3.5 h-3.5" />
                        </div>
                        <div className="relative w-12 h-12 rounded-lg bg-[#18181B] border border-slate-800 overflow-hidden shrink-0">
                          <img
                            src={img.previewUrl}
                            alt={img.altText}
                            className="w-full h-full object-cover pointer-events-none"
                            referrerPolicy="no-referrer"
                          />
                          {img.isPrimary && (
                            <span className="absolute top-0.5 left-0.5 bg-emerald-600 text-white p-0.5 rounded shadow-xs">
                              <Star className="w-2.5 h-2.5 fill-white" />
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Product Folder */}
                    <td className="py-3 px-4 font-medium text-white">
                      <div className="truncate max-w-[180px]" title={img.productTitle}>
                        {img.productTitle}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 truncate">
                        📁 {img.folderName}
                      </div>
                    </td>

                    {/* Original Filename */}
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-400 truncate max-w-[180px]" title={img.originalName}>
                      {img.originalName}
                    </td>

                    {/* Suggested SEO Filename (Editable) */}
                    <td className="py-3 px-4">
                      <input
                        type="text"
                        value={img.suggestedFilename}
                        onChange={(e) =>
                          onUpdateImage(img.productId, img.id, { suggestedFilename: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 font-mono text-xs text-white bg-[#18181B] border border-slate-700 rounded-md focus:border-emerald-500 focus:outline-none"
                      />
                    </td>

                    {/* Alt Text (Editable) */}
                    <td className="py-3 px-4">
                      <input
                        type="text"
                        value={img.altText}
                        onChange={(e) =>
                          onUpdateImage(img.productId, img.id, { altText: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 text-xs text-white bg-[#18181B] border border-slate-700 rounded-md focus:border-emerald-500 focus:outline-none"
                      />
                    </td>

                    {/* Position & Move Controls */}
                    <td className="py-3 px-4 text-center font-mono text-xs">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          disabled={img.imageIndex === 0}
                          onClick={() => handleMoveStep(img.productId, img.imageIndex, 'up')}
                          className="p-1 rounded text-slate-500 hover:text-white hover:bg-slate-800 disabled:opacity-20 transition cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        
                        <span className={`px-2 py-0.5 rounded text-[11px] ${img.isPrimary ? 'bg-emerald-950 text-emerald-400 border border-emerald-800 font-bold' : 'bg-slate-800 text-slate-300'}`}>
                          {img.isPrimary ? 'Main' : `#${img.imageIndex + 1}`}
                        </span>

                        <button
                          type="button"
                          disabled={img.imageIndex >= img.productImageCount - 1}
                          onClick={() => handleMoveStep(img.productId, img.imageIndex, 'down')}
                          className="p-1 rounded text-slate-500 hover:text-white hover:bg-slate-800 disabled:opacity-20 transition cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </td>

                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

    </div>
  );
};
