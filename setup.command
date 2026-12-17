#!/bin/zsh
set -eu
cd "${0:A:h}"
[[ "$(uname -m)" == arm64 ]] || { echo 'This release requires Apple Silicon.'; exit 1; }
[[ -d '/Applications/Craft Agents.app' ]] || { echo 'Install Craft Agents 0.16.4 first.'; exit 1; }
[[ ! -e "$HOME/Applications/Craft Voice.app" ]] || { echo 'Craft Voice already exists. Keep your current installation or move it aside first.'; exit 1; }
grep -q '"version": "0.16.4"' '/Applications/Craft Agents.app/Contents/Resources/app/package.json' || { echo 'This adapter requires Craft Agents 0.16.4.'; exit 1; }
export PATH="$HOME/.local/bin:/opt/homebrew/bin:$PATH"
command -v uv >/dev/null || { echo 'Install uv from Astral first.'; exit 1; }
[[ -d .venv ]] || uv venv --python 3.11
uv pip install --no-cache -r requirements.lock
.venv/bin/python fetch_asr.py
.venv/bin/python fetch_qwen.py
.venv/bin/python install.py
echo 'Quit Craft Agents and open Craft Voice from your Applications folder. Keep this setup folder in place.'
