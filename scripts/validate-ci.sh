#!/bin/bash

# GitLab CI/CD Pipeline Validation Script
# This script validates the pipeline configuration and local environment

set -e

echo "=========================================="
echo "GitLab CI/CD Pipeline Validation"
echo "=========================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

check_command() {
    if command -v "$1" &> /dev/null; then
        echo -e "${GREEN}✓${NC} $1 found"
        return 0
    else
        echo -e "${RED}✗${NC} $1 NOT found"
        return 1
    fi
}

# Check for required tools
echo "Checking required tools..."
echo ""

REQUIRED_TOOLS=("bun" "git" "tsc")
OPTIONAL_TOOLS=("docker" "semgrep")

MISSING_REQUIRED=0
for tool in "${REQUIRED_TOOLS[@]}"; do
    if ! check_command "$tool"; then
        MISSING_REQUIRED=1
    fi
done

echo ""
echo "Checking optional tools..."
for tool in "${OPTIONAL_TOOLS[@]}"; do
    check_command "$tool" || true
done

echo ""
echo "=========================================="
echo "Configuration Files"
echo "=========================================="
echo ""

# Check for CI/CD configuration files
if [ -f ".gitlab-ci.yml" ]; then
    echo -e "${GREEN}✓${NC} .gitlab-ci.yml found"
    echo "  Validating syntax..."
    
    # Try to parse yaml (basic check)
    if grep -q "^stages:" .gitlab-ci.yml; then
        echo -e "${GREEN}✓${NC} Contains 'stages' definition"
    fi
    
    if grep -q "build:linux" .gitlab-ci.yml; then
        echo -e "${GREEN}✓${NC} Contains Linux build job"
    fi
    
    if grep -q "build:windows" .gitlab-ci.yml; then
        echo -e "${GREEN}✓${NC} Contains Windows build job"
    fi
    
    if grep -q "scan" .gitlab-ci.yml; then
        echo -e "${GREEN}✓${NC} Contains scanning jobs"
    fi
else
    echo -e "${RED}✗${NC} .gitlab-ci.yml NOT found"
fi

echo ""

if [ -f ".semgrep.yml" ]; then
    echo -e "${GREEN}✓${NC} .semgrep.yml found"
else
    echo -e "${YELLOW}⚠${NC} .semgrep.yml NOT found (optional)"
fi

if [ -f ".gitignore" ]; then
    echo -e "${GREEN}✓${NC} .gitignore found"
    if grep -q "CI/CD & Security Scanning" .gitignore; then
        echo -e "${GREEN}✓${NC} Includes CI/CD scan entries"
    fi
else
    echo -e "${RED}✗${NC} .gitignore NOT found"
fi

echo ""
echo "=========================================="
echo "Build & Dependencies"
echo "=========================================="
echo ""

# Check package.json scripts
if [ -f "package.json" ]; then
    echo -e "${GREEN}✓${NC} package.json found"
    
    if grep -q '"build"' package.json; then
        echo -e "${GREEN}✓${NC} Contains 'build' script"
    fi
    
    if grep -q '"typecheck"' package.json; then
        echo -e "${GREEN}✓${NC} Contains 'typecheck' script"
    fi
    
    if grep -q '"dev"' package.json; then
        echo -e "${GREEN}✓${NC} Contains 'dev' script"
    fi
else
    echo -e "${RED}✗${NC} package.json NOT found"
fi

echo ""

# Check if dependencies are installed
if [ -d "node_modules" ]; then
    echo -e "${GREEN}✓${NC} node_modules directory exists"
    NODE_COUNT=$(find node_modules -maxdepth 1 -type d | wc -l)
    echo "  $((NODE_COUNT - 1)) packages installed"
else
    echo -e "${YELLOW}⚠${NC} node_modules not installed (run: bun install)"
fi

echo ""
echo "=========================================="
echo "Local Build Test"
echo "=========================================="
echo ""

if [ "$1" == "--build" ] || [ "$1" == "-b" ]; then
    echo "Running build test..."
    echo ""
    
    if bun install; then
        echo -e "${GREEN}✓${NC} Dependencies installed"
    else
        echo -e "${RED}✗${NC} Dependency installation failed"
        exit 1
    fi
    
    echo ""
    if bun run typecheck; then
        echo -e "${GREEN}✓${NC} TypeScript check passed"
    else
        echo -e "${RED}✗${NC} TypeScript check failed"
        exit 1
    fi
    
    echo ""
    if bun run build; then
        echo -e "${GREEN}✓${NC} Build succeeded"
        
        if [ -d "dist" ]; then
            echo "  Web assets: dist/"
        fi
        
        if [ -d "build" ]; then
            echo "  Build output: build/"
        fi
    else
        echo -e "${RED}✗${NC} Build failed"
        exit 1
    fi
else
    echo "Skipping build test. Run with --build or -b to test locally."
    echo ""
    echo "  bun run build  - Build for all platforms"
    echo "  bun run typecheck - Type checking"
    echo "  bun run dev - Development server"
fi

echo ""
echo "=========================================="
echo "Documentation"
echo "=========================================="
echo ""

DOC_FILES=("docs/CI_CD_PIPELINE.md" "docs/GITLAB_SETUP.md")

for doc in "${DOC_FILES[@]}"; do
    if [ -f "$doc" ]; then
        echo -e "${GREEN}✓${NC} $doc found"
    else
        echo -e "${YELLOW}⚠${NC} $doc NOT found"
    fi
