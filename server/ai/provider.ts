export interface MultimodalInputPart {
  type: 'text' | 'document' | 'image';
  text?: string;
  mimeType?: string;
  base64Data?: string;
}

export interface AIGenerationRequest {
  systemInstruction: string;
  prompt: string;
  multimodalParts?: MultimodalInputPart[];
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}

export interface AIJsonRequest extends AIGenerationRequest {
  schema: Record<string, unknown>;
}

export interface AIResponse {
  text: string;
  provider: string;
  model: string;
}

/**
 * Provider-agnostic AI interface so DOCUMIND AI can swap underlying
 * LLM providers without rewriting application modules.
 */
export interface AIProvider {
  readonly name: string;
  generateText(req: AIGenerationRequest): Promise<AIResponse>;
  generateJson<T>(req: AIJsonRequest): Promise<{ data: T; provider: string; model: string }>;
}
