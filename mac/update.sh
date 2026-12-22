#!/bin/bash
# Atualiza o código do repositório e recompila o app de Mac só quando houve mudança.
# Saída: SEM_MUDANCA ou ATUALIZADO. Usado pelo próprio app (menu "Atualizar app" e ao abrir).
set -e
cd "$(dirname "$0")"
REPO="$(cd .. && pwd)"
git -C "$REPO" pull --ff-only -q || true
# Carimbo = hash da pasta mac/ no momento da última compilação. Assim recompila também quando o código já foi
# trazido por outro caminho (ex.: o Claude sincronizou a pasta), e não recompila à toa quando só o site mudou.
atual=$(git -C "$REPO" rev-parse HEAD:mac)
carimbo=$(cat .build/built-mac 2>/dev/null || true)
if [ "$atual" = "$carimbo" ] && [ -x .build/release/TempoMac ]; then
  if [ ! -d "$HOME/Applications/Tempo.app" ]; then bash ./make-app.sh >/dev/null; fi
  echo "SEM_MUDANCA"; exit 0
fi
# O resultado da compilação fica em .build/ultima-compilacao.log (o app só avisa que falhou; o motivo está aí).
if ! swift build -c release -q > .build/ultima-compilacao.log 2>&1; then cat .build/ultima-compilacao.log; echo "ERRO_COMPILACAO"; exit 1; fi
bash ./make-app.sh >/dev/null
echo "$atual" > .build/built-mac
echo "ATUALIZADO"