done

echo ""

# Every ADR number must be unique. Duplicates silently break cross-references,
# because "see ADR-013" stops identifying a single decision record.
DOC_ERRORS=0

if [ -f "docs/DECISIONS.md" ]; then
    DUPLICATE_ADRS=$(grep -oE '^## (ADR-[0-9]+):' docs/DECISIONS.md \
        | sed -E 's/^## (ADR-[0-9]+):/\1/' \
        | sort | uniq -d || true)

    if [ -n "$DUPLICATE_ADRS" ]; then
        echo -e "${RED}✗${NC} docs/DECISIONS.md has duplicate ADR numbers:"
        echo "$DUPLICATE_ADRS" | sed 's/^/    /'
        echo "  Renumber the newer record and update every reference to it."
        DOC_ERRORS=1
    else
        echo -e "${GREEN}✓${NC} docs/DECISIONS.md ADR numbers are unique"
    fi
else
    echo -e "${RED}✗${NC} docs/DECISIONS.md NOT found"
    DOC_ERRORS=1
fi

echo ""
echo "=========================================="
echo "Icon Pipeline Integrity"
echo "=========================================="
echo ""

# Every icon in the app renders through the icon theme registry so that
# switching themes repaints every surface at once. The three patterns below are
# the ways that invariant has been broken before, and none of them fail
# typecheck or the build — they just leave a surface stranded on artwork that no
# theme controls.
#
# `packages/solid-tree` is excluded on purpose: it is a standalone published
# package with its own emoji defaults, and the app does not use them.
ICON_ERRORS=0

MATERIAL_HITS=$(grep -rInE 'material-symbols|Material Symbols' src 2>/dev/null || true)
if [ -n "$MATERIAL_HITS" ]; then
    echo -e "${RED}✗${NC} src/ still references the Material Symbols ligature font:"
    echo "$MATERIAL_HITS" | sed 's/^/    /'
    echo "  Use <ProductIcon> / <FileIcon> instead; the font was removed."
    ICON_ERRORS=1
else
    echo -e "${GREEN}✓${NC} No Material Symbols references in src/"
fi

SOLID_ICON_HITS=$(grep -rInE "from ['\"]solid-icons" src 2>/dev/null || true)
if [ -n "$SOLID_ICON_HITS" ]; then
    echo -e "${RED}✗${NC} src/ still imports from solid-icons:"
    echo "$SOLID_ICON_HITS" | sed 's/^/    /'
    echo "  That dependency was dropped; use <ProductIcon> instead."
    ICON_ERRORS=1
else
    echo -e "${GREEN}✓${NC} No solid-icons imports in src/"
fi

# Emoji used as iconography. Restricted to the pictograph and dingbat blocks so
# that prose punctuation (arrows, ellipses, box drawing) does not trip it.
EMOJI_HITS=$(grep -rInP '[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]' src 2>/dev/null || true)
if [ -n "$EMOJI_HITS" ]; then
    echo -e "${RED}✗${NC} src/ contains emoji glyphs used as icons:"
    echo "$EMOJI_HITS" | sed 's/^/    /'
    echo "  Route them through <FileIcon> / <ProductIcon> so themes control them."
    ICON_ERRORS=1
else
    echo -e "${GREEN}✓${NC} No emoji iconography in src/"
fi

# The generated subsets are committed artifacts. If a theme manifest gains an
# `iconify://` reference without a regeneration run, the icon silently resolves
# to nothing at runtime.
if [ -d "node_modules/@iconify-json" ]; then
    if bun run icons:generate > /dev/null 2>&1; then
        if [ -n "$(git status --porcelain src/mainview/iconThemes/generated 2>/dev/null)" ]; then
            echo -e "${RED}✗${NC} Generated icon subsets are stale"
            echo "  Run: bun run icons:generate, then commit the result."
            ICON_ERRORS=1
        else
            echo -e "${GREEN}✓${NC} Generated icon subsets are up to date"
        fi
    else
        echo -e "${RED}✗${NC} bun run icons:generate failed"
        echo "  A theme manifest references an icon that does not exist."
        ICON_ERRORS=1
    fi
else
    echo -e "${YELLOW}⚠${NC} @iconify-json not installed; skipping subset freshness check"
fi

echo ""
echo "=========================================="
echo "Validation Summary"
echo "=========================================="
echo ""

if [ $ICON_ERRORS -ne 0 ]; then
    echo -e "${RED}✗ Icon pipeline integrity checks failed${NC}"
    echo ""
    exit 1
fi

if [ $DOC_ERRORS -ne 0 ]; then
    echo -e "${RED}✗ Documentation integrity checks failed${NC}"
    echo ""
    exit 1
fi

if [ $MISSING_REQUIRED -eq 0 ]; then
    echo -e "${GREEN}✓ All required tools present${NC}"
    echo ""
    echo "Next steps:"
    echo "  1. Push your code to GitLab"
    echo "  2. Configure project settings (see docs/GITLAB_SETUP.md)"
    echo "  3. Enable SAST scanning in project settings"
    echo "  4. Monitor CI/CD → Pipelines"
    echo ""
else
    echo -e "${RED}✗ Missing required tools${NC}"
    echo ""
    echo "Install missing tools:"
    echo "  macOS:   brew install bun"
    echo "  Linux:   curl https://bun.sh | bash"
    echo "  Windows: npm install -g bun (or https://bun.sh)"
    echo ""
    exit 1
fi

echo "Validation complete!"
