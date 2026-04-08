import { JSX } from "solid-js";

export function StatusBar(): JSX.Element {
  return (
    <footer class="status-bar">
      <div class="status-item">
        <span class="status-item-icon">◆</span>
        <span>Tycho MVP1</span>
      </div>
      <div class="status-item">
        <span class="material-symbols-outlined status-item-icon">folder</span>
        <span class="status-item-value">/workspace/tycho</span>
      </div>
      <div class="status-item">
        <span class="material-symbols-outlined status-item-icon">info</span>
        <span>Shell Foundation</span>
      </div>
    </footer>
  );
}
