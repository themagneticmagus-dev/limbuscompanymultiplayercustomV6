import React, { useState } from 'react';
import {
  Sparkles,
  Upload,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Code2,
  ShieldAlert,
  Flame,
  ArrowRight,
  Zap,
} from 'lucide-react';
import { CustomStatusDefinition, GameConfig } from '../shared/gameTypes.ts';
import { generateCustomStatusWithAI } from '../shared/statusGenerator.ts';

interface CustomStatusStudioProps {
  config: GameConfig;
  onUpdateConfig: (nextConfig: GameConfig) => void;
  isMobile?: boolean;
}

const PRESET_IDEAS = [
  {
    name: 'Frostbite',
    prompt: 'At turn end, deals 8 damage and drains 4 SP, then decays 1 count. When struck, takes +20% damage.',
    color: '#38bdf8',
  },
  {
    name: 'Acid Corrosion',
    prompt: 'When struck by an attack coin, deals potency extra damage and reduces bearer defense; count -1.',
    color: '#84cc16',
  },
  {
    name: 'Combustion',
    prompt: 'End of turn deals potency * 2 fire damage to bearer and burns count by 1.',
    color: '#f97316',
  },
  {
    name: 'Zeal Aura',
    prompt: 'Buff: On winning a clash, gains +2 base power and restores 8 SP.',
    color: '#10b981',
  },
];

const COLOR_OPTIONS = [
  '#ef4444', // Red
  '#f97316', // Orange
  '#eab308', // Amber
  '#84cc16', // Lime
  '#10b981', // Emerald
  '#06b6d4', // Cyan
  '#38bdf8', // Light Blue
  '#6366f1', // Indigo
  '#a855f7', // Purple
  '#ec4899', // Pink
];

