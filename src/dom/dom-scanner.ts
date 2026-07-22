const EXCLUDED_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "NOSCRIPT", "SELECT"]);

// Elements whose subtree we never want to touch: code editors (Monaco, Ace),
// and anything the extension itself injected.
const EXCLUDED_ANCESTOR_SELECTOR = [
  ".monaco-editor",
  ".ace_editor",
  ".ttz-token",
  ".ttz-tooltip",
  "[contenteditable='true']",
  "[contenteditable='']",
].join(", ");

/**
 * Finds every "convertible" text node under a root using a TreeWalker, which
 * is dramatically faster than a recursive walk for pages with large DOMs
 * (requirement: must not choke on pages with thousands of timestamps).
 */
export class DomScanner {
  static findTextNodes(root: Node): Text[] {
    const nodes: Text[] = [];

    // A lone text node (e.g. one MutationObserver reports directly) has no
    // children to walk; handle it as a one-item result.
    if (root.nodeType === Node.TEXT_NODE) {
      return DomScanner.shouldAccept(root as Text) === NodeFilter.FILTER_ACCEPT ? [root as Text] : [];
    }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => DomScanner.shouldAccept(node as Text),
    });

    let current = walker.nextNode();
    while (current) {
      nodes.push(current as Text);
      current = walker.nextNode();
    }
    return nodes;
  }

  private static shouldAccept(node: Text): number {
    const text = node.nodeValue;
    if (!text || !text.trim()) {
      return NodeFilter.FILTER_REJECT;
    }

    const parent = node.parentElement;
    if (!parent) {
      return NodeFilter.FILTER_REJECT;
    }

    if (EXCLUDED_TAGS.has(parent.tagName)) {
      return NodeFilter.FILTER_REJECT;
    }

    if (parent.isContentEditable) {
      return NodeFilter.FILTER_REJECT;
    }

    if (parent.closest(EXCLUDED_ANCESTOR_SELECTOR)) {
      return NodeFilter.FILTER_REJECT;
    }

    return NodeFilter.FILTER_ACCEPT;
  }
}
