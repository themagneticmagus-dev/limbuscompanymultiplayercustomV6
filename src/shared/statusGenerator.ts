import {
  CustomStatusBehavior,
  CustomStatusDefinition,
  CustomStatusTrigger,
  CustomStatusAction,
  StatusStack,
} from './gameTypes';

/**
 * Safely evaluates a math formula like "potency", "count * 2", "5", "potency * 0.5"
 * without using eval.
 */
export function evaluateCustomStatusFormula(
  formula: string,
  potency: number,
  count: number
): number {
  if (!formula || typeof formula !== 'string') return 0;
  const sanitized = formula.trim().toLowerCase();

  // Simple token replacements
  if (sanitized === 'potency') return potency;
  if (sanitized === 'count') return count;
  if (/^\d+(\.\d+)?$/.test(sanitized)) return parseFloat(sanitized);

  // Common patterns like "potency * 2", "count + 1", "potency * 0.5"
  const multMatch = sanitized.match(/^(potency|count)\s*\*\s*(\d+(\.\d+)?)$/);
  if (multMatch) {
    const val = multMatch[1] === 'potency' ? potency : count;
    return val * parseFloat(multMatch[2]);
  }

  const divMatch = sanitized.match(/^(potency|count)\s*\/\s*(\d+(\.\d+)?)$/);
  if (divMatch) {
    const val = divMatch[1] === 'potency' ? potency : count;
    const denom = parseFloat(divMatch[2]);
    return denom !== 0 ? Math.floor(val / denom) : 0;
  }

  const addMatch = sanitized.match(/^(potency|count)\s*\+\s*(\d+(\.\d+)?)$/);
  if (addMatch) {
    const val = addMatch[1] === 'potency' ? potency : count;
    return val + parseFloat(addMatch[2]);
  }

  const subMatch = sanitized.match(/^(potency|count)\s*-\s*(\d+(\.\d+)?)$/);
  if (subMatch) {
    const val = subMatch[1] === 'potency' ? potency : count;
    return Math.max(0, val - parseFloat(subMatch[2]));
  }

  // Fallback: parse whatever first number or default to potency
  const num = parseFloat(sanitized);
  return Number.isFinite(num) ? num : potency;
}

/**
 * Client-side semantic rule parser as fallback or instant generator.
 * Turns player prompts into structured CustomStatusDefinition.
 */
