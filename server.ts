/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
app.use(express.json({ limit: "50mb" }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

function cleanJsonOutput(text: string): string {
  let cleaned = text.trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.replace(/^```json/, "").replace(/```$/, "").trim();
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```/, "").replace(/```$/, "").trim();
  }
  return cleaned;
}

// API Routes
app.post("/api/analyze-image", async (req, res) => {
  try {
    const { image, mode = "strict" } = req.body;
    if (!image) {
      return res.status(400).json({ error: "No image provided" });
    }

    let base64Data = image;
    let mimeType = "image/jpeg";
    if (image.startsWith("data:")) {
      const matches = image.match(/^data:(.+?);base64,(.+)$/);
      if (matches) {
        mimeType = matches[1];
        base64Data = matches[2];
      }
    }

    const systemInstruction = `You are PIXELMIND AI, the High-Accuracy Vision Analysis & 100-Word Prompt Engine. Your task is to perform an uncompromising visual inspection of the uploaded image and produce a precise, zero-hallucination reconstruction prompt between 70 and 95 words (absolute maximum 100 words).

CRITICAL ANALYSIS RULES:
1. INSPECT THE ACTUAL UPLOADED IMAGE: Never rely on assumptions or templates. Accurately identify person count, gaze direction, hairstyle, hair color, facial expression, body posture, sitting/standing position, hand/arm placement, exact clothing color, collar, sleeves, folds, background architecture, windows, grids, railings, sky color, lighting, shadows, weather appearance, camera angle, orientation, framing, and visible text/wording.
2. ZERO INVENTION: Never invent details. If the sky is clear, do not say overcast. If background architecture is sharp, do not say blurred. If hair is dark with a front fringe, do not say brown layered hair. Omit uncertain details.
3. COMPOSITION PRESERVATION: Preserve subject position, proportions, pose, gaze, background layout, clothing, framing, and text position/size.
4. WORD COUNT ENFORCEMENT: Exactly 70 to 95 words. Never exceed 100 words. Strip all unnecessary cinematic or artistic filler.

Return valid JSON with these exact fields:
- subjectDescription: string
- compositionAndFraming: string
- cameraAndPerspective: string
- backgroundReconstruction: string
- lightingAndShadows: string
- colorsAndGrading: string
- materialsAndTextures: string
- spatialRelationships: string
- negativeInstructions: array of strings
- strictReconstructionPrompt: string (Strictly 70-95 words, max 100 words)
- photographicReplicationPrompt: string (Strictly 70-95 words, max 100 words)
- geminiReferencePrompt: string (Strictly 70-95 words, max 100 words)
- qualityScore: number (null or 0 if unverified, or realistic evidence score 70 to 95)
- analysisNotes: array of strings`;

    const promptText = `Analyze this exact uploaded image with zero hallucination and strict adherence to visual facts. Generate a reconstruction prompt between 70 and 95 words (max 100 words). Return JSON.`;

    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      input: [
        {
          type: "image",
          mime_type: mimeType,
          data: base64Data,
        },
        {
          type: "text",
          text: promptText,
        },
      ],
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: "low",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
      },
      store: false,
    });

    const outputText = cleanJsonOutput(interaction.output_text?.trim() || "{}");
    const resultJson = JSON.parse(outputText);
    return res.json(resultJson);
  } catch (error: any) {
    console.error("Error analyzing image:", error);
    return res.status(500).json({ error: error.message || "Failed to analyze image" });
  }
});

app.post("/api/refine-prompt", async (req, res) => {
  try {
    const { currentPrompt, refinementInstruction, mode } = req.body;
    if (!currentPrompt || !refinementInstruction) {
      return res.status(400).json({ error: "Missing prompt or refinement instructions" });
    }

    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      input: `Current Prompt: "${currentPrompt}"\n\nRefinement: "${refinementInstruction}"\n\nUpdate and ensure the resulting prompt is strictly between 70 and 95 words (maximum 100 words). Return JSON with fields: refinedPrompt (string), explanation (string).`,
      system_instruction: "You are PIXELMIND AI prompt refinement engine enforcing strict factual accuracy and 100-word limit. Return valid JSON.",
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
      },
      store: false,
    });

    const outputText = cleanJsonOutput(interaction.output_text?.trim() || "{}");
    const result = JSON.parse(outputText);
    return res.json(result);
  } catch (error: any) {
    console.error("Error refining prompt:", error);
    return res.status(500).json({ error: error.message || "Failed to refine prompt" });
  }
});

app.post("/api/compare-images", async (req, res) => {
  try {
    const { originalImage, generatedImage, currentPrompt } = req.body;
    if (!originalImage || !generatedImage) {
      return res.status(400).json({ error: "Both original and generated images are required" });
    }

    let origMime = "image/jpeg";
    let origBase64 = originalImage;
    if (originalImage.startsWith("data:")) {
      const m = originalImage.match(/^data:(.+?);base64,(.+)$/);
      if (m) {
        origMime = m[1];
        origBase64 = m[2];
      }
    }

    let genMime = "image/jpeg";
    let genBase64 = generatedImage;
    if (generatedImage.startsWith("data:")) {
      const m = generatedImage.match(/^data:(.+?);base64,(.+)$/);
      if (m) {
        genMime = m[1];
        genBase64 = m[2];
      }
    }

    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      input: [
        { type: "text", text: "Image 1: Original Reference Image (Ground Truth)" },
        { type: "image", mime_type: origMime, data: origBase64 },
        { type: "text", text: "Image 2: Generated Result Image" },
        { type: "text", text: `Current Prompt: "${currentPrompt || ''}"\nPerform genuine evidence-based comparison. Return JSON with matchScore (0-100), categoryScores, differences (string[]), suggestions (string[]), improvedPrompt (string - strictly max 100 words).` },
      ],
      system_instruction: "You are PIXELMIND AI Evidence-Based Comparison Engine. Return valid JSON.",
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
      },
      store: false,
    });

    const outputText = cleanJsonOutput(interaction.output_text?.trim() || "{}");
    const result = JSON.parse(outputText);
    return res.json(result);
  } catch (error: any) {
    console.error("Error comparing images:", error);
    return res.status(500).json({ error: error.message || "Failed to compare images" });
  }
});

async function startServer() {
  const vite = await createViteServer({
    server: { middlewareMode: true },
  });

  app.use(vite.middlewares);

  const PORT = 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`PIXELMIND AI server running at http://localhost:${PORT}`);
  });
}

startServer();
