# Dense Power User v2 Addendum

## Side-panel tab strip
The right-side utility pane now uses the same compact tab-strip language as Tycho’s directory tabs: low-contrast inactive tabs on the raised strip, with the active panel merged into the panel body and marked by an accent underline. `Preview` is the default visible panel, but the pattern is intentionally extensible so new modules such as `Properties`, `Git`, `Permissions`, `Related Files`, or future workspace-specific tools can be added as first-class tabs without changing the shell layout.

When the panel registry grows beyond the visible width, additional modules collapse behind a compact overflow-style `+N` tab. That keeps the side panel dense and predictable: the top strip remains the single discovery point for every panel type, while the content region below swaps between the selected module’s metadata, actions, or preview surface.

## Toolbar view mode and density controls
The toolbar keeps the breadcrumb/path row intact, then adds a second compact utility row directly beside existing sort and filter controls. The four-icon segmented switcher exposes the primary file presentation modes — List, Tree, Icon, and Grid — using the same low-noise chrome and accent active state as the rest of the dense shell. In this mockup, `List` is active to match the details-heavy center table.

The density selector sits immediately next to the view switcher as a three-way segmented text control: `Compact`, `Comfortable`, and `Spacious`. Because density affects scan rhythm across the table and side panel, it belongs in the same navigation/inspection band as sort and filter state rather than in a distant preferences menu; `Compact` is shown active as the default power-user baseline.
