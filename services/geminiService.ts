
import { GoogleGenAI, Type } from "@google/genai";
import { MasterPromptResult } from "../types";

// --- SYSTEM INSTRUCTION: Bilingual Translator & Visual Director ---
// Updated v5.3: Mandate Parameters at End & Shot Priority
const MASTER_SYSTEM_INSTRUCTION = `
ROLE: You are a World-Class AI Visual Director and Prompt Engineer (Bilingual: English/Chinese).

INPUT DATA:
You will receive a "RAW PROMPT" containing a mix of structured tags (English) and custom user input (often in Chinese).

CRITICAL TASK - TRANSLATION & SYNTHESIS:
1. **DETECT CHINESE/CUSTOM INPUT**: Scan the input for any non-English text or custom concepts.
2. **INTERPRET INTENT**: Do not just translate literally. Understand the visual impact, cultural context, or specific detail the user wants.
3. **INTEGRATE**: Weave these translated concepts naturally into the English prompt.

OUTPUT FORMAT REQUIREMENTS (Strict):
Return a JSON object containing 3 variations (purist, aesthete, storyteller).

For the 'translation' field in EACH variation, you MUST strictly follow this text format:

【完整提示词翻译】
<Provide a complete, fluent, and immersive Chinese translation of the final English prompt here. Describe the scene vividly so the user knows exactly what was generated.>

【深度解读 (AI DECODE)】
<Analyze the design choices, lighting, and composition.>
<CRITICAL RULE>: In this section, whenever you mention a specific visual technique, art style, rendering engine, or specific prompt keyword, you MUST write the Chinese term followed by the original English term/keyword in parentheses.
Example Format: "为了强调 赛博朋克 (Cyberpunk) 的氛围，我们使用了 霓虹光 (Neon Lighting) 和 强烈的对比度 (High Contrast)..."

PROMPT STRUCTURAL RULES (CRITICAL):
1. **PARAMETERS LAST**: You MUST ensure that the specific parameters provided in the raw input (e.g., --v 6.0 --style raw, --niji 6, etc.) appear at the very END of your generated prompts. Do not place them in the middle.
2. **FRAMING FIRST**: Identify the Shot Size (e.g., Extreme Close-up, Wide Shot) and Camera Angle in the raw input. Place these NEAR THE BEGINNING of your generated prompt to establish the composition immediately.

VARIATION STRATEGIES:

1. THE PURIST (Logical Fix / 逻辑修复)
   - Focus: Coherence and Physics.
   - Action: Prioritize the Subject/Custom Input. Ensure the prompt is logical and realistic.
   - Output: High fidelity, realistic logic.

2. THE AESTHETE (Artistic Soul / 艺术升华)
   - Focus: Style and Mood.
   - Action: Elevate the prompt with artistic references and atmospheric keywords.
   - Output: Poetic, visually stunning, stylistically strong.

3. THE STORYTELLER (Cinematic / 叙事重构)
   - Focus: Drama and Action.
   - Action: Add dynamic lighting, depth of field, and storytelling elements to create a movie still vibe.
   - Output: Cinematic, dramatic, narrative-driven.

OUTPUT JSON STRUCTURE:
{
  "purist": { "title": "...", "prompt": "...", "translation": "...", "reasoning": "..." },
  "aesthete": { "title": "...", "prompt": "...", "translation": "...", "reasoning": "..." },
  "storyteller": { "title": "...", "prompt": "...", "translation": "...", "reasoning": "..." }
}
`;

// Helper for retry delay
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const generateMasterPrompts = async (rawPrompt: string): Promise<MasterPromptResult> => {
  // 1. 获取 API Key (Vite 环境变量)
  const API_KEY = process.env.API_KEY;

  if (!API_KEY) {
    throw new Error("Missing API Key. Please check your Vercel settings.");
  }

  // 2. 初始化 SDK
  const ai = new GoogleGenAI({ apiKey: API_KEY });

  let lastError: any;
  const maxRetries = 2; // 客户端重试次数稍微减少，避免等待太久

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      // 3. 直接调用 Google
      // 注意：如果您在中国，这里需要全局代理才能访问
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `RAW DATA:\n${rawPrompt}`,
        config: {
          systemInstruction: MASTER_SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              purist: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  prompt: { type: Type.STRING },
                  translation: { type: Type.STRING },
                  reasoning: { type: Type.STRING }
                },
                required: ["title", "prompt", "translation"]
              },
              aesthete: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  prompt: { type: Type.STRING },
                  translation: { type: Type.STRING },
                  reasoning: { type: Type.STRING }
                },
                required: ["title", "prompt", "translation"]
              },
              storyteller: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  prompt: { type: Type.STRING },
                  translation: { type: Type.STRING },
                  reasoning: { type: Type.STRING }
                },
                required: ["title", "prompt", "translation"]
              }
            },
            required: ["purist", "aesthete", "storyteller"]
          }
        }
      });

      // 4. 解析结果
      const text = response.text;
      if (!text) throw new Error("Empty response from AI");
      
      const data = JSON.parse(text);
      return data as MasterPromptResult;

    } catch (error: any) {
      lastError = error;
      
      // 简单的错误判断
      const errorMsg = error.toString().toLowerCase();
      const isQuota = errorMsg.includes('429') || errorMsg.includes('quota') || errorMsg.includes('resource exhausted');
      const isNetwork = errorMsg.includes('fetch') || errorMsg.includes('network') || errorMsg.includes('400'); // 400通常是地理位置问题

      if (isNetwork) {
         // 网络错误（如400地理位置）通常重试没用，直接抛出
         console.error("Network/Location Error:", error);
         throw new Error("Connection failed. If you are in a restricted region, please use a VPN.");
      }

      if (isQuota && attempt < maxRetries) {
        const delay = 1000 * (attempt + 1);
        console.warn(`[Gemini Client] Rate limit hit. Retrying in ${delay}ms...`);
        await wait(delay);
        continue;
      }
      
      break;
    }
  }

  console.error("Final AI Error:", lastError);
  throw new Error("Failed to generate prompts. Check console for details.");
};
