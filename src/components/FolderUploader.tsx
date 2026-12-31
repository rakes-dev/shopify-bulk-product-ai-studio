import React, { useRef, useState } from 'react';
import { 
  FolderUp, 
  Image as ImageIcon, 
  Sparkles, 
  FolderPlus, 
  ArrowUpRight, 
  HelpCircle, 
  CheckCircle2, 
  Layers,
  MessageSquareText,
  RotateCcw,
  Sparkle
} from 'lucide-react';
import { ProductFolder, ProductImage } from '../types';
import { slugify } from '../lib/shopifyCsvExport';

interface FolderUploaderProps {
  onFoldersLoaded: (newFolders: ProductFolder[]) => void;
  productCount: number;
  globalContext?: string;
  defaultVendor?: string;
  onContextChange?: (context: string) => void;
}

const escapeHtml = (text: string): string =>
  String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const CONTEXT_PRESETS = [
  { label: '✨ Handmade Artisan Pottery', text: 'Handcrafted stoneware ceramic pottery made with natural clay. Food-safe, lead-free matte glaze, microwave and dishwasher safe. Studio artisan quality.' },
  { label: '🌿 100% Organic & Eco-Friendly', text: 'Ethically sourced, 100% organic sustainable materials. Zero toxic dyes or chemicals. Plastic-free biodegradable packaging.' },
  { label: '💎 Luxury Minimalist Aesthetic', text: 'Modern minimalist design with clean architectural lines and premium satin finish. Designed for upscale contemporary home interiors.' },
  { label: '🎁 Gift-Ready & Holiday Boxed', text: 'Includes premium embossed gift box with handwritten authenticity card. Perfect gift for housewarmings, weddings, and anniversaries.' },
  { label: '🪵 Solid Walnut & Hardwood', text: 'Sustainably harvested solid hardwood with natural food-safe Danish oil finish. Showcases organic wood grain patterns. Hand-rubbed beeswax seal.' },
  { label: '🛡️ Lifetime Craftsmanship Warranty', text: 'Built to last generations with reinforced construction, weather-resistant hardware, and full lifetime craftsmanship guarantee.' },
];

