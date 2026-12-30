#!/bin/bash
# Usage: run.sh script.py  — runs a harness script under Xvfb + tauri-driver.
H=$(dirname "$0"); source $H/env.sh
cd $H
xvfb-run -a -s "-screen 0 2560x1600x24" bash -c "$HOME/.cargo/bin/tauri-driver --port 4444 >/tmp/tycho-linux-regression/driver.log 2>&1 & sleep 2; ${TYCHO_PYTHON:-/tmp/tycho-linux-regression/venv/bin/python} $*; rc=\$?; kill %1; exit \$rc"
