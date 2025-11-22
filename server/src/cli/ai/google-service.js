import { google } from "@ai-sdk/google";
import { streamText, generateObject } from "ai";
import { config } from "../../config/google.config.js";
import chalk from "chalk";

export class AIService {
  constructor() {
    if (!config.googleApiKey) {
      throw new Error("GOOGLE_API_KEY is not set in environment variables");
    }

    // ✅ FORCE STABLE V1 API (fixes all gemini model 404 errors)
    this.model = google(config.model || "gemini-1.5-flash", {
      apiKey: config.googleApiKey,
      apiVersion: "v1", // ← CRITICAL FIX
    });
  }

  /**
   * Send a message and get streaming response
   */
  async sendMessage(messages, onChunk, tools = undefined, onToolCall = null) {
    try {
      const streamConfig = {
        model: this.model,
        messages,
        temperature: config.temperature ?? 0.7,
        maxTokens: config.maxTokens ?? 1024,
      };

      if (tools && Object.keys(tools).length > 0) {
        streamConfig.tools = tools;
        streamConfig.maxSteps = 5;
        console.log(chalk.gray(`[DEBUG] Tools enabled: ${Object.keys(tools).join(", ")}`));
      }

      const result = streamText(streamConfig);

      let fullResponse = "";

      for await (const chunk of result.textStream) {
        fullResponse += chunk;
        onChunk?.(chunk);
      }

      const fullResult = await result;

      const toolCalls = [];
      const toolResults = [];

      if (Array.isArray(fullResult.steps)) {
        for (const step of fullResult.steps) {
          if (step.toolCalls?.length) {
            step.toolCalls.forEach(call => {
              toolCalls.push(call);
              onToolCall?.(call);
            });
          }

          if (step.toolResults?.length) {
            toolResults.push(...step.toolResults);
          }
        }
      }

      return {
        content: fullResponse,
        finishReason: fullResult.finishReason,
        usage: fullResult.usage,
        toolCalls,
        toolResults,
        steps: fullResult.steps,
      };
    } catch (error) {
      console.error(chalk.red("AI Service Error:"), error.message);
      throw error;
    }
  }

  /**
   * Non-streaming text response
   */
  async getMessage(messages, tools = undefined) {
    let fullResponse = "";
    const result = await this.sendMessage(messages, chunk => fullResponse += chunk, tools);
    return result.content;
  }

  /**
   * Structured JSON generation
   */
  async generateStructured(schema, prompt) {
    try {
      const result = await generateObject({
        model: this.model,
        schema,
        prompt,
      });
      return result.object;
    } catch (error) {
      console.error(chalk.red("AI Structured Generation Error:"), error.message);
      throw error;
    }
  }
}