export const FolderUploader: React.FC<FolderUploaderProps> = ({
  onFoldersLoaded,
  productCount,
  globalContext = '',
  defaultVendor = 'Madhues',
  onContextChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  
  const [localContext, setLocalContext] = useState<string>(() => {
    return globalContext || localStorage.getItem('shopify_user_context') || '';
  });

  const isControlled = onContextChange !== undefined;
  const userContext = isControlled ? globalContext : localContext;
  const contextRef = useRef<string>(userContext);
  contextRef.current = userContext;

  const handleContextChange = (val: string) => {
    contextRef.current = val;
    if (!isControlled) {
      setLocalContext(val);
      localStorage.setItem('shopify_user_context', val);
    }
    if (onContextChange) {
      onContextChange(val);
    }
  };

  const handleAppendPreset = (presetText: string) => {
    let nextVal = '';
    if (!userContext.trim()) {
      nextVal = presetText;
    } else if (userContext.includes(presetText)) {
      return; // Already present
    } else {
      nextVal = `${userContext.trim()} ${presetText}`;
    }
    handleContextChange(nextVal);
  };

  // Handle standard <input type="file" webkitdirectory />
  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await processFileList(
      Array.from(files as FileList).map((file: File) => ({
        file,
        relativePath: file.webkitRelativePath || file.name,
      }))
    );
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Process File List from webkitdirectory or drag-and-drop
  const processFileList = async (entries: Array<{ file: File; relativePath: string }>) => {
    setIsLoading(true);
    setUploadStatus('Scanning folder hierarchy and images...');

    try {
      // Map key: "parentFolder|||subFolderName"
      const folderMap = new Map<string, { parentFolder: string; subFolderName: string; files: File[] }>();

      for (const { file, relativePath } of entries) {
        // Only accept images
        if (!file.type.startsWith('image/') && !file.name.match(/\.(jpg|jpeg|png|webp|gif|avif|bmp)$/i)) {
          continue;
        }

        // Parse path: e.g. "handmade product hero image/1/hero.jpg"
        const pathSegments = (relativePath || file.name).split('/').filter(Boolean);

        let parentFolder = '';
        let subFolderName = '1';

        if (pathSegments.length >= 3) {
          // e.g. ["handmade product hero image", "1", "hero.jpg"]
          parentFolder = pathSegments.slice(0, pathSegments.length - 2).join(' / ');
          subFolderName = pathSegments[pathSegments.length - 2];
        } else if (pathSegments.length === 2) {
          // e.g. ["1", "hero.jpg"]
          subFolderName = pathSegments[0];
        } else {
          // flat file
          subFolderName = file.name.split('.')[0].replace(/[0-9_\-]+$/, '') || '1';
        }

        const mapKey = `${parentFolder}|||${subFolderName}`;
        if (!folderMap.has(mapKey)) {
          folderMap.set(mapKey, { parentFolder, subFolderName, files: [] });
        }
        folderMap.get(mapKey)!.files.push(file);
      }

      const newProductFolders: ProductFolder[] = [];
      const currentContext = contextRef.current.trim();

      for (const [, item] of folderMap.entries()) {
        const { parentFolder, subFolderName, files: imgFiles } = item;
        
        // Sort image files naturally so hero / 1 / front comes first
        imgFiles.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

        const productImages: ProductImage[] = [];

        // Generate a clean slug
        const isNumeric = /^\d+$/.test(subFolderName.trim());
        const folderDisplayName = isNumeric
          ? parentFolder
            ? `${parentFolder} #${subFolderName}`
            : `Product ${subFolderName}`
          : subFolderName.replace(/[_-]+/g, ' ');

        const cleanSlug = isNumeric
          ? parentFolder
            ? `${slugify(parentFolder)}-product-${subFolderName}`
            : `product-${subFolderName}`
          : slugify(subFolderName);

        for (let idx = 0; idx < imgFiles.length; idx++) {
          const f = imgFiles[idx];
          const previewUrl = URL.createObjectURL(f);
          const ext = f.name.includes('.') ? f.name.split('.').pop() : 'jpg';

          const angleTag = idx === 0 ? 'hero-front' : idx === 1 ? 'angle-view' : idx === 2 ? 'detail-texture' : `view-${idx + 1}`;

          productImages.push({
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            file: f,
            previewUrl,
            originalName: f.name,
            suggestedFilename: `${cleanSlug}-${angleTag}.${ext}`,
            altText: `${folderDisplayName} ${angleTag.replace('-', ' ')}`,
            size: f.size,
            mimeType: f.type || 'image/jpeg',
            position: idx + 1,
            isPrimary: idx === 0,
          });
        }

        const rawTitle = isNumeric
          ? (parentFolder ? `${parentFolder.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} - Product #${subFolderName}` : `Product #${subFolderName}`)
          : subFolderName.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

        const safeTitle = escapeHtml(rawTitle);
        const safeContext = escapeHtml(currentContext);
        const skuFolderCode = isNumeric
          ? subFolderName.padStart(3, '0')
          : subFolderName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || '001';

        newProductFolders.push({
          id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          parentFolder: parentFolder || undefined,
          folderName: subFolderName,
          userContext: currentContext || undefined,
          hasCustomContext: false,
          title: rawTitle,
          handle: cleanSlug,
          descriptionHtml: `<p>Handcrafted <strong>${safeTitle}</strong> with premium materials and multi-angle product photography (${imgFiles.length} images). Ready for AI Vision cataloging.</p>${currentContext ? `<p class="product-merchant-note"><em>${safeContext}</em></p>` : ''}`,
          shortDescription: currentContext
            ? `${rawTitle} - ${currentContext.slice(0, 90)}${currentContext.length > 90 ? '...' : ''}`
            : `${rawTitle} featuring handcrafted build with ${imgFiles.length} studio images.`,
          category: 'Home & Garden > Decor',
          productType: isNumeric ? 'Handmade Item' : rawTitle,
          vendor: defaultVendor || 'Madhues',
          chargesTax: false,
          inventoryPolicy: 'continue',
          publishedScope: 'global',
          salesChannels: ['all'],
          tags: [
            isNumeric ? `item ${subFolderName}` : subFolderName.toLowerCase().replace(/_/g, ' '),
            defaultVendor || 'Madhues',
            'handmade',
            'artisan',
            'multi-view product',
          ],
          trendingKeywords: [isNumeric ? `handmade item ${subFolderName}` : subFolderName.toLowerCase(), 'artisan craft'],
          sku: `SKU-${isNumeric ? 'PROD' : cleanSlug.slice(0, 4).toUpperCase()}-${skuFolderCode}-${Math.floor(100 + Math.random() * 900)}`,
          price: 39.99,
          compareAtPrice: 49.99,
          inventoryQuantity: 1,
          seoTitle: `${rawTitle} | Handcrafted Studio Collection`,
          seoDescription: `Discover the handcrafted ${rawTitle}. Multi-angle photography, durable artisanal craftsmanship, and direct store shipping.`,
          images: productImages,
          status: 'pending',
          lastModified: Date.now(),
        });
      }

      // Sort folders by folderName numeric order
      newProductFolders.sort((a, b) => {
        const numA = parseInt(a.folderName, 10);
        const numB = parseInt(b.folderName, 10);
        if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
        return a.folderName.localeCompare(b.folderName, undefined, { numeric: true });
      });

      const totalImageCount = newProductFolders.reduce((sum, p) => sum + p.images.length, 0);
      setUploadStatus(`Successfully parsed ${newProductFolders.length} product folders with ${totalImageCount} images total.`);
      onFoldersLoaded(newProductFolders);
    } catch (err: any) {
      console.error('Error reading folders:', err);
      setUploadStatus(`Error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Drag and drop handler with recursive directory support
  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);

    const items = e.dataTransfer.items;
    if (!items || items.length === 0) return;

    setIsLoading(true);
    setUploadStatus('Scanning dropped directory tree...');

    const fileEntries: Array<{ file: File; relativePath: string }> = [];

    const traverseEntry = async (entry: any, currentPath: string = '') => {
      if (entry.isFile) {
        return new Promise<void>((resolve) => {
          entry.file(
            (file: File) => {
              const relativePath = currentPath ? `${currentPath}/${file.name}` : file.name;
              fileEntries.push({ file, relativePath });
              resolve();
            },
            () => resolve()
          );
        });
      } else if (entry.isDirectory) {
        const dirReader = entry.createReader();
        return new Promise<void>((resolve) => {
          const readEntries = () => {
            dirReader.readEntries(
              async (entries: any[]) => {
                if (entries.length === 0) {
                  resolve();
                } else {
                  for (const subEntry of entries) {
                    await traverseEntry(subEntry, currentPath ? `${currentPath}/${entry.name}` : entry.name);
                  }
                  readEntries(); // Keep reading in case of pagination in large folders
                }
              },
              () => resolve()
            );
          };
          readEntries();
        });
      }
    };

    const promises = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.webkitGetAsEntry) {
        const entry = item.webkitGetAsEntry();
        if (entry) {
          promises.push(traverseEntry(entry));
        }
      } else if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file) fileEntries.push({ file, relativePath: file.webkitRelativePath || file.name });
      }
    }

    await Promise.all(promises);
    await processFileList(fileEntries);
  };

  return (
    <div className="bg-[#0C0C0E] rounded-2xl border border-slate-800/80 p-6 shadow-xl space-y-6">
      
      {/* Hidden Webkit Directory Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileInputChange}
        // @ts-ignore
        webkitdirectory="true"
        directory="true"
        multiple
        className="hidden"
      />

      {/* Top Section: Folder Upload & Hierarchy Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* Drag and Drop Zone */}
        <div
          id="folder-dropzone"
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`lg:col-span-8 relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all flex flex-col justify-center ${
            isDragging
              ? 'border-emerald-500 bg-emerald-950/30 ring-4 ring-emerald-900/30'
              : 'border-slate-800 hover:border-emerald-500 hover:bg-[#121215]/80 bg-[#121215]/40'
          }`}
        >
          <div className="flex flex-col items-center justify-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-[#18181B] text-emerald-400 border border-slate-800 flex items-center justify-center shadow-lg shadow-black/40">
              <FolderUp className="w-7 h-7" />
            </div>
            
            <div>
              <h3 className="text-base font-bold text-white">
                Upload Product Folder (with Sub-Folders)
              </h3>
              <p className="text-sm text-slate-400 mt-1 max-w-md mx-auto">
                Upload a master folder (e.g., <code className="text-emerald-300 bg-black/40 px-1 py-0.5 rounded text-xs">handmade product hero image</code>) with numbered or named sub-folders (<code className="text-slate-300 bg-black/40 px-1 py-0.5 rounded text-xs">1</code>, <code className="text-slate-300 bg-black/40 px-1 py-0.5 rounded text-xs">2</code>, <code className="text-slate-300 bg-black/40 px-1 py-0.5 rounded text-xs">3</code>, <code className="text-slate-300 bg-black/40 px-1 py-0.5 rounded text-xs">4</code>...) containing 4+ images of each product.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#18181B] text-slate-300 border border-slate-800">
                <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
                <span>4+ Images / Product</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-950/60 text-emerald-300 border border-emerald-800/60">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <span>Distinct Category Detection</span>
              </span>
            </div>

            <button
              type="button"
              className="mt-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg shadow-sm shadow-emerald-950 transition"
            >
              Browse Master Folder from Computer
            </button>
          </div>

          {isLoading && (
            <div className="absolute inset-0 bg-[#0C0C0E]/90 backdrop-blur-xs rounded-xl flex flex-col items-center justify-center gap-2">
              <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs font-medium text-slate-300">{uploadStatus}</p>
            </div>
          )}
        </div>

        {/* Hierarchy Guidance & Quick Selector */}
        <div className="lg:col-span-4 bg-[#121215] rounded-xl p-5 border border-slate-800/80 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <Layers className="w-4 h-4 text-emerald-400" />
                <span>Expected Folder Hierarchy</span>
              </div>
              <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-800/50">4+ Imgs/Product</span>
            </div>
            
            <div className="mt-2.5 font-mono text-[11px] bg-[#09090B] p-3 rounded-lg border border-slate-800 text-slate-300 space-y-1 overflow-x-auto max-h-48">
              <div className="text-emerald-400 font-semibold">📁 handmade product hero image/</div>
              <div className="pl-3 text-slate-200">├── 📁 1/ <span className="text-slate-500 text-[10px]">(Ceramic Mug · Drinkware)</span></div>
              <div className="pl-6 text-slate-500 text-[10px]">├── hero.jpg, pour.jpg, texture.jpg, in_hand.jpg</div>
              <div className="pl-3 text-slate-200">├── 📁 2/ <span className="text-slate-500 text-[10px]">(Wool Blanket · Bedding)</span></div>
              <div className="pl-6 text-slate-500 text-[10px]">├── fold.jpg, bed.jpg, zoom.jpg, living.jpg</div>
              <div className="pl-3 text-slate-200">├── 📁 3/ <span className="text-slate-500 text-[10px]">(Walnut Clock · Decor)</span></div>
              <div className="pl-6 text-slate-500 text-[10px]">├── dial.jpg, grain.jpg, desk.jpg, back.jpg</div>
              <div className="pl-3 text-slate-200">└── 📁 4/ <span className="text-slate-500 text-[10px]">(Soy Candle · Fragrances)</span></div>
              <div className="pl-6 text-slate-500 text-[10px]">└── lit.jpg, wick.jpg, table.jpg, box.jpg</div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800">
            <button
              id="btn-browse-master-folder"
              onClick={() => fileInputRef.current?.click()}
              type="button"
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition shadow-xs group cursor-pointer"
            >
              <FolderUp className="w-4 h-4 text-white group-hover:-translate-y-0.5 transition-transform" />
              <span>Select Product Master Folder</span>
            </button>
            <p className="text-[11px] text-slate-400 text-center mt-1.5">
              Select your master folder containing product sub-folders to catalog all images.
            </p>
          </div>

        </div>

      </div>

      {/* User Context Input Card for Accurate AI Generation */}
      <div className="bg-[#121215] rounded-xl p-5 border border-emerald-900/40 bg-gradient-to-b from-[#131718] to-[#101014] shadow-md space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-950/80 text-emerald-400 border border-emerald-800/60 flex items-center justify-center">
              <MessageSquareText className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-white">Product Context & Brand Guidelines</h4>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800/60">
                  AI Accuracy Booster
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Provide notes on materials, artisan background, craftsmanship, care instructions, or target audience. AI Vision will integrate these into every title, description, features list, and SEO tag.
              </p>
            </div>
          </div>

          {userContext && (
            <button
              onClick={() => handleContextChange('')}
              type="button"
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 transition px-2 py-1 rounded bg-[#18181B] border border-slate-800 self-start sm:self-auto cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear Context</span>
            </button>
          )}
        </div>

        {/* Text Area */}
        <div className="relative">
          <textarea
            id="input-product-user-context"
            rows={3}
            value={userContext}
            onChange={(e) => handleContextChange(e.target.value)}
            placeholder="e.g. All products are handmade in Portland, Oregon using lead-free food-safe glazes, solid American walnut, and 100% organic materials. Highlight dishwasher-safe durability, modern eco-luxury aesthetic, and gift packaging."
            className="w-full bg-[#09090B] border border-slate-800 focus:border-emerald-500 rounded-lg p-3 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-hidden focus:ring-1 focus:ring-emerald-500/40 transition resize-y leading-relaxed font-sans"
          />
          <div className="absolute right-2.5 bottom-2.5 text-[10px] text-slate-500 font-mono pointer-events-none">
            {userContext.length} chars
          </div>
        </div>

        {/* Preset Context Chips */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Sparkle className="w-3 h-3 text-emerald-400" />
            <span>Quick Context Templates (Click to add):</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CONTEXT_PRESETS.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleAppendPreset(preset.text)}
                className="text-[11px] px-2.5 py-1 rounded-md bg-[#18181B] hover:bg-emerald-950/60 hover:text-emerald-300 hover:border-emerald-800/60 text-slate-300 border border-slate-800 transition cursor-pointer flex items-center gap-1"
                title={preset.text}
              >
                <span>{preset.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-400">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>This context syncs to uploaded products (unless customized per product) and is included during AI generation.</span>
        </div>
      </div>

    </div>
  );
};

