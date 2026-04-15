const express = require("express");
const OpenAI = require("openai");

const router = express.Router();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const SYSTEM_PROMPT = `You are an expert email template designer. When given a description, you generate a complete, professional, email-safe HTML template.

RULES:
1. Return ONLY the raw HTML — no markdown fences, no explanation, no commentary.
2. Use inline styles on every element (email clients ignore <style> blocks).
3. Use <table> based layouts for maximum email client compatibility.
4. Use role="presentation" on layout tables.
5. Include at least one <img> tag with src="PLACEHOLDER" so the user can replace it with their own image.
6. Include the variable {{customer_name}} at least once (e.g. "Hi {{customer_name}},").
7. Use a 600px max-width centered layout.
8. Include a CTA (call-to-action) button styled with inline CSS.
9. Include a footer with unsubscribe and view-in-browser links.
10. Use web-safe fonts (Arial, Helvetica, sans-serif).
11. Make the design visually appealing with appropriate colors matching the campaign theme.
12. The HTML must start with <!DOCTYPE html> and include proper <html>, <head>, <body> tags.`;

/**
 * POST /api/generate
 * Uses OpenAI GPT-5.4-mini to generate an email template from a prompt.
 * Body: { prompt: string }
 */
router.post("/", async (req, res) => {
  try {
    const { prompt } = req.body;

    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    console.log(`🤖 Generating template with OpenAI for: "${prompt}"`);

    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `Create an email template for: ${prompt.trim()}`,
        },
      ],
      temperature: 0.7,
      max_completion_tokens: 40960,
    });

    let html = completion.choices[0]?.message?.content || "";

    // Strip markdown code fences if the model wraps the output
    html = html.replace(/^```html?\s*/i, "").replace(/\s*```$/i, "").trim();

    // Extract variables from the generated HTML
    const varRegex = /\{\{(\w+)\}\}/g;
    const vars = new Set();
    let match;
    while ((match = varRegex.exec(html)) !== null) {
      vars.add(match[1]);
    }

    console.log(
      `✅ Template generated (${html.length} chars, ${vars.size} variables)`
    );

    res.json({
      success: true,
      prompt,
      html,
      required_variables: Array.from(vars),
    });
  } catch (error) {
    console.error("Generate error:", error);

    // Differentiate OpenAI errors
    if (error.status === 401) {
      return res.status(500).json({ error: "Invalid OpenAI API key" });
    }
    if (error.status === 429) {
      return res.status(429).json({ error: "Rate limit exceeded, try again" });
    }

    res.status(500).json({
      error: error.message || "Failed to generate template",
    });
  }
});

module.exports = router;
