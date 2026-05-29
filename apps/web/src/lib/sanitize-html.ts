import sanitize from "sanitize-html";

/**
 * Sanitize HTML output to prevent XSS attacks.
 * Allows common formatting tags but strips dangerous attributes
 * like event handlers and javascript: URIs.
 */
export function sanitizeHtml(html: string): string {
  return sanitize(html, {
    allowedTags: sanitize.defaults.allowedTags.concat([
      "img",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "span",
      "del",
      "ins",
      "u",
      "s",
      "sub",
      "sup",
      "br",
      "hr",
      "figure",
      "figcaption",
      "video",
      "source",
      "iframe",
      "details",
      "summary",
    ]),
    allowedAttributes: {
      ...sanitize.defaults.allowedAttributes,
      img: ["src", "alt", "title", "width", "height", "loading"],
      a: ["href", "target", "rel", "title"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan"],
      video: ["src", "controls", "width", "height"],
      source: ["src", "type"],
      iframe: ["src", "width", "height", "frameborder", "allowfullscreen"],
      span: ["class", "style"],
      "*": ["class", "id"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedIframeHostnames: ["www.youtube.com", "player.vimeo.com"],
  });
}
