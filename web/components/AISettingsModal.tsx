import React, { useState, useEffect } from 'react';
import { AISettings, getAISettings, saveAISettings, testAIConnection } from '../services/aiService';
import { OPENROUTER_DEFAULT_MODELS, GEMINI_DEFAULT_MODELS } from '../constants';

interface AISettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (settings: AISettings) => void;
}

export const AISettingsModal: React.FC<AISettingsModalProps> = ({ isOpen, onClose, onSave }) => {
  const [provider, setProvider] = useState<'openrouter' | 'gemini'>('openrouter');
  const [model, setModel] = useState('google/gemini-2.5-flash:free');
  const [customModel, setCustomModel] = useState('');
  const [openrouterKey, setOpenrouterKey] = useState('');
  const [geminiKey, setGeminiKey] = useState('');

  const [showOpenrouterKey, setShowOpenrouterKey] = useState(false);
  const [showGeminiKey, setShowGeminiKey] = useState(false);

  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'failed'>('idle');
  const [testError, setTestError] = useState('');

  useEffect(() => {
    if (isOpen) {
      const settings = getAISettings();
      setProvider(settings.provider);
      
      const defaultModels = settings.provider === 'openrouter' ? OPENROUTER_DEFAULT_MODELS : GEMINI_DEFAULT_MODELS;
      const isPrepopulated = defaultModels.some(m => m.id === settings.model);
      
      if (isPrepopulated) {
        setModel(settings.model);
        setCustomModel('');
      } else {
        setModel('custom');
        setCustomModel(settings.model);
      }

      setOpenrouterKey(settings.openrouterKey);
      setGeminiKey(settings.geminiKey);
      setTestStatus('idle');
      setTestError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleProviderChange = (newProvider: 'openrouter' | 'gemini') => {
    setProvider(newProvider);
    // Reset test status
    setTestStatus('idle');
    setTestError('');
    // Set default model for the provider
    if (newProvider === 'openrouter') {
      setModel('google/gemini-2.5-flash:free');
    } else {
      setModel('gemini-2.5-flash');
    }
  };

  const activeModelId = model === 'custom' ? customModel : model;

  const handleTestConnection = async () => {
    setTestStatus('testing');
    setTestError('');
    try {
      const success = await testAIConnection({
        provider,
        model: activeModelId,
        openrouterKey,
        geminiKey
      });
      if (success) {
        setTestStatus('success');
      } else {
        setTestStatus('failed');
        setTestError('Connection tested but did not return the expected confirmation.');
      }
    } catch (e: any) {
      console.error(e);
      setTestStatus('failed');
      setTestError(e?.message || 'An unexpected error occurred during connection testing.');
    }
  };

  const handleSave = () => {
    const finalModel = model === 'custom' ? customModel.trim() : model;
    if (model === 'custom' && !finalModel) {
      alert("Please provide a custom Model ID, or select a predefined one.");
      return;
    }
    const newSettings: AISettings = {
      provider,
      model: finalModel,
      openrouterKey: openrouterKey.trim(),
      geminiKey: geminiKey.trim()
    };
    saveAISettings(newSettings);
    onSave(newSettings);
    onClose();
  };

  const modelsList = provider === 'openrouter' ? OPENROUTER_DEFAULT_MODELS : GEMINI_DEFAULT_MODELS;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-brand-surface rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-brand-lightGrey/60 flex flex-col animate-slide-up">
        
        {/* Header */}
        <div className="p-6 border-b border-brand-lightGrey/60 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-brand-primary/10 text-brand-primary">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-brand-teal">AI Provider Settings</h2>
              <p className="text-xs text-brand-grey font-medium">Configure API credentials and AI models</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-brand-lightGrey/50 transition-colors text-brand-grey"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 space-y-6 overflow-y-auto max-h-[70vh]">
          
          {/* Provider Selection */}
          <div>
            <label className="block text-xs font-bold text-brand-grey uppercase tracking-wider mb-3">
              AI Provider
            </label>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => handleProviderChange('openrouter')}
                className={`flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all hover:scale-[1.01] ${
                  provider === 'openrouter'
                    ? 'border-brand-primary bg-brand-primary/5 text-brand-teal shadow-md shadow-brand-primary/5'
                    : 'border-brand-lightGrey/60 bg-transparent text-brand-grey hover:border-brand-grey/50'
                }`}
              >
                <span className="font-bold text-sm">OpenRouter</span>
                <span className="text-[10px] opacity-75 mt-1 text-center font-medium">Access free Gemini, Llama, and Qwen models</span>
              </button>

              <button
                type="button"
                onClick={() => handleProviderChange('gemini')}
                className={`flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all hover:scale-[1.01] ${
                  provider === 'gemini'
                    ? 'border-brand-primary bg-brand-primary/5 text-brand-teal shadow-md shadow-brand-primary/5'
                    : 'border-brand-lightGrey/60 bg-transparent text-brand-grey hover:border-brand-grey/50'
                }`}
              >
                <span className="font-bold text-sm">Google Gemini</span>
                <span className="text-[10px] opacity-75 mt-1 text-center font-medium">Direct API connection via Google AI Studio</span>
              </button>
            </div>
          </div>

          {/* API Key Form */}
          <div className="space-y-4">
            {provider === 'openrouter' ? (
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-bold text-brand-grey uppercase tracking-wider">
                    OpenRouter API Key
                  </label>
                  <a 
                    href="https://openrouter.ai/keys" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="text-xs text-brand-primary font-bold hover:underline"
                  >
                    Get Free Key
                  </a>
                </div>
                <div className="relative">
                  <input
                    type={showOpenrouterKey ? "text" : "password"}
                    value={openrouterKey}
                    onChange={e => setOpenrouterKey(e.target.value)}
                    placeholder="sk-or-v1-..."
                    className="w-full px-4 py-3 pr-12 rounded-xl border border-brand-lightGrey/60 bg-brand-bg text-sm focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none text-brand-teal transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOpenrouterKey(!showOpenrouterKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-brand-grey hover:text-brand-teal transition-colors"
                  >
                    {showOpenrouterKey ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.477 0 8.268 2.943 9.542 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
                <p className="text-[10px] text-brand-grey font-medium mt-1.5 leading-relaxed">
                  API keys are stored strictly in your browser and used only to request models from your machine.
                </p>
              </div>
            ) : (
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-bold text-brand-grey uppercase tracking-wider">
                    Google Gemini API Key
                  </label>
                  <a 
                    href="https://aistudio.google.com/app/apikey" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="text-xs text-brand-primary font-bold hover:underline"
                  >
                    Get Free Key
                  </a>
                </div>
                <div className="relative">
                  <input
                    type={showGeminiKey ? "text" : "password"}
                    value={geminiKey}
                    onChange={e => setGeminiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full px-4 py-3 pr-12 rounded-xl border border-brand-lightGrey/60 bg-brand-bg text-sm focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none text-brand-teal transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGeminiKey(!showGeminiKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-brand-grey hover:text-brand-teal transition-colors"
                  >
                    {showGeminiKey ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.477 0 8.268 2.943 9.542 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
                <p className="text-[10px] text-brand-grey font-medium mt-1.5 leading-relaxed">
                  API keys are stored strictly in your browser and used only to request models from your machine.
                </p>
              </div>
            )}
          </div>

          {/* Model Selection */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-brand-grey uppercase tracking-wider mb-1.5">
                Model Selection
              </label>
              <select
                value={model}
                onChange={e => setModel(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-brand-lightGrey/60 bg-brand-surface text-sm focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none text-brand-teal transition-all"
              >
                {modelsList.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            {model === 'custom' && (
              <div className="animate-in fade-in duration-200">
                <label className="block text-xs font-bold text-brand-grey uppercase tracking-wider mb-1.5">
                  Custom Model ID
                </label>
                <input
                  type="text"
                  required
                  value={customModel}
                  onChange={e => setCustomModel(e.target.value)}
                  placeholder={provider === 'openrouter' ? 'meta-llama/llama-3-8b-instruct:free' : 'gemini-2.5-flash'}
                  className="w-full px-4 py-3 rounded-xl border border-brand-lightGrey/60 bg-brand-bg text-sm focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none text-brand-teal transition-all"
                />
              </div>
            )}
          </div>

          {/* Test Connection Button and Status */}
          <div className="pt-2 border-t border-brand-lightGrey/60 space-y-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testStatus === 'testing' || (provider === 'openrouter' ? !openrouterKey : !geminiKey)}
                className="text-xs font-bold px-4 py-2 bg-brand-primary/10 text-brand-primary hover:bg-brand-primary/20 rounded-xl transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {testStatus === 'testing' && (
                  <svg className="animate-spin -ml-0.5 mr-1 h-3 w-3 text-brand-primary" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {testStatus === 'testing' ? 'Testing...' : 'Test Connection'}
              </button>

              {testStatus === 'success' && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-500 font-bold">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                  Connection Successful!
                </div>
              )}
            </div>

            {testStatus === 'failed' && (
              <div className="p-3.5 rounded-xl bg-brand-coral/10 border border-brand-coral/20 text-xs text-brand-coral font-medium leading-relaxed">
                <span className="font-bold block mb-0.5">Connection Failed</span>
                {testError}
              </div>
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-brand-lightGrey/60 bg-brand-bg/50 flex justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-bold text-brand-grey hover:text-brand-teal hover:bg-brand-lightGrey/30 px-4 py-2.5 rounded-xl transition-all"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="text-sm font-bold bg-brand-teal text-white hover:bg-brand-teal/90 px-6 py-2.5 rounded-xl transition-all shadow-md shadow-brand-teal/10 hover:shadow-lg"
          >
            Save Settings
          </button>
        </div>

      </div>
    </div>
  );
};
