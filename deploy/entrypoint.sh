#!/bin/sh
set -eu
umask 077

# Railway mounts a fresh persistent volume as root. With RAILWAY_RUN_UID=0,
# prepare only our own directory, then drop privileges before starting Node.
if [ "$(id -u)" = 0 ]; then
  mkdir -p /data/postupish
  chown node:node /data/postupish
  chmod 700 /data/postupish
  exec su-exec node:node "$@"
fi

exec "$@"
