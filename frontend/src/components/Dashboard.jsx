import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AiPromptModal from "./AiPromptModal";
import "./Dashboard.css";

function Dashboard() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const res = await fetch("/api/templates");
      const data = await res.json();
      if (data.success) {
        setTemplates(data.templates);
      }
    } catch (err) {
      console.error("Failed to fetch templates:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerated = (html, prompt) => {
    setShowModal(false);
    navigate("/editor", { state: { html, prompt } });
  };

  const handleTemplateClick = (template) => {
    navigate(`/editor/${template._id}`, {
      state: { templateId: template._id },
    });
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="dashboard">
      {/* Header */}
      <header className="dashboard-header">
        <div className="header-content">
          <div className="header-left">
            <div className="logo">
              <span className="logo-icon">✉️</span>
              <h1>Email Template Builder</h1>
            </div>
            <p className="header-subtitle">
              Create beautiful email templates powered by AI
            </p>
          </div>
          <div className="header-stats">
            <div className="stat">
              <span className="stat-value">{templates.length}</span>
              <span className="stat-label">Templates</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="dashboard-main">
        {loading ? (
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Loading templates...</p>
          </div>
        ) : templates.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📧</div>
            <h2>No templates yet</h2>
            <p>Click the + button to generate your first AI-powered email template</p>
          </div>
        ) : (
          <div className="templates-grid">
            {templates.map((t) => (
              <div
                key={t._id}
                className="template-card"
                onClick={() => handleTemplateClick(t)}
              >
                <div className="card-header">
                  <div className="card-icon">📄</div>
                  <div className="card-actions">
                    <span className="card-badge">
                      {t.required_variables?.length || 0} vars
                    </span>
                  </div>
                </div>
                <h3 className="card-title">{t.title}</h3>
                <p className="card-date">{formatDate(t.createdAt)}</p>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* FAB */}
      <button
        className="fab"
        onClick={() => setShowModal(true)}
        title="Create new template"
      >
        <span>+</span>
      </button>

      {/* AI Modal */}
      {showModal && (
        <AiPromptModal
          onClose={() => setShowModal(false)}
          onGenerated={handleGenerated}
        />
      )}
    </div>
  );
}

export default Dashboard;
