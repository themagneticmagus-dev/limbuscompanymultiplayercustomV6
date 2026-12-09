import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '10mb' }));

  // API Route: Generate Custom Status Effect using Gemini
  app.post('/api/generate-custom-status', async (req, res) => {
    try {
      const { prompt, iconName, categoryHint } = req.body || {};

      if (!prompt || typeof prompt !== 'string') {
        res.status(400).json({ error: 'Prompt description is required' });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(503).json({
          error: 'GEMINI_API_KEY not configured on server',
          fallbackNeeded: true,
        });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemInstruction = `
You are a combat system designer and code generator for a Limbus Company style battle game.
Given a player's natural language description of a custom status effect (and optional icon/theme info), generate a valid, structured CustomStatusDefinition JSON object.

Valid Triggers:
- "turn_end": occurs at the end of each turn (like Burn)
- "on_hit_given": occurs whenever this character lands a hit coin on an opponent
- "on_hit_taken": occurs whenever this character is struck by an opponent's hit coin (like Bleed, Rupture)
- "on_clash_win": occurs when this character wins a clash
- "on_clash_lose": occurs when this character loses a clash

Valid Actions:
- "damage_hp": deals HP damage to target or bearer
- "heal_hp": restores HP
- "damage_sp": reduces Sanity (SP)
- "gain_sp": restores Sanity (SP)
- "modify_base_power": modifies base skill clash/attack power (e.g. +1 or -2)
- "modify_coin_power": modifies coin power added on heads (e.g. +1)
- "modify_damage_pct": multiplies attack damage dealt/taken (e.g. +20% -> 20)
- "tremor_burst": triggers tremor stagger threshold reduction

Formula syntax for valueFormula:
Simple JS-evaluable expression using variables:
- "potency": current potency stack
- "count": current count stack
- or numeric constant: e.g. "5", "10", "potency", "count * 2", "potency * 0.5"

Return a strictly valid JSON object matching this schema:
{
  "id": string (unique slug like "frostbite", "combustion", "hollow_void", lowercase alphanumeric with underscores),
  "name": string (display name, e.g. "Frostbite", "Enervation"),
  "category": "negative" | "positive",
  "color": string (hex color like "#ef4444", "#3b82f6", "#10b981", "#eab308", "#a855f7", "#ec4899", etc.),
  "summary": string (concise 1-2 sentence description explaining what it does),
  "maxPotency": number (default around 99),
  "maxCount": number (default around 20),
  "decayPerTurn": number (how much count drops at turn end, default 1),
  "behaviors": [
    {
      "trigger": "turn_end" | "on_hit_given" | "on_hit_taken" | "on_clash_win" | "on_clash_lose",
      "action": "damage_hp" | "heal_hp" | "damage_sp" | "gain_sp" | "modify_base_power" | "modify_coin_power" | "modify_damage_pct" | "tremor_burst",
      "valueFormula": string,
      "consumeCount": number (how much count is consumed when triggered, e.g. 1, or 0),
      "consumePotency": number (how much potency is reduced, usually 0),
      "description": string (plain english explanation of this behavior rule)
    }
  ]
}
`.trim();

      const userContent = `User description: "${prompt}"\nSuggested icon/name: "${iconName || ''}"\nCategory hint: "${categoryHint || 'auto'}"`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          { role: 'user', parts: [{ text: `${systemInstruction}\n\n${userContent}` }] },
        ],
        config: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      });

      const text = response.text || '{}';
      const parsed = JSON.parse(text);

      if (!parsed.id) {
        parsed.id = (parsed.name || 'custom_status')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '');
      }

      res.json({ success: true, statusDefinition: parsed });
    } catch (err: unknown) {
      console.error('Error generating custom status with Gemini:', err);
      const message = err instanceof Error ? err.message : 'Unknown generation failure';
      res.status(500).json({ error: message, fallbackNeeded: true });
    }
  });

  // Setup Vite dev server or static serve
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Limbus Clash dev/app server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
