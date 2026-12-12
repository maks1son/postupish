#!/usr/bin/env bash
set -euo pipefail

project_root="$(cd "$(dirname "$0")/.." && pwd)"
runtime_dir="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node"
cd "$project_root"

if ! command -v node >/dev/null 2>&1; then
  if [ -x "$runtime_dir/bin/node" ]; then
    export PATH="$runtime_dir/bin:$PATH"
  else
    printf '%s\n' 'Нужен Node.js 22.12+ или 24+. Установите Node.js с nodejs.org.' >&2
    exit 1
  fi
fi

project_command="${1:-dev}"
case "$project_command" in
  install|dev|build|build:pages|preview|test) ;;
  *) printf '%s\n' 'Использование: ./scripts/project.sh [install|dev|build|build:pages|preview|test]' >&2; exit 1 ;;
esac
shift "$(( $# > 0 ? 1 : 0 ))"

if [ -f "$runtime_dir/node_modules/pnpm/bin/pnpm.cjs" ]; then
  exec node "$runtime_dir/node_modules/pnpm/bin/pnpm.cjs" "$project_command" "$@"
elif command -v pnpm >/dev/null 2>&1; then
  exec pnpm "$project_command" "$@"
else
  printf '%s\n' 'Нужен pnpm. После установки запустите этот скрипт снова.' >&2
  exit 1
fi
