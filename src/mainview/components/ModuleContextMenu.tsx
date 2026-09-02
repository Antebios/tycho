import { JSX, Show, createSignal } from "solid-js";
import type { ModuleId, ModuleDock } from "../state/panelStore";
import { ProductIcon } from "./ProductIcon";

interface ContextMenuProps {
  moduleId: ModuleId;
  onMoveTo: (dock: ModuleDock) => void;
}

export function ModuleContextMenu(props: ContextMenuProps): JSX.Element {
  const [isOpen, setIsOpen] = createSignal(false);
  const [position, setPosition] = createSignal({ x: 0, y: 0 });

  const handleContextMenu = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setPosition({ x: event.clientX, y: event.clientY });
    setIsOpen(true);
  };

  const handleMenuClick = (dock: ModuleDock) => {
    props.onMoveTo(dock);
    setIsOpen(false);
  };

  const closeMenu = () => setIsOpen(false);

  return (
    <>
      <div onContextMenu={handleContextMenu} style="display: contents;" />
      <Show when={isOpen()}>
        <div
          class="context-menu-overlay"
          onClick={closeMenu}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div
            class="context-menu"
            style={{
              left: `${position().x}px`,
              top: `${position().y}px`,
            }}
          >
            <button
              class="context-menu-item"
              onClick={() => handleMenuClick("left")}
            >
              <span class="context-menu-icon">
                <ProductIcon icon="arrow-left" />
              </span>
              Move to Primary (Left)
            </button>
            <button
              class="context-menu-item"
              onClick={() => handleMenuClick("right")}
            >
              <span class="context-menu-icon">
                <ProductIcon icon="arrow-right" />
              </span>
              Move to Secondary (Right)
            </button>
            <button
              class="context-menu-item"
              onClick={() => handleMenuClick("bottom")}
            >
              <span class="context-menu-icon">
                <ProductIcon icon="arrow-down" />
              </span>
              Move to Bottom
            </button>
          </div>
        </div>
      </Show>
    </>
  );
}
