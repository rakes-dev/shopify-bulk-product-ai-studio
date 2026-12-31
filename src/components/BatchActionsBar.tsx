import React from 'react';
import { 
  Sparkles, 
  Search, 
  Filter, 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  Trash2, 
  Download, 
  FolderArchive,
  RefreshCw,
  Plus
} from 'lucide-react';
import { ProductFolder } from '../types';

interface BatchActionsBarProps {
  products: ProductFolder[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: 'all' | 'pending' | 'completed' | 'error';
  onStatusFilterChange: (filter: 'all' | 'pending' | 'completed' | 'error') => void;
  isProcessingBatch: boolean;
  batchProgress: { current: number; total: number; currentProduct: string };
  onRunBatchAi: () => void;
  onClearAll: () => void;
  onExportCsv: () => void;
  onExportZip: () => void;
}

export const BatchActionsBar: React.FC<BatchActionsBarProps> = ({
  products,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  isProcessingBatch,
  batchProgress,
  onRunBatchAi,
  onClearAll,
  onExportCsv,
  onExportZip,
}) => {
  const pendingCount = products.filter((p) => p.status === 'pending').length;
  const completedCount = products.filter((p) => p.status === 'completed').length;
  const errorCount = products.filter((p) => p.status === 'error').length;

  return (
    <div className="space-y-3">
      
      {/* Active Batch Progress Banner */}
      {isProcessingBatch && (
        <div className="bg-[#0C0C0E] text-white p-4 rounded-xl shadow-xl border border-emerald-800/80 animate-in fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
              <div>
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                  AI Batch Processing In Progress
                </h4>
                <p className="text-xs text-emerald-300">
                  Analyzing product {batchProgress.current} of {batchProgress.total}: <strong className="text-white">{batchProgress.currentProduct}</strong>
                </p>
              </div>
            </div>
            <span className="text-sm font-black text-emerald-400">
              {Math.round((batchProgress.current / (batchProgress.total || 1)) * 100)}%
            </span>
          </div>

          <div className="w-full bg-[#09090B] rounded-full h-2 overflow-hidden border border-slate-800">
            <div
              className="bg-emerald-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(batchProgress.current / (batchProgress.total || 1)) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Main Bar */}
      <div className="bg-[#0C0C0E] rounded-xl border border-slate-800/80 p-3.5 shadow-xl flex flex-wrap items-center justify-between gap-3">
        
        {/* Left: Search & Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          {/* Search */}
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter products, titles, SKU..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-800 bg-[#121215] text-slate-200 placeholder-slate-500 focus:bg-[#18181B] focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition"
            />
          </div>

          {/* Status Tabs */}
          <div className="flex items-center bg-[#18181B] p-0.5 rounded-lg border border-slate-800 text-xs">
            <button
              onClick={() => onStatusFilterChange('all')}
              className={`px-2.5 py-1 rounded-md transition font-medium ${
                statusFilter === 'all' ? 'bg-[#27272A] text-white shadow-2xs font-bold border border-slate-700/60' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All ({products.length})
            </button>
            <button
              onClick={() => onStatusFilterChange('pending')}
              className={`px-2.5 py-1 rounded-md transition font-medium flex items-center gap-1 ${
                statusFilter === 'pending' ? 'bg-blue-950/80 text-blue-200 border border-blue-800/80 shadow-2xs font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Pending</span>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.2 bg-blue-900/60 text-blue-300 text-[10px] rounded-full font-bold">
                  {pendingCount}
                </span>
              )}
            </button>
            <button
              onClick={() => onStatusFilterChange('completed')}
              className={`px-2.5 py-1 rounded-md transition font-medium flex items-center gap-1 ${
                statusFilter === 'completed' ? 'bg-emerald-950/80 text-emerald-200 border border-emerald-800/80 shadow-2xs font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Cataloged</span>
              {completedCount > 0 && (
                <span className="px-1.5 py-0.2 bg-emerald-900/60 text-emerald-300 text-[10px] rounded-full font-bold">
                  {completedCount}
                </span>
              )}
            </button>
            {errorCount > 0 && (
              <button
                onClick={() => onStatusFilterChange('error')}
                className={`px-2.5 py-1 rounded-md transition font-medium flex items-center gap-1 ${
                  statusFilter === 'error' ? 'bg-rose-950/80 text-rose-200 border border-rose-800/80 shadow-2xs font-bold' : 'text-rose-400 hover:text-rose-300'
                }`}
              >
                <span>Errors ({errorCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Actions (Analyze All, Clear) */}
        <div className="flex items-center gap-2">
          
          {/* Analyze Pending with AI */}
          <button
            id="btn-batch-ai-analyze"
            onClick={onRunBatchAi}
            disabled={isProcessingBatch || products.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-sm shadow-emerald-950 transition cursor-pointer"
          >
            {isProcessingBatch ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Processing AI...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {pendingCount > 0 ? `Generate ${pendingCount} Pending with AI` : `Re-Analyze All with AI`}
                </span>
              </>
            )}
          </button>

          {/* Clear Catalog */}
          {products.length > 0 && (
            <button
              onClick={() => {
                if (window.confirm('Are you sure you want to clear all product folders from the catalog?')) {
                  onClearAll();
                }
              }}
              disabled={isProcessingBatch}
              className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition"
              title="Clear all products"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}

        </div>

      </div>

    </div>
  );
};
