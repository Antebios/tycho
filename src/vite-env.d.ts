/// <reference types="vite/client" />

declare const __TYCHO_BUILD_INFO__: Readonly<{
	version: string;
	commit: string;
	builtAt: string;
	target: string;
	profile: string;
}>;