export const CustomStatusStudio: React.FC<CustomStatusStudioProps> = ({
  config,
  onUpdateConfig,
  isMobile = false,
}) => {
  const customStatuses = config.customStatuses || {};
  const customList = Object.values(customStatuses);

  const [statusName, setStatusName] = useState('');
  const [descriptionPrompt, setDescriptionPrompt] = useState('');
  const [selectedColor, setSelectedColor] = useState('#ef4444');
  const [category, setCategory] = useState<'auto' | 'negative' | 'positive'>('auto');
  const [iconDataUrl, setIconDataUrl] = useState<string | undefined>(undefined);
  const [iconFileName, setIconFileName] = useState<string | undefined>(undefined);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedStatus, setGeneratedStatus] = useState<CustomStatusDefinition | null>(null);
  const [generationSource, setGenerationSource] = useState<'gemini' | 'local_fallback' | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const handleIconUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIconFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setIconDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    if (!descriptionPrompt.trim()) {
      setNotification('Please enter a description of how the status works.');
      setTimeout(() => setNotification(null), 3000);
      return;
    }

    setIsGenerating(true);
    setNotification(null);

    try {
      const result = await generateCustomStatusWithAI(descriptionPrompt, {
        customName: statusName.trim() || undefined,
        iconUrl: iconDataUrl,
        iconName: iconFileName,
        categoryHint: category,
      });

      const finalDef = {
        ...result.status,
        color: selectedColor || result.status.color,
        iconUrl: iconDataUrl || result.status.iconUrl,
        iconName: iconFileName || result.status.iconName,
      };

      setGeneratedStatus(finalDef);
      setGenerationSource(result.source);
    } catch (err) {
      console.error(err);
      setNotification('Generation failed. Please try again.');
      setTimeout(() => setNotification(null), 3500);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleImportToList = (statusToImport?: CustomStatusDefinition) => {
    const target = statusToImport || generatedStatus;
    if (!target) return;

    const nextStatuses = {
      ...(config.customStatuses || {}),
      [target.id]: target,
    };

    onUpdateConfig({
      ...config,
      customStatuses: nextStatuses,
    });

    setNotification(`Imported "${target.name}" into your status effects list!`);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleDeleteStatus = (id: string) => {
    const nextStatuses = { ...(config.customStatuses || {}) };
    delete nextStatuses[id];

    onUpdateConfig({
      ...config,
      customStatuses: nextStatuses,
    });
  };

  return (
    <div className="space-y-6 text-zinc-100">
      {/* Header Banner */}
      <div className="p-4 rounded-xl bg-gradient-to-r from-purple-950/60 via-zinc-900 to-amber-950/40 border border-purple-800/40 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-purple-600/30 text-purple-400 border border-purple-500/40">
            <Sparkles className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-wide uppercase text-zinc-100">
              Custom Status Effect Studio
            </h2>
            <p className="text-xs text-zinc-400">
              Describe how your status behaves, upload custom PNG art, and let AI compile the rules directly into your battle list.
            </p>
          </div>
        </div>
      </div>

      {notification && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-purple-950/80 border border-purple-500/60 text-purple-200 text-sm animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Main Form Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Input Form (7 cols) */}
        <div className="lg:col-span-7 space-y-5 bg-zinc-900/80 border border-zinc-800 p-4 md:p-5 rounded-xl">
          <div className="border-b border-zinc-800 pb-3">
            <h3 className="text-sm font-semibold tracking-wide text-zinc-200 uppercase flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" /> Status Definition
            </h3>
          </div>

          {/* Quick Presets */}
          <div>
            <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider block mb-2">
              Quick Concept Starters
            </label>
            <div className="flex flex-wrap gap-2">
              {PRESET_IDEAS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    setStatusName(preset.name);
                    setDescriptionPrompt(preset.prompt);
                    setSelectedColor(preset.color);
                  }}
                  className="text-xs px-2.5 py-1.5 rounded-md bg-zinc-800/80 hover:bg-zinc-700/80 border border-zinc-700 text-zinc-300 transition-colors flex items-center gap-1.5"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: preset.color }}
                  />
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          {/* Name & Category Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider block mb-1">
                Status Name
              </label>
              <input
                type="text"
                value={statusName}
                onChange={(e) => setStatusName(e.target.value)}
                placeholder="e.g. Frostbite, Dissolution, Zeal"
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-purple-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider block mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-purple-500"
              >
                <option value="auto">Auto-detect from behavior</option>
                <option value="negative">Debuff (Negative)</option>
                <option value="positive">Buff (Positive)</option>
              </select>
            </div>
          </div>

          {/* Function Description Text Box */}
          <div>
            <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider block mb-1">
              Status Function / Rules (Natural Language)
            </label>
            <textarea
              rows={4}
              value={descriptionPrompt}
              onChange={(e) => setDescriptionPrompt(e.target.value)}
              placeholder="Explain how it behaves. For example:&#10;• When hit: bearer takes potency true damage and loses 5 SP; count -1.&#10;• At turn end: deals 10 HP damage and decays count by 1.&#10;• On clash win: grants +2 coin power to user."
              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-3 text-sm text-zinc-100 focus:outline-none focus:border-purple-500 font-sans"
            />
            <p className="text-[11px] text-zinc-500 mt-1">
              Tip: Mention keywords like &quot;turn end&quot;, &quot;when hit&quot;, &quot;on clash win&quot;, &quot;potency damage&quot;, &quot;heal&quot;, &quot;SP drain&quot;, &quot;count -1&quot;.
            </p>
          </div>

          {/* PNG Icon Upload & Color Swatch */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider block mb-1">
                Upload Custom PNG Icon
              </label>
              <div className="flex items-center gap-3">
                <label className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-medium text-zinc-200 cursor-pointer transition-colors shrink-0">
                  <Upload className="w-4 h-4 text-purple-400" />
                  <span>Choose PNG</span>
                  <input
                    type="file"
                    accept="image/png,image/webp,image/jpeg"
                    onChange={handleIconUpload}
                    className="hidden"
                  />
                </label>
                {iconDataUrl ? (
                  <div className="flex items-center gap-2">
                    <img
                      src={iconDataUrl}
                      alt="Icon Preview"
                      className="w-9 h-9 rounded object-contain bg-zinc-950 border border-zinc-700 p-0.5"
                    />
                    <span className="text-xs text-zinc-400 truncate max-w-[120px]">
                      {iconFileName || 'custom_icon.png'}
                    </span>
                  </div>
                ) : (
                  <span className="text-xs text-zinc-500 italic">Default icon will be generated</span>
                )}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider block mb-1">
                Theme Color
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {COLOR_OPTIONS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setSelectedColor(col)}
                    className={`w-6 h-6 rounded-full border transition-transform ${
                      selectedColor === col ? 'scale-125 border-white ring-2 ring-purple-400' : 'border-transparent hover:scale-110'
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* AI Compile Button */}
          <div className="pt-2">
            <button
              type="button"
              disabled={isGenerating}
              onClick={handleGenerate}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-bold tracking-wide uppercase text-sm flex items-center justify-center gap-2 shadow-lg shadow-purple-950/50 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>{isGenerating ? 'Compiling Status Code with AI...' : 'Generate Status Code with AI'}</span>
            </button>
          </div>
        </div>

        {/* Right Column: Generated Preview & Import Card (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-zinc-900/80 border border-zinc-800 p-4 md:p-5 rounded-xl space-y-4">
            <div className="border-b border-zinc-800 pb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold tracking-wide text-zinc-200 uppercase flex items-center gap-2">
                <Code2 className="w-4 h-4 text-purple-400" /> Compiled Status Preview
              </h3>
              {generatedStatus && (
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-purple-900/50 border border-purple-700/50 text-purple-300">
                  {generationSource === 'gemini' ? 'Gemini AI Compiled' : 'Local Engine'}
                </span>
              )}
            </div>

            {generatedStatus ? (
              <div className="space-y-4">
                {/* Header Card */}
                <div
                  className="p-3.5 rounded-lg border bg-zinc-950 flex items-start gap-3"
                  style={{ borderColor: `${generatedStatus.color}60` }}
                >
                  <div
                    className="w-12 h-12 rounded-lg flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: `${generatedStatus.color}20`,
                      borderColor: generatedStatus.color,
                    }}
                  >
                    {generatedStatus.iconUrl ? (
                      <img
                        src={generatedStatus.iconUrl}
                        alt={generatedStatus.name}
                        className="w-8 h-8 object-contain"
                      />
                    ) : (
                      <Flame className="w-6 h-6" style={{ color: generatedStatus.color }} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-zinc-100 text-base truncate">
                        {generatedStatus.name}
                      </h4>
                      <span
                        className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: `${generatedStatus.color}30`,
                          color: generatedStatus.color,
                        }}
                      >
                        {generatedStatus.category}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1 leading-snug">
                      {generatedStatus.summary}
                    </p>
                  </div>
                </div>

                {/* Behaviors List */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                    Execution Behaviors ({generatedStatus.behaviors.length})
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {generatedStatus.behaviors.map((beh, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded bg-zinc-950/70 border border-zinc-800 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] font-bold text-purple-300">
                            Trigger: {beh.trigger}
                          </span>
                          <span className="font-mono text-[11px] text-amber-300">
                            Action: {beh.action} ({beh.valueFormula})
                          </span>
                        </div>
                        <p className="text-zinc-400 text-[11px]">{beh.description}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Code Viewer Toggle */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowCode(!showCode)}
                    className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>{showCode ? 'Hide Code' : 'View Generated Status Code'}</span>
                  </button>
                  {showCode && (
                    <pre className="mt-2 p-3 bg-black/80 rounded-lg text-[11px] font-mono text-zinc-300 overflow-x-auto max-h-40 border border-zinc-800">
                      {JSON.stringify(generatedStatus, null, 2)}
                    </pre>
                  )}
                </div>

                {/* Import Action */}
                <button
                  type="button"
                  onClick={() => handleImportToList()}
                  className="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold tracking-wide uppercase text-xs flex items-center justify-center gap-2 shadow-md cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Import into Status Effects List</span>
                </button>
              </div>
            ) : (
              <div className="py-12 text-center text-zinc-500 space-y-2">
                <Sparkles className="w-8 h-8 mx-auto text-zinc-700" />
                <p className="text-xs">
                  Fill in your custom status function on the left and click Generate to see the compiled status code and preview here.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active Custom Statuses in User's Deck/Config */}
      <div className="bg-zinc-900/80 border border-zinc-800 p-4 md:p-5 rounded-xl space-y-4">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div>
            <h3 className="text-sm font-semibold tracking-wide text-zinc-200 uppercase flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-emerald-400" />
              Your Custom Status Effects ({customList.length})
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              These custom statuses are available in your Skill Editor inflict dropdown and will trigger in battle.
            </p>
          </div>
        </div>

        {customList.length === 0 ? (
          <div className="py-8 text-center text-zinc-500 text-xs">
            No custom status effects created yet. Use the studio above to create your first custom status effect!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {customList.map((st) => (
              <div
                key={st.id}
                className="p-3.5 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-zinc-700 transition-colors flex items-start gap-3 relative group"
              >
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border"
                  style={{
                    backgroundColor: `${st.color}20`,
                    borderColor: st.color,
                  }}
                >
                  {st.iconUrl ? (
                    <img src={st.iconUrl} alt={st.name} className="w-6 h-6 object-contain" />
                  ) : (
                    <Flame className="w-5 h-5" style={{ color: st.color }} />
                  )}
                </div>

                <div className="flex-1 min-w-0 pr-6">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-zinc-100 text-sm truncate">{st.name}</span>
                    <span
                      className="text-[9px] font-bold uppercase px-1 py-0.2 rounded"
                      style={{ backgroundColor: `${st.color}30`, color: st.color }}
                    >
                      {st.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 line-clamp-2 mt-0.5">{st.summary}</p>
                  <div className="flex items-center gap-2 mt-2 text-[10px] text-zinc-500">
                    <span>{st.behaviors.length} rule(s)</span>
                    <span>•</span>
                    <span className="font-mono">{st.id}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteStatus(st.id)}
                  title="Delete Custom Status"
                  className="absolute top-2.5 right-2.5 text-zinc-600 hover:text-red-400 p-1 rounded hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
