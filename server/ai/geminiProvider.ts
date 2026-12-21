import { GoogleGenAI } from '@google/genai';
import type { AIGenerationRequest, AIJsonRequest, AIProvider, AIResponse } from './provider.ts';

const DEFAULT_MODEL = 'gemini-helium';

export class GeminiAIProvider implements AIProvider {
  readonly name = 'gemini';
  private client: GoogleGenAI | null = null;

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

  async generateText(req: AIGenerationRequest): Promise<AIResponse> {
    const ai = this.getClient();
    const interaction = await ai.interactions.create({
      model: DEFAULT_MODEL,
      input: this.buildInput(req),
      system_instruction: req.systemInstruction,
      generation_config: req.thinkingLevel ? { thinking_level: req.thinkingLevel } : undefined,
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      throw new Error("Le moteur IA n'a renvoyé aucun contenu exploitable. Veuillez réessayer.");
    }

    return {
      text,
      provider: this.name,
      model: DEFAULT_MODEL,
    };
  }

  async generateJson<T>(req: AIJsonRequest): Promise<{ data: T; provider: string; model: string }> {
    const ai = this.getClient();
    const interaction = await ai.interactions.create({
      model: DEFAULT_MODEL,
      input: this.buildInput(req),
      system_instruction: req.systemInstruction,
      generation_config: req.thinkingLevel ? { thinking_level: req.thinkingLevel } : undefined,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: req.schema,
      },
      store: false,
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      throw new Error("La réponse structurée de l'IA est vide. Veuillez réessayer.");
    }

    try {
      const parsed = JSON.parse(raw) as T;
      return { data: parsed, provider: this.name, model: DEFAULT_MODEL };
    } catch {
      throw new Error("Impossible d'analyser la réponse structurée générée par l'IA.");
    }
  }
}

let activeProvider: AIProvider | null = null;

export function getAIProvider(): AIProvider {
  if (!activeProvider) {
    // Easy single-point swap if another provider is configured later
    activeProvider = new GeminiAIProvider();
  }
  return activeProvider;
}
