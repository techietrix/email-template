const mongoose = require("mongoose");

const templateSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    html_content: {
      type: String,
      required: true,
    },
    css_content: {
      type: String,
      default: "",
    },
    email_ready_html: {
      type: String,
      default: "",
    },
    required_variables: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Template", templateSchema);