export function parseCustomStatusPromptLocally(
  prompt: string,
  customName?: string,
  iconUrl?: string,
  iconName?: string
): CustomStatusDefinition {
  const p = prompt.toLowerCase();
  const title = (customName || '').trim() || extractStatusName(prompt);
  const id = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || `custom_${Date.now().toString(36)}`;

  const isPositive =
    p.includes('buff') ||
    p.includes('heal') ||
    p.includes('boost') ||
    p.includes('gain sp') ||
    p.includes('positive') ||
    p.includes('bonus power') ||
    p.includes('shield');

  let color = isPositive ? '#10b981' : '#ef4444';
  if (p.includes('frost') || p.includes('ice') || p.includes('cold') || p.includes('chill')) color = '#38bdf8';
  else if (p.includes('fire') || p.includes('burn') || p.includes('flame') || p.includes('heat')) color = '#f97316';
  else if (p.includes('poison') || p.includes('acid') || p.includes('venom') || p.includes('toxin')) color = '#84cc16';
  else if (p.includes('shadow') || p.includes('void') || p.includes('dark') || p.includes('abyss')) color = '#a855f7';
  else if (p.includes('lightning') || p.includes('shock') || p.includes('electric') || p.includes('charge')) color = '#facc15';

  const behaviors: CustomStatusBehavior[] = [];

  // 1. Turn-end damage or heal
  if (p.includes('turn end') || p.includes('end of turn') || p.includes('each turn') || p.includes('turn') || p.includes('burn')) {
    if (p.includes('damage') || p.includes('burn') || p.includes('bleed') || p.includes('hurt') || !isPositive) {
      const dmgMatch = p.match(/(\d+)\s*(damage|dmg|hp)/);
      const formula = dmgMatch ? dmgMatch[1] : 'potency';
      behaviors.push({
        trigger: 'turn_end',
        action: 'damage_hp',
        valueFormula: formula,
        consumeCount: 1,
        consumePotency: 0,
        description: `At turn end, takes ${formula} HP damage and count decreases by 1.`,
      });
    } else if (p.includes('heal') || p.includes('restore hp')) {
      const healMatch = p.match(/(\d+)\s*(heal|hp)/);
      const formula = healMatch ? healMatch[1] : 'potency';
      behaviors.push({
        trigger: 'turn_end',
        action: 'heal_hp',
        valueFormula: formula,
        consumeCount: 1,
        consumePotency: 0,
        description: `At turn end, restores ${formula} HP and count decreases by 1.`,
      });
    }
  }

  // 2. Sanity damage / gain at turn end or hit
  if (p.includes('sp') || p.includes('sanity')) {
    if (p.includes('drain') || p.includes('lose sp') || p.includes('damage sp') || p.includes('sink')) {
      const spMatch = p.match(/(\d+)\s*(sp|sanity)/);
      const formula = spMatch ? spMatch[1] : '3';
      behaviors.push({
        trigger: p.includes('hit') ? 'on_hit_taken' : 'turn_end',
        action: 'damage_sp',
        valueFormula: formula,
        consumeCount: p.includes('hit') ? 1 : 0,
        consumePotency: 0,
        description: `Loses ${formula} Sanity (SP) upon ${p.includes('hit') ? 'taking a hit' : 'turn end'}.`,
      });
    } else if (p.includes('gain sp') || p.includes('restore sp')) {
      const spMatch = p.match(/(\d+)\s*(sp|sanity)/);
      const formula = spMatch ? spMatch[1] : '5';
      behaviors.push({
        trigger: 'turn_end',
        action: 'gain_sp',
        valueFormula: formula,
        consumeCount: 0,
        consumePotency: 0,
        description: `Restores ${formula} Sanity (SP) at turn end.`,
      });
    }
  }

  // 3. On hit taken (Bleed / Rupture style)
  if (p.includes('when hit') || p.includes('on hit taken') || p.includes('struck') || p.includes('takes damage')) {
    if (p.includes('damage') || p.includes('rupture') || p.includes('bleed')) {
      const numMatch = p.match(/(\d+)\s*(damage|extra|additional)/);
      const formula = numMatch ? numMatch[1] : 'potency';
      behaviors.push({
        trigger: 'on_hit_taken',
        action: 'damage_hp',
        valueFormula: formula,
        consumeCount: 1,
        consumePotency: 0,
        description: `When struck by an attack, takes ${formula} fixed damage; count -1.`,
      });
    }
    if (p.includes('%') || p.includes('percent') || p.includes('vulnerability')) {
      const pctMatch = p.match(/(\d+)\s*%/);
      const formula = pctMatch ? pctMatch[1] : '20';
      behaviors.push({
        trigger: 'on_hit_taken',
        action: 'modify_damage_pct',
        valueFormula: formula,
        consumeCount: 1,
        consumePotency: 0,
        description: `Takes +${formula}% additional damage from incoming hits; count -1.`,
      });
    }
  }

  // 4. Power boosts on clash win or hit
  if (p.includes('power') || p.includes('clash') || p.includes('base power') || p.includes('coin power')) {
    if (p.includes('coin power')) {
      const cpMatch = p.match(/([+-]?\d+)\s*coin power/);
      behaviors.push({
        trigger: 'on_clash_win',
        action: 'modify_coin_power',
        valueFormula: cpMatch ? cpMatch[1] : '1',
        consumeCount: 0,
        consumePotency: 0,
        description: `Grants +${cpMatch ? cpMatch[1] : '1'} coin power on clash.`,
      });
    } else {
      behaviors.push({
        trigger: 'on_clash_win',
        action: 'modify_base_power',
        valueFormula: '2',
        consumeCount: 0,
        consumePotency: 0,
        description: 'Grants +2 base power following victorious clashes.',
      });
    }
  }

  // 5. Default fallback behavior if none recognized
  if (behaviors.length === 0) {
    if (isPositive) {
      behaviors.push({
        trigger: 'turn_end',
        action: 'heal_hp',
        valueFormula: 'potency',
        consumeCount: 1,
        consumePotency: 0,
        description: 'Restores HP equal to potency at turn end; count decreases by 1.',
      });
    } else {
      behaviors.push({
        trigger: 'turn_end',
        action: 'damage_hp',
        valueFormula: 'potency',
        consumeCount: 1,
        consumePotency: 0,
        description: 'Deals HP damage equal to potency at turn end; count decreases by 1.',
      });
    }
  }

  return {
    id,
    name: title,
    category: isPositive ? 'positive' : 'negative',
    color,
    iconUrl,
    iconName,
    summary: prompt.trim().slice(0, 160) || `${title} custom status effect.`,
    maxPotency: 99,
    maxCount: 20,
    decayPerTurn: 1,
    behaviors,
  };
}

function extractStatusName(prompt: string): string {
  const words = prompt.trim().split(/\s+/);
  if (words.length <= 3) {
    return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }
  const match = prompt.match(/(called|named|name is|title)\s+["']?([A-Za-z0-9_-]+)["']?/i);
  if (match) return match[2];
  return 'Custom Status';
}

/**
 * Request Gemini AI generated status from /api/generate-custom-status,
 * with graceful local fallback if offline or API key missing.
 */
export async function generateCustomStatusWithAI(
  prompt: string,
  options?: {
    customName?: string;
    iconUrl?: string;
    iconName?: string;
    categoryHint?: 'positive' | 'negative' | 'auto';
  }
): Promise<{ status: CustomStatusDefinition; source: 'gemini' | 'local_fallback' }> {
  try {
    const res = await fetch('/api/generate-custom-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        iconName: options?.iconName || options?.customName,
        categoryHint: options?.categoryHint,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data && data.statusDefinition) {
        const def: CustomStatusDefinition = data.statusDefinition;
        if (options?.customName && options.customName.trim()) {
          def.name = options.customName.trim();
        }
        if (options?.iconUrl) {
          def.iconUrl = options.iconUrl;
          def.iconName = options.iconName;
        }
        return { status: def, source: 'gemini' };
      }
    }
  } catch (err) {
    console.warn('Backend Gemini status generation unavailable, using local smart parser fallback:', err);
  }

  // Fallback to local semantic parser
  const localDef = parseCustomStatusPromptLocally(
    prompt,
    options?.customName,
    options?.iconUrl,
    options?.iconName
  );
  return { status: localDef, source: 'local_fallback' };
}
