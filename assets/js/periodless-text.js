(() => {
  "use strict";

  const clean = value => value.replace(/\./g, "");
  const ignored = "SCRIPT,STYLE,NOSCRIPT,CODE,PRE";
  const textAttributes = ["aria-label", "title", "placeholder", "alt"];
  const descriptionMeta = 'meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]';

  function cleanNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.parentElement || node.parentElement.closest(ignored)) return;
      const next = clean(node.nodeValue || "");
      if (next !== node.nodeValue) node.nodeValue = next;
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_NODE) return;
    if (node.nodeType === Node.ELEMENT_NODE && node.matches(ignored)) return;

    if (node.nodeType === Node.ELEMENT_NODE) {
      for (const attribute of textAttributes) {
        if (!node.hasAttribute(attribute)) continue;
        const value = node.getAttribute(attribute);
        const next = clean(value);
        if (next !== value) node.setAttribute(attribute, next);
      }

      if (node.matches(descriptionMeta) && node.hasAttribute("content")) {
        const value = node.getAttribute("content");
        const next = clean(value);
        if (next !== value) node.setAttribute("content", next);
      }
    }

    for (const child of node.childNodes) cleanNode(child);
  }

  cleanNode(document.documentElement);

  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "characterData") {
        cleanNode(record.target);
      } else if (record.type === "attributes") {
        cleanNode(record.target);
      } else {
        record.addedNodes.forEach(cleanNode);
      }
    }
  });

  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["aria-label", "title", "placeholder", "alt", "content"]
  });
})();