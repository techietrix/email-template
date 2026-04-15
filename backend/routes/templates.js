const express = require("express");
const juice = require("juice");
const Template = require("../models/Template");

const router = express.Router();

/**
 * Combine HTML + CSS and inline all styles for email compatibility.
 * Returns HTML with all CSS applied as inline style attributes.
 */
function inlineCSS(html, css) {
  if (!css) return html;
  const combined = `<style>${css}</style>${html}`;
  return juice(combined, {
    removeStyleTags: true,
    preserveMediaQueries: true,
    preserveFontFaces: true,
    preserveImportant: true,
  });
}

/**
 * GET /api/templates
 * List all saved templates, newest first.
 */
router.get("/", async (req, res) => {
  try {
    const templates = await Template.find()
      .sort({ createdAt: -1 })
      .select("title required_variables createdAt updatedAt");

    res.json({ success: true, templates });
  } catch (error) {
    console.error("List templates error:", error);
    res.status(500).json({ error: "Failed to fetch templates" });
  }
});

/**
 * GET /api/templates/:id
 * Get a single template by ID.
 */
router.get("/:id", async (req, res) => {
  try {
    const template = await Template.findById(req.params.id);
    if (!template) {
      return res.status(404).json({ error: "Template not found" });
    }
    res.json({ success: true, template });
  } catch (error) {
    console.error("Get template error:", error);
    res.status(500).json({ error: "Failed to fetch template" });
  }
});

/**
 * POST /api/templates
 * Save a new template.
 * Body: { title, html_content, css_content, required_variables }
 */
router.post("/", async (req, res) => {
  try {
    const { title, html_content, css_content, required_variables } = req.body;

    if (!title || !html_content) {
      return res
        .status(400)
        .json({ error: "title and html_content are required" });
    }

    // Generate email-ready HTML with all CSS inlined
    const email_ready_html = inlineCSS(html_content, css_content);

    const template = await Template.create({
      title,
      html_content,
      css_content: css_content || "",
      email_ready_html,
      required_variables: required_variables || [],
    });

    res.status(201).json({ success: true, template });
  } catch (error) {
    console.error("Save template error:", error);
    res.status(500).json({ error: "Failed to save template" });
  }
});

/**
 * PUT /api/templates/:id
 * Update an existing template.
 */
router.put("/:id", async (req, res) => {
  try {
    const { title, html_content, css_content, required_variables } = req.body;

    // Generate email-ready HTML with all CSS inlined
    const email_ready_html = inlineCSS(html_content, css_content);

    const template = await Template.findByIdAndUpdate(
      req.params.id,
      { title, html_content, css_content, email_ready_html, required_variables },
      { new: true, runValidators: true }
    );

    if (!template) {
      return res.status(404).json({ error: "Template not found" });
    }

    res.json({ success: true, template });
  } catch (error) {
    console.error("Update template error:", error);
    res.status(500).json({ error: "Failed to update template" });
  }
});

/**
 * DELETE /api/templates/:id
 * Delete a template.
 */
router.delete("/:id", async (req, res) => {
  try {
    const template = await Template.findByIdAndDelete(req.params.id);
    if (!template) {
      return res.status(404).json({ error: "Template not found" });
    }
    res.json({ success: true, message: "Template deleted" });
  } catch (error) {
    console.error("Delete template error:", error);
    res.status(500).json({ error: "Failed to delete template" });
  }
});

module.exports = router;
