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
echo "=========================================="
echo "Validation Summary"
echo "=========================================="
echo ""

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
