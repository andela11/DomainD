import { GoogleGenAI } from '@google/genai';
import type { AIGenerationRequest, AIJsonRequest, AIProvider, AIResponse } from './provider.ts';

const PRIMARY_MODEL = process.env.AI_MODEL || 'gemini-helium';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const PRIMARY_TIMEOUT_MS = 6_000;
const FALLBACK_TIMEOUT_MS = 25_000;
const FALLBACK_COOLDOWN_MS = 5 * 60_000;

function isRetryableModelError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const status = 'status' in err && typeof (err as { status?: unknown }).status === 'number'
    ? (err as { status: number }).status
    : undefined;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('502') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('unavailable') ||
    msg.includes('temporarily') ||
    msg.includes('timeout') ||
    msg.includes('aborted') ||
    msg.includes('fetch failed') ||
    msg.includes('econnreset')
  );
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  // Prevent unhandledRejection if the underlying promise rejects after the timeout wins the race
  promise.catch(() => undefined);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const timeoutErr = new Error('Model request timeout');
          (timeoutErr as { status?: number }).status = 504;
          reject(timeoutErr);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export class GeminiAIProvider implements AIProvider {
  readonly name = 'gemini';
  private client: GoogleGenAI | null = null;
  private primaryCooldownUntil = 0;

  private getClient(): GoogleGenAI {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("La clé API du service IA n'est pas configurée sur le serveur (Settings > Secrets).");
    }
    if (!this.client) {
      this.client = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
    }
    return this.client;
  }

  private buildInput(req: AIGenerationRequest) {
    if (!req.multimodalParts || req.multimodalParts.length === 0) {
      return req.prompt;
    }
    const blocks: Array<
      | { type: 'text'; text: string }
      | { type: 'document'; mime_type: string; data: string }
      | { type: 'image'; mime_type: string; data: string }
    > = [];

    for (const part of req.multimodalParts) {
      if (part.type === 'text' && part.text) {
        blocks.push({ type: 'text', text: part.text });
      } else if (part.type === 'document' && part.base64Data && part.mimeType) {
        blocks.push({ type: 'document', mime_type: part.mimeType, data: part.base64Data });
      } else if (part.type === 'image' && part.base64Data && part.mimeType) {
        blocks.push({ type: 'image', mime_type: part.mimeType, data: part.base64Data });
      }
    }
    blocks.push({ type: 'text', text: req.prompt });
    return blocks;
  }

  private async runWithFallback<T>(
    execute: (model: string) => Promise<T>,
  ): Promise<{ result: T; model: string }> {
    const now = Date.now();
    const primaryDisabled = PRIMARY_MODEL !== FALLBACK_MODEL && now < this.primaryCooldownUntil;
    const candidates = primaryDisabled
      ? [FALLBACK_MODEL]
      : PRIMARY_MODEL === FALLBACK_MODEL
        ? [PRIMARY_MODEL]
        : [PRIMARY_MODEL, FALLBACK_MODEL];

    let lastError: unknown;
    for (let i = 0; i < candidates.length; i++) {
      const model = candidates[i];
      const hasFallback = i < candidates.length - 1;
      try {
        const call = execute(model);
        const result = await withTimeout(call, hasFallback ? PRIMARY_TIMEOUT_MS : FALLBACK_TIMEOUT_MS);
        return { result, model };
      } catch (err) {
        lastError = err;
        if (hasFallback && isRetryableModelError(err)) {
          this.primaryCooldownUntil = Date.now() + FALLBACK_COOLDOWN_MS;
          console.warn(
            `DOCUMIND AI: ${model} unavailable (${err instanceof Error ? err.message : 'error'}), switching to ${candidates[i + 1]}`,
          );
          continue;
        }
        throw err;
      }
    }
    throw lastError;
  }

  async generateText(req: AIGenerationRequest): Promise<AIResponse> {
    const ai = this.getClient();
    const input = this.buildInput(req);

    const { result: interaction, model } = await this.runWithFallback((targetModel) =>
      ai.interactions.create({
        model: targetModel,
        input,
        system_instruction: req.systemInstruction,
        generation_config: req.thinkingLevel ? { thinking_level: req.thinkingLevel } : undefined,
        store: false,
      }),
    );

    const text = interaction.output_text?.trim();
    if (!text) {
      throw new Error("Le moteur IA n'a renvoyé aucun contenu exploitable. Veuillez réessayer.");
    }

    return {
      text,
      provider: this.name,
      model,
    };
  }

  async generateJson<T>(req: AIJsonRequest): Promise<{ data: T; provider: string; model: string }> {
    const ai = this.getClient();
    const input = this.buildInput(req);

    const { result: interaction, model } = await this.runWithFallback((targetModel) =>
      ai.interactions.create({
        model: targetModel,
        input,
        system_instruction: req.systemInstruction,
        generation_config: req.thinkingLevel ? { thinking_level: req.thinkingLevel } : undefined,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: req.schema,
        },
        store: false,
      }),
    );

    const raw = interaction.output_text?.trim();
    if (!raw) {
      throw new Error("La réponse structurée de l'IA est vide. Veuillez réessayer.");
    }

    try {
      const parsed = JSON.parse(raw) as T;
      return { data: parsed, provider: this.name, model };
    } catch {
      throw new Error("Impossible d'analyser la réponse structurée générée par l'IA.");
    }
  }
}

let activeProvider: AIProvider | null = null;

export function getAIProvider(): AIProvider {
  if (!activeProvider) {
    activeProvider = new GeminiAIProvider();
  }
  return activeProvider;
}
