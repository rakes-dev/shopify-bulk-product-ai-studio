import React, { useState } from 'react';
import { 
  X, 
  UploadCloud, 
  Check, 
  AlertCircle, 
  ExternalLink, 
  Loader2, 
  Key, 
  Globe, 
  ShieldCheck,
  Layers,
  ArrowUpRight,
  Image as ImageIcon,
  Tag,
  Store,
  Percent
} from 'lucide-react';
import { ProductFolder, ShopifySyncConfig } from '../types';
import { fileToBase64, blobToBase64 } from '../lib/localAiRunner';

interface ShopifyDirectSyncModalProps {
  products: ProductFolder[];
  onClose: () => void;
}

export const ShopifyDirectSyncModal: React.FC<ShopifyDirectSyncModalProps> = ({
  products,
  onClose,
}) => {
  const [config, setConfig] = useState<ShopifySyncConfig>({
    shopDomain: '',
    accessToken: '',
    apiVersion: '2026-01',
    publishStatus: 'ACTIVE',
    publishedScope: 'global',
    salesChannels: ['all'],
    chargesTax: false,
  });

  const [defaultVendor, setDefaultVendor] = useState('Madhues');
  const [chargesTax, setChargesTax] = useState(false);
  const [defaultQty, setDefaultQty] = useState(1);
  const [defaultInventoryPolicy, setDefaultInventoryPolicy] = useState<'continue' | 'deny'>('continue');
  const [salesChannels, setSalesChannels] = useState<'all' | 'online_only'>('all');
  const [validationError, setValidationError] = useState<string | null>(null);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ current: number; total: number; currentProduct: string; step: string }>({
    current: 0,
    total: products.length,
    currentProduct: '',
    step: '',
  });
  const [syncResults, setSyncResults] = useState<Array<{
    title: string;
    success: boolean;
    adminUrl?: string;
    error?: string;
    imagesCount?: number;
    publishedChannels?: string[];
    channelWarning?: string;
    publishStatus?: string;
  }>>([]);

  const totalImagesCount = products.reduce((acc, p) => acc + (p.images?.length || 0), 0);

  const handleStartSync = async () => {
    if (!config.shopDomain || !config.accessToken) {
      setValidationError('Please provide your Shopify store domain and Admin API Access Token.');
      return;
    }
    setValidationError(null);

    setIsSyncing(true);
    setSyncResults([]);

    const results = [];
    const validProducts = products.filter((p) => p.status === 'completed' || p.title || p.folderName);

    for (let i = 0; i < validProducts.length; i++) {
      const p = validProducts[i];
      setSyncProgress({
        current: i + 1,
        total: validProducts.length,
        currentProduct: p.title || p.folderName,
        step: `Packaging ${p.images?.length || 0} product images...`,
      });

      try {
        // Guarantee all images are converted to base64 before posting to server & Shopify
        const preparedImages = await Promise.all(
          (p.images || []).map(async (img, idx) => {
            let b64 = img.base64Data || '';

            if (!b64 && img.file) {
              try {
                b64 = await fileToBase64(img.file);
              } catch (e) {
                console.warn(`Could not read file for ${img.originalName}:`, e);
              }
            }

            if (!b64 && img.previewUrl) {
              if (img.previewUrl.startsWith('data:')) {
                b64 = img.previewUrl.replace(/^data:[^;]+;base64,/, '');
              } else if (img.previewUrl.startsWith('blob:')) {
                try {
                  const res = await fetch(img.previewUrl);
                  const blob = await res.blob();
                  b64 = await blobToBase64(blob);
                } catch (e) {
                  console.warn(`Could not fetch blob for ${img.originalName}:`, e);
                }
              }
            }

            return {
              id: img.id,
              originalName: img.originalName,
              suggestedFilename: img.suggestedFilename || img.originalName,
              altText: img.altText || p.title,
              position: img.position || idx + 1,
              isPrimary: img.isPrimary,
              base64Data: b64,
              mimeType: img.mimeType || 'image/jpeg',
            };
          })
        );

        setSyncProgress({
          current: i + 1,
          total: validProducts.length,
          currentProduct: p.title || p.folderName,
          step: `Pushing product, tags, variant & ${preparedImages.length} images to Shopify...`,
        });

        const productPayload = {
          ...p,
          vendor: p.vendor || defaultVendor || 'Madhues',
          inventoryQuantity: p.inventoryQuantity !== undefined ? p.inventoryQuantity : defaultQty,
          inventoryPolicy: p.inventoryPolicy || defaultInventoryPolicy || 'continue', // Default allow out of stock
          chargesTax: p.chargesTax !== undefined ? p.chargesTax : chargesTax,
          images: preparedImages,
        };

        const response = await fetch('/api/shopify/push-product', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            shopDomain: config.shopDomain,
            accessToken: config.accessToken,
            apiVersion: config.apiVersion,
            publishStatus: config.publishStatus,
            publishedScope: salesChannels === 'all' ? 'global' : 'web',
            publishToAllChannels: salesChannels === 'all',
            inventoryPolicy: defaultInventoryPolicy,
            chargesTax: chargesTax,
            product: productPayload,
          }),
        });

        const responseText = await response.text();
        let data: any = {};
        try {
          data = responseText ? JSON.parse(responseText) : {};
        } catch {
          data = { error: responseText || `HTTP ${response.status}` };
        }

        if (response.ok && data.success) {
          results.push({
            title: p.title || p.folderName,
            success: true,
            adminUrl: data.adminUrl,
            imagesCount: data.uploadedImagesCount || preparedImages.length,
            publishedChannels: Array.isArray(data.publishedChannels) ? data.publishedChannels : [],
            channelWarning: data.channelWarning,
            publishStatus: data.publishStatus || config.publishStatus,
          });
        } else {
          results.push({
            title: p.title || p.folderName,
            success: false,
            error: data.error ? (typeof data.error === 'object' ? JSON.stringify(data.error) : data.error) : 'Upload error',
          });
        }
      } catch (err: any) {
        results.push({
          title: p.title || p.folderName,
          success: false,
          error: err.message || 'Connection error',
        });
      }

      setSyncResults([...results]);
    }

    setIsSyncing(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#0C0C0E] rounded-2xl border border-slate-800 shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="p-5 bg-[#121215] text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-md shadow-emerald-950">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Direct Shopify Store Push (Admin REST API)
              </h3>
              <p className="text-xs text-slate-400">
                Directly push products, base64 images, vendor, and multi-channel publication to your Shopify store.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          
          {/* Credentials Inputs */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-emerald-400" />
                Shopify Store Domain *
              </label>
              <input
                type="text"
                value={config.shopDomain}
                onChange={(e) => setConfig({ ...config, shopDomain: e.target.value })}
                placeholder="your-store.myshopify.com"
                className="w-full px-3.5 py-2 text-xs font-mono rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Your development or live `.myshopify.com` store domain.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-emerald-400" />
                Admin API Access Token *
              </label>
              <input
                type="password"
                value={config.accessToken}
                onChange={(e) => setConfig({ ...config, accessToken: e.target.value })}
                placeholder="shpat_xxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                className="w-full px-3.5 py-2 text-xs font-mono rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                From Shopify Admin &gt; Settings &gt; Apps and sales channels &gt; Develop apps &gt; API credentials (<code className="text-slate-400">write_products</code>, <code className="text-slate-400">write_inventory</code>, <code className="text-slate-400">read_publications</code>, <code className="text-slate-400">write_publications</code>).
              </p>
            </div>

            {validationError && (
              <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-800/60 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Default Parameters (Vendor: madhues, Tax: no, Qty: 1, Channels: all) */}
            <div className="p-4 bg-[#141418] rounded-xl border border-slate-800/90 space-y-3">
              <span className="block text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Store Publishing Defaults
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Default Vendor
                  </label>
                  <input
                    type="text"
                    value={defaultVendor}
                    onChange={(e) => setDefaultVendor(e.target.value)}
                    placeholder="Madhues"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                  <span className="text-[10px] text-slate-500">Default: Madhues</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Sales Channels
                  </label>
                  <select
                    value={salesChannels}
                    onChange={(e) => setSalesChannels(e.target.value as any)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-blue-300 font-medium focus:outline-none focus:border-emerald-500"
                  >
                    <option value="all">All Channels (Online Store, POS, Shop App, Global)</option>
                    <option value="online_only">Online Store Only</option>
                  </select>
                  <span className="text-[10px] text-blue-400">
                    {salesChannels === 'all' ? 'Assigns all store channels (Active & Draft)' : 'Assigns Online Store channel only'}
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Out of Stock Policy
                  </label>
                  <select
                    value={defaultInventoryPolicy}
                    onChange={(e) => setDefaultInventoryPolicy(e.target.value as any)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-emerald-300 font-medium focus:outline-none focus:border-emerald-500"
                  >
                    <option value="continue">Allow (Continue Selling - Default)</option>
                    <option value="deny">Deny (Stop Selling when 0)</option>
                  </select>
                  <span className="text-[10px] text-emerald-400">Continue selling allowed</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Default Stock Quantity
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={defaultQty}
                    onChange={(e) => setDefaultQty(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Charges Tax
                  </label>
                  <select
                    value={chargesTax ? 'yes' : 'no'}
                    onChange={(e) => setChargesTax(e.target.value === 'yes')}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="no">No (Tax Exempt / Non-taxable)</option>
                    <option value="yes">Yes (Charge tax on this product)</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-800/60 font-mono">
                    <ImageIcon className="w-3 h-3 text-emerald-400" />
                    {totalImagesCount} Photos Attached
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                    Qty: {defaultQty}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-800/40 font-mono">
                    OOS: {defaultInventoryPolicy === 'deny' ? 'Deny' : 'Continue (Allow)'}
                  </span>
                </div>
                <span className="text-emerald-400 font-medium">
                  {salesChannels === 'all' ? '✓ All Sales Channels Enabled' : '✓ Online Store Channel Only'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  Publish Status
                </label>
                <select
                  value={config.publishStatus}
                  onChange={(e) => setConfig({ ...config, publishStatus: e.target.value as any })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                >
                  <option value="ACTIVE">Active (Live in Storefront & Channels)</option>
                  <option value="DRAFT">Draft (Review in Admin)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  Products to Sync
                </label>
                <div className="px-3 py-2 text-xs font-semibold bg-[#121215] rounded-lg text-slate-300 border border-slate-800">
                  {products.length} Products ({totalImagesCount} Images)
                </div>
              </div>
            </div>
          </div>

          {/* Sync Progress Bar */}
          {isSyncing && (
            <div className="p-4 bg-emerald-950/40 rounded-xl border border-emerald-800/60 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                  <span>Syncing product {syncProgress.current} of {syncProgress.total}...</span>
                </span>
                <span>{Math.round((syncProgress.current / syncProgress.total) * 100)}%</span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-emerald-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${(syncProgress.current / syncProgress.total) * 100}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-emerald-400 font-mono">
                <span className="truncate max-w-xs">{syncProgress.currentProduct}</span>
                <span className="text-slate-400 text-[10px]">{syncProgress.step}</span>
              </div>
            </div>
          )}

          {/* Sync Results List */}
          {syncResults.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                Sync Results ({syncResults.filter((r) => r.success).length}/{syncResults.length} Succeeded)
              </h4>
              <div className="max-h-44 overflow-y-auto space-y-1.5 border border-slate-800 rounded-xl p-2 bg-[#121215] text-xs">
                {syncResults.map((r, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-lg flex flex-col gap-1.5 ${
                      r.success ? 'bg-emerald-950/60 border border-emerald-800/50 text-emerald-300' : 'bg-rose-950/60 border border-rose-800/50 text-rose-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 truncate">
                        {r.success ? (
                          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                        )}
                        <span className="truncate font-medium">{r.title}</span>
                        {r.publishStatus && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono shrink-0">
                            {r.publishStatus}
                          </span>
                        )}
                        {r.imagesCount !== undefined && r.imagesCount > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-900/60 text-emerald-200 font-mono shrink-0">
                            {r.imagesCount} {r.imagesCount === 1 ? 'img' : 'imgs'} uploaded
                          </span>
                        )}
                        {r.publishedChannels && r.publishedChannels.length > 0 && (
                          <span
                            title={r.publishedChannels.join(', ')}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-blue-900/50 text-blue-200 border border-blue-800/50 font-mono shrink-0 truncate max-w-[180px]"
                          >
                            {r.publishedChannels.length} {r.publishedChannels.length === 1 ? 'channel' : 'channels'}: {r.publishedChannels.join(', ')}
                          </span>
                        )}
                      </div>

                      {r.adminUrl && (
                        <a
                          href={r.adminUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-semibold text-emerald-400 hover:underline flex items-center gap-0.5 shrink-0 ml-2"
                        >
                          <span>View in Shopify</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </a>
                      )}
                      {r.error && <span className="text-[10px] text-rose-400">{r.error}</span>}
                    </div>
                    {r.channelWarning && (
                      <div className="text-[10px] text-amber-300 bg-amber-950/50 border border-amber-800/50 rounded px-2 py-1">
                        {r.channelWarning}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 bg-[#121215] border-t border-slate-800 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
          >
            Close
          </button>

          <button
            id="btn-trigger-shopify-sync"
            onClick={handleStartSync}
            disabled={isSyncing || products.length === 0}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md shadow-emerald-950 transition cursor-pointer"
          >
            {isSyncing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Syncing to Shopify...</span>
              </>
            ) : (
              <>
                <UploadCloud className="w-4 h-4" />
                <span>Push {products.length} Products & Images to Store</span>
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};
