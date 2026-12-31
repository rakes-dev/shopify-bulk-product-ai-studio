import React, { useState } from 'react';
import { 
  X, 
  Sparkles, 
  Cpu, 
  Check, 
  AlertCircle, 
  RefreshCw, 
  Server, 
  HelpCircle, 
  Sliders, 
  Save,
  Globe,
  HardDrive,
  ShieldCheck,
  Zap,
  RotateCcw,
  Layers,
  ArrowRight,
  Info
} from 'lucide-react';
import { 
  AiEngineConfig, 
  AiEngineType, 
  SUPPORTED_GEMINI_MODELS, 
  formatModelDisplayName,
  DEFAULT_FALLBACK_MODELS 
} from '../types';

interface AiEngineModalProps {
  config: AiEngineConfig;
  onSave: (newConfig: AiEngineConfig) => void;
  onClose: () => void;
}

export const AiEngineModal: React.FC<AiEngineModalProps> = ({
  config,
  onSave,
  onClose,
}) => {
  const [formData, setFormData] = useState<AiEngineConfig>({
    ...config,
    geminiModel: config.geminiModel || 'gemini-3.8-flash',
    geminiFallbackModels: config.geminiFallbackModels || DEFAULT_FALLBACK_MODELS,
    enableModelFallback: config.enableModelFallback !== false,
  });
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success?: boolean; message?: string; models?: any[] } | null>(null);

  const handleTestLocalConnection = async () => {
    setIsTesting(true);
    setTestResult(null);

    try {
      const endpoint = formData.type === 'ollama' ? formData.ollamaEndpoint : formData.lmStudioEndpoint;
      const res = await fetch('/api/check-local-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint,
          type: formData.type,
        }),
      });

      const data = await res.json();
      if (data.online) {
        setTestResult({
          success: true,
          message: `Connected successfully! Found ${data.models?.length || 0} models running locally.`,
          models: data.models,
        });
      } else {
        setTestResult({
          success: false,
          message: `Could not connect to ${endpoint}. Please ensure your local model server is started.`,
        });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: `Connection failed: ${err.message}`,
      });
    } finally {
      setIsTesting(false);
    }
  };

  const toggleFallbackModel = (modelId: string) => {
    const current = formData.geminiFallbackModels || DEFAULT_FALLBACK_MODELS;
    const exists = current.includes(modelId);
    let updated: string[];
    if (exists) {
      updated = current.filter((id) => id !== modelId);
    } else {
      updated = [...current, modelId];
    }
    setFormData({ ...formData, geminiFallbackModels: updated });
  };

  const handleResetFallbacks = () => {
    setFormData({
      ...formData,
      geminiFallbackModels: DEFAULT_FALLBACK_MODELS,
      enableModelFallback: true,
    });
  };

  const handleSave = () => {
    onSave(formData);
    onClose();
  };

  const selectedPrimaryInfo = SUPPORTED_GEMINI_MODELS.find((m) => m.id === formData.geminiModel) || SUPPORTED_GEMINI_MODELS[0];
  const activeFallbacks = (formData.geminiFallbackModels || DEFAULT_FALLBACK_MODELS).filter(
    (m) => m !== formData.geminiModel
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#0C0C0E] rounded-2xl border border-slate-800 shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="p-5 bg-[#121215] text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-md shadow-emerald-950">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                AI Engine & Multi-Model Fallbacks
              </h3>
              <p className="text-xs text-slate-400">
                Configure Gemini models (3.8, 3.6, 3.5, 3.1), generous free API fallbacks, and cataloging rules.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          
          {/* Section 1: Engine Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2.5">
              Select AI Vision & Copywriting Engine
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              
              {/* Option 1: Gemini Cloud */}
              <button
                type="button"
                onClick={() => setFormData({ ...formData, type: 'gemini' })}
                className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between gap-2 ${
                  formData.type === 'gemini'
                    ? 'border-emerald-500 bg-emerald-950/40 ring-1 ring-emerald-500'
                    : 'border-slate-800 hover:border-slate-700 bg-[#121215]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    Google Gemini Multimodal
                  </span>
                  {formData.type === 'gemini' && (
                    <Check className="w-4 h-4 text-emerald-400" />
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  Cloud server vision with multi-model free API fallback cascade (3.8, 3.6, 3.5, 3.1). Zero interruption cataloging.
                </p>
              </button>

              {/* Option 2: Local Ollama */}
              <button
                type="button"
                onClick={() => setFormData({ ...formData, type: 'ollama' })}
                className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between gap-2 ${
                  formData.type === 'ollama'
                    ? 'border-purple-500 bg-purple-950/40 ring-1 ring-purple-500'
                    : 'border-slate-800 hover:border-slate-700 bg-[#121215]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-white flex items-center gap-1.5">
                    <HardDrive className="w-4 h-4 text-purple-400" />
                    Local Ollama (Vision)
                  </span>
                  {formData.type === 'ollama' && (
                    <Check className="w-4 h-4 text-purple-400" />
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  Runs 100% locally on your machine with LLaVA, Moondream, or LLaMA 3.2 Vision.
                </p>
              </button>

              {/* Option 3: Local LM Studio */}
              <button
                type="button"
                onClick={() => setFormData({ ...formData, type: 'lmstudio' })}
                className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between gap-2 ${
                  formData.type === 'lmstudio'
                    ? 'border-blue-500 bg-blue-950/40 ring-1 ring-blue-500'
                    : 'border-slate-800 hover:border-slate-700 bg-[#121215]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-white flex items-center gap-1.5">
                    <Server className="w-4 h-4 text-blue-400" />
                    LM Studio / OpenAI Vision
                  </span>
                  {formData.type === 'lmstudio' && (
                    <Check className="w-4 h-4 text-blue-400" />
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  OpenAI-compatible local HTTP vision endpoint (LM Studio, vLLM, LocalAI).
                </p>
              </button>

              {/* Option 4: Local Offline Engine */}
              <button
                type="button"
                onClick={() => setFormData({ ...formData, type: 'local-offline' })}
                className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between gap-2 ${
                  formData.type === 'local-offline'
                    ? 'border-amber-500 bg-amber-950/40 ring-1 ring-amber-500'
                    : 'border-slate-800 hover:border-slate-700 bg-[#121215]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-white flex items-center gap-1.5">
                    <Cpu className="w-4 h-4 text-amber-400" />
                    Offline Heuristic Engine
                  </span>
                  {formData.type === 'local-offline' && (
                    <Check className="w-4 h-4 text-amber-400" />
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  Zero setup offline engine. Instant rule-based Shopify catalog generator.
                </p>
              </button>

            </div>
          </div>

          {/* Section 2: Gemini Models & Multi-Tier Fallback Chain */}
          {formData.type === 'gemini' && (
            <div className="p-4 bg-[#121215] rounded-xl border border-slate-800 space-y-4">
              
              {/* Primary Model Selector */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-200 uppercase tracking-wider">
                    Primary Gemini Vision Model
                  </label>
                  <span className={`text-[10px] px-2 py-0.5 rounded-md border font-semibold ${selectedPrimaryInfo.badgeColor}`}>
                    {selectedPrimaryInfo.badge}
                  </span>
                </div>

                <select
                  value={formData.geminiModel}
                  onChange={(e) => setFormData({ ...formData, geminiModel: e.target.value })}
                  className="w-full px-3 py-2.5 text-xs font-semibold rounded-lg border border-slate-700 bg-[#18181B] text-slate-100 focus:outline-none focus:border-emerald-500 cursor-pointer"
                >
                  {SUPPORTED_GEMINI_MODELS.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.name} ({model.version}) — {model.badge}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  {selectedPrimaryInfo.description}
                </p>
              </div>

              {/* Multi-Tier Fallback Chain Card */}
              <div className="pt-3 border-t border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Multi-Tier Model Fallback Resilience
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleResetFallbacks}
                      className="text-[10px] text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer transition"
                      title="Reset to recommended fallback models"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Recommended</span>
                    </button>

                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.enableModelFallback}
                        onChange={(e) => setFormData({ ...formData, enableModelFallback: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400">
                  If the primary model experiences high server demand (503) or rate limits (429), requests automatically cascade through fallback tiers:
                </p>

                {/* Pipeline Flow Visualization */}
                {formData.enableModelFallback ? (
                  <div className="bg-[#18181B] p-3 rounded-lg border border-slate-800 space-y-2">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Active Execution Cascade:
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {/* Step 1: Primary */}
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-950/80 text-emerald-300 border border-emerald-700 font-bold shadow-xs">
                        <Zap className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span>1. {formatModelDisplayName(formData.geminiModel)} (Primary)</span>
                      </span>

                      {/* Active Fallback Tiers */}
                      {activeFallbacks.map((fbId, idx) => (
                        <React.Fragment key={fbId}>
                          <ArrowRight className="w-3 h-3 text-slate-600 shrink-0" />
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#222228] text-slate-300 border border-slate-700 font-medium">
                            <span>{idx + 2}. {formatModelDisplayName(fbId)}</span>
                          </span>
                        </React.Fragment>
                      ))}

                      {/* Final Step: Smart Heuristic */}
                      <ArrowRight className="w-3 h-3 text-slate-600 shrink-0" />
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-950/70 text-amber-300 border border-amber-800 font-medium">
                        <span>Offline Heuristic</span>
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-amber-950/30 p-2.5 rounded-lg border border-amber-800/40 text-xs text-amber-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Fallbacks disabled. Single-model mode only ({formatModelDisplayName(formData.geminiModel)}).</span>
                  </div>
                )}

                {/* Checklist of Fallback Tiers */}
                {formData.enableModelFallback && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11px] font-bold text-slate-400 mb-1">
                      Configure Enabled Fallback Models:
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {SUPPORTED_GEMINI_MODELS.filter((m) => m.id !== formData.geminiModel).map((model) => {
                        const isEnabled = (formData.geminiFallbackModels || DEFAULT_FALLBACK_MODELS).includes(model.id);

                        return (
                          <div
                            key={model.id}
                            onClick={() => toggleFallbackModel(model.id)}
                            className={`p-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer transition select-none ${
                              isEnabled
                                ? 'bg-[#18181B] border-emerald-800/80 text-slate-200'
                                : 'bg-[#141418] border-slate-800 text-slate-500 opacity-60 hover:opacity-100'
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <div className="font-semibold text-white flex items-center gap-1.5 truncate">
                                <span>{model.name}</span>
                                <span className={`text-[9px] px-1.5 py-0.2 rounded border font-mono ${model.badgeColor}`}>
                                  {model.version}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-400 truncate">
                                {model.badge}
                              </p>
                            </div>

                            <input
                              type="checkbox"
                              checked={isEnabled}
                              onChange={() => {}} // Handled by container onClick
                              className="rounded border-slate-700 text-emerald-600 focus:ring-emerald-500 w-4 h-4 shrink-0 pointer-events-none"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              </div>

            </div>
          )}

          {/* Section 3: Local AI Configuration if Ollama/LM Studio is selected */}
          {(formData.type === 'ollama' || formData.type === 'lmstudio') && (
            <div className="p-4 bg-[#121215] rounded-xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                  {formData.type === 'ollama' ? 'Local Ollama Setup' : 'Local LM Studio Setup'}
                </span>
                <button
                  type="button"
                  onClick={handleTestLocalConnection}
                  disabled={isTesting}
                  className="px-2.5 py-1 bg-[#18181B] border border-slate-700 hover:bg-slate-800 text-[11px] font-semibold text-slate-200 rounded-md transition flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${isTesting ? 'animate-spin' : ''}`} />
                  <span>{isTesting ? 'Testing...' : 'Test Connection'}</span>
                </button>
              </div>

              {/* Endpoint & Model */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">
                    Endpoint URL
                  </label>
                  <input
                    type="text"
                    value={formData.type === 'ollama' ? formData.ollamaEndpoint : formData.lmStudioEndpoint}
                    onChange={(e) =>
                      formData.type === 'ollama'
                        ? setFormData({ ...formData, ollamaEndpoint: e.target.value })
                        : setFormData({ ...formData, lmStudioEndpoint: e.target.value })
                    }
                    className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                    placeholder={formData.type === 'ollama' ? 'http://localhost:11434' : 'http://localhost:1234/v1'}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">
                    Vision Model Name
                  </label>
                  <input
                    type="text"
                    value={formData.type === 'ollama' ? formData.ollamaModel : formData.lmStudioModel}
                    onChange={(e) =>
                      formData.type === 'ollama'
                        ? setFormData({ ...formData, ollamaModel: e.target.value })
                        : setFormData({ ...formData, lmStudioModel: e.target.value })
                    }
                    className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                    placeholder={formData.type === 'ollama' ? 'llava / moondream' : 'local-model'}
                  />
                </div>
              </div>

              {/* Test Connection Results */}
              {testResult && (
                <div
                  className={`p-2.5 rounded-lg text-xs flex items-start gap-2 ${
                    testResult.success
                      ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800'
                      : 'bg-rose-950/60 text-rose-300 border border-rose-800'
                  }`}
                >
                  {testResult.success ? (
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}

              {/* Ollama Guide Note */}
              {formData.type === 'ollama' && (
                <div className="text-[11px] text-slate-400 bg-[#18181B] p-2.5 rounded-lg border border-slate-800 space-y-1">
                  <p className="font-semibold text-slate-300">💡 Tip for running Ollama with CORS:</p>
                  <code className="block bg-[#121215] p-1.5 rounded font-mono text-[10px] text-emerald-400 border border-slate-800">
                    OLLAMA_ORIGINS="*" ollama serve
                  </code>
                </div>
              )}
            </div>
          )}

          {/* Section 4: Copywriting Tone & Branding */}
          <div className="space-y-4">
            <span className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
              Copywriting & Catalog Preferences
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  Brand / Copywriting Tone
                </label>
                <select
                  value={formData.tone}
                  onChange={(e) => setFormData({ ...formData, tone: e.target.value as any })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                >
                  <option value="professional">Professional & Clean (Standard E-Commerce)</option>
                  <option value="luxurious">High-End Luxury & Artisan</option>
                  <option value="trendy">Trendy, Modern & Punchy</option>
                  <option value="minimalist">Minimalist Scandinavian</option>
                  <option value="seo-aggressive">SEO Aggressive & High Keyword Density</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  Default Store Vendor Name
                </label>
                <input
                  type="text"
                  value={formData.defaultVendor}
                  onChange={(e) => setFormData({ ...formData, defaultVendor: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                  placeholder="e.g. My Heritage Co."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  SKU Prefix (Optional)
                </label>
                <input
                  type="text"
                  value={formData.skuPrefix}
                  onChange={(e) => setFormData({ ...formData, skuPrefix: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 text-xs font-mono uppercase rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                  placeholder="e.g. SHOP / HC"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  Default Retail Price ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.defaultPrice}
                  onChange={(e) => {
                    const parsed = parseFloat(e.target.value);
                    setFormData({ ...formData, defaultPrice: Number.isFinite(parsed) && parsed >= 0 ? parsed : 39.99 });
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-700 bg-[#18181B] text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 bg-[#121215] border-t border-slate-800 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
          >
            Cancel
          </button>

          <button
            id="btn-save-ai-config"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md shadow-emerald-950 transition cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Apply Engine Settings</span>
          </button>
        </div>

      </div>
    </div>
  );
};
