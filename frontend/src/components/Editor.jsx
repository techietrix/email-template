import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import grapesjs from "grapesjs";
import grapesjsNewsletter from "grapesjs-preset-newsletter";
import "grapesjs/dist/css/grapes.min.css";
import "./Editor.css";

function Editor() {
  const editorRef = useRef(null);
  const gjsInstance = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { id: templateId } = useParams();

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [title, setTitle] = useState("");

  useEffect(() => {
    initEditor();
    return () => {
      if (gjsInstance.current) {
        gjsInstance.current.destroy();
      }
    };
  }, []);

  const initEditor = async () => {
    // Determine what HTML/CSS to load
    let htmlToLoad = "";
    let cssToLoad = "";

    if (location.state?.html) {
      // Coming from AI generate
      htmlToLoad = location.state.html;
      setTitle(location.state.prompt || "Untitled Template");
    } else if (templateId || location.state?.templateId) {
      // Editing existing template
      const tid = templateId || location.state.templateId;
      try {
        const res = await fetch(`/api/templates/${tid}`);
        const data = await res.json();
        if (data.success) {
          htmlToLoad = data.template.html_content;
          cssToLoad = data.template.css_content || "";
          setTitle(data.template.title);
        }
      } catch (err) {
        console.error("Failed to load template:", err);
      }
    }

    // Initialize GrapesJS
    const editor = grapesjs.init({
      container: editorRef.current,
      height: "100%",
      width: "auto",
      fromElement: false,
      plugins: [grapesjsNewsletter],
      pluginsOpts: {
        [grapesjsNewsletter]: {},
      },
      storageManager: false,
      assetManager: {
        upload: false, // We handle uploads manually
        uploadName: "image",
        autoAdd: false,
      },
      canvas: {
        styles: [
          "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap",
        ],
      },
    });

    // Load HTML and CSS content separately
    if (htmlToLoad) {
      editor.setComponents(htmlToLoad);
    }
    if (cssToLoad) {
      editor.setStyle(cssToLoad);
    }

    // ---------------------------------------------------
    // Custom: Dynamic Variables dropdown in RTE toolbar
    // ---------------------------------------------------
    editor.RichTextEditor.add("dynamic-variables", {
      icon: `<select class="gjs-field gjs-rte-vars-select" style="font-size:12px;padding:2px 4px;min-width:130px;">
              <option value="">⚡ Variables</option>
              <option value="{{customer_name}}">Customer Name</option>
              <option value="{{email}}">Email</option>
              <option value="{{company}}">Company</option>
              <option value="{{unsubscribe_link}}">Unsubscribe Link</option>
            </select>`,
      event: "none",
      result: () => {},
    });

    // Listen for RTE toolbar enable to wire up the select
    editor.on("rte:enable", () => {
      setTimeout(() => {
        const selects = document.querySelectorAll(".gjs-rte-vars-select");
        selects.forEach((sel) => {
          const newSel = sel.cloneNode(true);
          sel.parentNode.replaceChild(newSel, sel);

          newSel.addEventListener("change", (e) => {
            const val = e.target.value;
            if (val) {
              editor.RichTextEditor.run("insertHTML", val);
              e.target.value = "";
            }
          });
        });
      }, 100);
    });

    // ---------------------------------------------------
    // Custom: Intercept image uploads → Azure Blob
    // ---------------------------------------------------

    // Handle image component drop / double-click
    editor.on("component:add", (component) => {
      if (component.get("type") === "image") {
        const src = component.get("src") || component.getAttributes().src || "";
        if (src === "PLACEHOLDER" || src === "" || src.startsWith("data:")) {
          triggerImageUpload(editor, component);
        }
      }
    });

    // Also allow clicking on any image to replace it
    editor.on("component:selected", (component) => {
      if (component.get("type") === "image") {
        const src = component.get("src") || component.getAttributes().src || "";
        if (src === "PLACEHOLDER") {
          triggerImageUpload(editor, component);
        }
      }
    });

    // Custom upload handler for the asset manager
    const am = editor.AssetManager;
    editor.on("run:open-assets", () => {
      const uploadEl = document.querySelector(
        ".gjs-am-file-uploader input[type=file]"
      );
      if (uploadEl) {
        const newUpload = uploadEl.cloneNode(true);
        uploadEl.parentNode.replaceChild(newUpload, uploadEl);
        newUpload.addEventListener("change", async (e) => {
          const files = e.target.files;
          if (files.length === 0) return;

          for (const file of files) {
            try {
              const url = await uploadImageToAzure(file);
              am.add({ src: url, name: file.name });
            } catch (err) {
              console.error("Upload failed:", err);
            }
          }
          newUpload.value = "";
        });
      }
    });

    gjsInstance.current = editor;
  };

  const triggerImageUpload = (editor, component) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      try {
        // Show loading state
        component.set("src", "");
        component.addAttributes({ alt: "Uploading..." });

        const url = await uploadImageToAzure(file);

        // KEY FIX: Use component.set('src', url) to update the GrapesJS
        // model property. addAttributes alone does NOT update the internal
        // 'src' property that getHtml() reads for image components.
        component.set("src", url);
        component.addAttributes({ src: url, alt: file.name });

        // Force the view to re-render with the new src
        const view = component.view;
        if (view && view.el) {
          const imgEl = view.el.tagName === "IMG" ? view.el : view.el.querySelector("img");
          if (imgEl) {
            imgEl.src = url;
          }
        }

        // Also add to asset manager
        editor.AssetManager.add({ src: url, name: file.name });

        console.log("✅ Image uploaded and set:", url);
      } catch (err) {
        console.error("Image upload failed:", err);
        alert("Failed to upload image. Please try again.");
      }
    };
    input.click();
  };

  const uploadImageToAzure = async (file) => {
    const formData = new FormData();
    formData.append("image", file);

    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Upload failed");
    }

    return data.url;
  };

  const handleSave = async () => {
    if (!gjsInstance.current) return;

    const editor = gjsInstance.current;
    const html = editor.getHtml();
    const css = editor.getCss();

    // Extract variables from the HTML
    const varRegex = /\{\{(\w+)\}\}/g;
    const vars = new Set();
    let match;
    while ((match = varRegex.exec(html)) !== null) {
      vars.add(match[1]);
    }

    const saveTitle = title || "Untitled Template";
    setSaving(true);
    setSaveMessage("");

    try {
      const isUpdate = templateId || location.state?.templateId;
      const method = isUpdate ? "PUT" : "POST";
      const endpoint = isUpdate
        ? `/api/templates/${templateId || location.state.templateId}`
        : "/api/templates";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: saveTitle,
          html_content: html,
          css_content: css,
          required_variables: Array.from(vars),
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSaveMessage("✅ Saved successfully!");
        // If this was a new template, update the URL so further saves are PUT
        if (!isUpdate && data.template?._id) {
          window.history.replaceState(null, "", `/editor/${data.template._id}`);
        }
        setTimeout(() => setSaveMessage(""), 3000);
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      console.error("Save error:", err);
      setSaveMessage("❌ Failed to save");
      setTimeout(() => setSaveMessage(""), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="editor-page">
      {/* Top Bar */}
      <div className="editor-topbar">
        <div className="topbar-left">
          <button className="topbar-back" onClick={() => navigate("/")}>
            ← Back
          </button>
          <div className="topbar-divider"></div>
          <input
            type="text"
            className="topbar-title-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Template title..."
          />
        </div>
        <div className="topbar-right">
          {saveMessage && (
            <span className="save-message">{saveMessage}</span>
          )}
          <button
            className="topbar-save"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? "Saving..." : "💾 Save Template"}
          </button>
        </div>
      </div>

      {/* GrapesJS Editor */}
      <div className="editor-container" ref={editorRef}></div>
    </div>
  );
}

export default Editor;
