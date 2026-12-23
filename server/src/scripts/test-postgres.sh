#!/bin/sh
# Runs every server test against a real, throwaway Postgres server (needs `initdb` and
# `pg_ctl` installed). It lives in a temporary folder and is removed afterwards; no
# other database on this computer is touched.
set -e
export LC_ALL=C
dir=$(mktemp -d "${TMPDIR:-/tmp}/freshbite-pg.XXXXXX")
port=${PORT:-54329}
trap 'pg_ctl -D "$dir/data" -m immediate stop >/dev/null 2>&1; rm -rf "$dir"' EXIT INT TERM
initdb -D "$dir/data" -U postgres -A trust >/dev/null
pg_ctl -D "$dir/data" -l "$dir/log" -w -o "-p $port -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" start >/dev/null || { cat "$dir/log"; exit 1; }
TEST_DATABASE_URL="postgres://postgres@127.0.0.1:$port/postgres" npx vitest run
