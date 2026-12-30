# Source to start tauri-driver under Xvfb with an isolated Tycho profile.
export TYCHO_PROFILE=/tmp/tycho-linux-regression/profile
export FIXTURE=/tmp/tycho-linux-regression/fixture
mkdir -p $TYCHO_PROFILE/{config,data,cache} $FIXTURE
export XDG_CONFIG_HOME=$TYCHO_PROFILE/config XDG_DATA_HOME=$TYCHO_PROFILE/data XDG_CACHE_HOME=$TYCHO_PROFILE/cache
export PYTHONDONTWRITEBYTECODE=1 GDK_BACKEND=x11 GDK_SCALE=1 WAYLAND_DISPLAY= WEBKIT_DISABLE_COMPOSITING_MODE=1
