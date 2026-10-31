#!/bin/bash
# Runs every native harness script against the current release build with a fresh profile each.
H=$(cd "$(dirname "$0")" && pwd); R=/tmp/tycho-linux-regression
fresh() { rm -rf $R/profile $R/state; "$H/fixtures.sh" >/dev/null; }
for t in t01_first_run t02_ui t03_fs_refresh t04_thumbnails t05_tab_groups t06_marquee t07_devtoolbar t08_toolbar_release t09_lua t11_reduced_motion t13_settings_toolbar_editor; do
  fresh; "$H/run.sh" $t.py 2>&1 | grep -E "^(FAIL|==)"
done
fresh; PATH=$R/fakebin:$PATH FAKE_CODE=1 "$H/run.sh" t07_devtoolbar.py 2>&1 | grep -E "^(FAIL|==)"
fresh; mkdir -p $R/profile/config/gtk-3.0; printf "[Settings]\ngtk-enable-animations=0\n" > $R/profile/config/gtk-3.0/settings.ini; REDUCED=1 "$H/run.sh" t11_reduced_motion.py 2>&1 | grep -E "^(FAIL|==)"
fresh; mkdir -p $R/state/omarchy/current; cp -r /usr/share/omarchy/themes/matte-black $R/state/omarchy/current/theme; echo matte-black > $R/state/omarchy/current/theme.name
XDG_STATE_HOME=$R/state "$H/run.sh" t12_omarchy_live.py 2>&1 | grep -E "^(FAIL|==)"
(cd "$H" && PYTHONDONTWRITEBYTECODE=1 python3 t10_hyprland.py 2>&1 | grep -E "^(FAIL|==)")
