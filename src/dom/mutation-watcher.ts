import { debounce } from "@/utils/debounce";

/**
 * Watches for newly added DOM nodes and reports them in debounced batches.
 * We deliberately only look at `addedNodes` (never re-scan the whole page),
 * satisfying the "avoid rescanning entire DOM" performance requirement.
 */
export class MutationWatcher {
  private readonly observer: MutationObserver;
  private pending: Node[] = [];
  private readonly flush: () => void;

  constructor(onNewNodes: (nodes: Node[]) => void, debounceMs = 250) {
    this.flush = debounce(() => {
      if (this.pending.length === 0) {
        return;
      }
      const nodes = this.pending;
      this.pending = [];
      onNewNodes(nodes);
    }, debounceMs);

    this.observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach((node) => this.pending.push(node));
      }
      if (this.pending.length > 0) {
        this.flush();
      }
    });
  }

  observe(root: Node = document.body): void {
    this.observer.observe(root, { childList: true, subtree: true });
  }

  disconnect(): void {
    this.observer.disconnect();
    this.pending = [];
  }
}
