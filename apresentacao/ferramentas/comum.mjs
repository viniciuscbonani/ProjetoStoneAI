import { chromium } from 'playwright-core';
// Usa o Chromium que o Playwright já baixou (~/.cache/ms-playwright); swiftshader dá WebGL sem GPU.
import { readdirSync } from 'node:fs';
const base = process.env.HOME + '/.cache/ms-playwright';
const pasta = readdirSync(base).filter(d => /^chromium-\d+$/.test(d)).sort().pop();
export const abrir = () => chromium.launch({ executablePath: `${base}/${pasta}/chrome-linux64/chrome`, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
