import React from 'react';
import { Sparkles, Cpu, Download, FolderArchive, UploadCloud, Layers } from 'lucide-react';
import { AiEngineConfig, ProductFolder, formatModelDisplayName } from '../types';

interface HeaderProps {
  products: ProductFolder[];
  aiConfig: AiEngineConfig;
  onOpenAiSettings: () => void;
  onOpenShopifySync: () => void;
  onExportCsv: () => void;
  onExportZip: () => void;
  onRunBatchAi: () => void;
  isProcessingBatch: boolean;
  activeTab: 'catalog' | 'images' | 'shopify-preview';
  setActiveTab: (tab: 'catalog' | 'images' | 'shopify-preview') => void;
}

export const Header: React.FC<HeaderProps> = ({
  products,
  aiConfig,
  onOpenAiSettings,
  onOpenShopifySync,
  onExportCsv,
  onExportZip,
  onRunBatchAi,
  isProcessingBatch,
  activeTab,
  setActiveTab,
}) => {
  const totalImages = products.reduce((acc, p) => acc + (p.images?.length || 0), 0);

  const getEngineBadge = () => {
    switch (aiConfig.type) {
      case 'gemini':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-950/70 text-emerald-300 border border-emerald-800/70">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span>{formatModelDisplayName(aiConfig.geminiModel)}</span>
          </span>
        );
      case 'ollama':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-purple-950/70 text-purple-300 border border-purple-800/70">
            <Cpu className="w-3.5 h-3.5 text-purple-400" />
            <span>Local Ollama ({aiConfig.ollamaModel})</span>
          </span>
        );
      case 'lmstudio':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-950/70 text-blue-300 border border-blue-800/70">
            <Cpu className="w-3.5 h-3.5 text-blue-400" />
            <span>LM Studio / Local Vision</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-950/70 text-amber-300 border border-amber-800/70">
            <Cpu className="w-3.5 h-3.5 text-amber-400" />
            <span>Offline Local Engine</span>
          </span>
        );
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-[#0C0C0E]/95 backdrop-blur-md border-b border-slate-800/80 shadow-md shadow-black/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-md shadow-emerald-950">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-white tracking-tight">
                  Shopify Bulk Catalog AI Studio
                </h1>
                <span className="hidden sm:inline-block px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 border border-emerald-800/60 rounded">
                  Shopify 2.0
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden md:block">
                Folder-to-Shopify: AI titles, HTML specs, SEO meta, categories, SKUs & image renaming
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="hidden lg:flex items-center bg-[#18181B] p-1 rounded-xl border border-slate-800">
            <button
              id="nav-tab-catalog"
              onClick={() => setActiveTab('catalog')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'catalog'
                  ? 'bg-[#27272A] text-white shadow-xs border border-slate-700/60'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Product Catalog ({products.length})
            </button>
            <button
              id="nav-tab-images"
              onClick={() => setActiveTab('images')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'images'
                  ? 'bg-[#27272A] text-white shadow-xs border border-slate-700/60'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Renamed Assets ({totalImages})
            </button>
            <button
              id="nav-tab-shopify-preview"
              onClick={() => setActiveTab('shopify-preview')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'shopify-preview'
                  ? 'bg-emerald-950/80 text-emerald-300 shadow-xs border border-emerald-800/80'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Live Shopify Store Preview
            </button>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            
            {/* AI Engine Switcher / Status */}
            <button
              id="btn-ai-engine-settings"
              onClick={onOpenAiSettings}
              className="flex items-center gap-1.5 p-1 sm:px-2.5 sm:py-1 rounded-xl border border-slate-800 bg-[#18181B]/70 hover:border-slate-700 hover:bg-[#18181B] transition cursor-pointer"
              title="Click to configure AI Engine (Gemini / Local Ollama / LM Studio)"
            >
              {getEngineBadge()}
            </button>

            {/* Direct Shopify Sync Button */}
            <button
              id="btn-shopify-sync"
              onClick={onOpenShopifySync}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-950/50 border border-emerald-800/70 rounded-lg hover:bg-emerald-900/60 transition shadow-xs cursor-pointer"
              title="Direct Shopify Store Sync"
            >
              <UploadCloud className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Shopify Store Sync</span>
            </button>

            {/* Export Dropdown / Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                id="btn-export-csv"
                onClick={onExportCsv}
                disabled={products.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-[#18181B] border border-slate-700 rounded-lg hover:bg-[#27272A] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition shadow-xs"
                title="Download Official Shopify Product CSV"
              >
                <Download className="w-3.5 h-3.5 text-slate-400" />
                <span className="hidden sm:inline">Shopify CSV</span>
              </button>

              <button
                id="btn-export-zip"
                onClick={onExportZip}
                disabled={products.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition shadow-sm shadow-emerald-950"
                title="Download ZIP with Renamed Images + CSV + Catalog"
              >
                <FolderArchive className="w-3.5 h-3.5 text-white" />
                <span className="hidden sm:inline">Download ZIP</span>
              </button>
            </div>

          </div>

        </div>

        {/* Mobile Tab Bar */}
        <div className="flex lg:hidden items-center justify-between py-2 border-t border-slate-800 text-xs font-medium">
          <button
            onClick={() => setActiveTab('catalog')}
            className={`pb-1 border-b-2 ${activeTab === 'catalog' ? 'border-emerald-500 text-emerald-400 font-semibold' : 'border-transparent text-slate-400'}`}
          >
            Catalog ({products.length})
          </button>
          <button
            onClick={() => setActiveTab('images')}
            className={`pb-1 border-b-2 ${activeTab === 'images' ? 'border-emerald-500 text-emerald-400 font-semibold' : 'border-transparent text-slate-400'}`}
          >
            Renamed Images ({totalImages})
          </button>
          <button
            onClick={() => setActiveTab('shopify-preview')}
            className={`pb-1 border-b-2 ${activeTab === 'shopify-preview' ? 'border-emerald-500 text-emerald-400 font-semibold' : 'border-transparent text-slate-400'}`}
          >
            Shopify Store Preview
          </button>
        </div>

      </div>
    </header>
  );
};
