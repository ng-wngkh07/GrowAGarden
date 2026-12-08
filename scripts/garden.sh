#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

export PATH="/opt/homebrew/bin:$PATH"

CMD="${1:-status}"
HOST="${CLOUD_GARDEN_HOST:-127.0.0.1}"
PORT="${CLOUD_GARDEN_PORT:-4319}"
DATA_DIR="${CLOUD_GARDEN_DATA_DIR:-$PROJECT_DIR/data}"
DB_PATH="${CLOUD_GARDEN_DB_PATH:-$DATA_DIR/cloud-garden.db}"
EVIDENCE_DIR="${CLOUD_GARDEN_EVIDENCE_DIR:-$PROJECT_DIR/evidence}"
RUN_DIR="$DATA_DIR/run"
LOG_DIR="$DATA_DIR/logs"
PID_FILE="$RUN_DIR/cloud_garden_${PORT}.pid"
LOCK_DIR="$RUN_DIR/cloud_garden_${PORT}.lock"
LOG_FILE="$LOG_DIR/next_${PORT}.log"

if [[ "$HOST" != "127.0.0.1" && "$HOST" != "localhost" && "$HOST" != "::1" ]]; then
  echo "Refusing to bind non-loopback host: $HOST" >&2
  exit 1
fi

URL_HOST="$HOST"
if [[ "$URL_HOST" == "::1" ]]; then
  URL_HOST="[::1]"
elif [[ "$URL_HOST" == "localhost" ]]; then
  URL_HOST="127.0.0.1"
fi
BASE_URL="http://${URL_HOST}:${PORT}"

resolve_node_bin() {
  if [[ -x "/opt/homebrew/bin/node" ]]; then
    echo "/opt/homebrew/bin/node"
  else
    command -v node
  fi
}

ensure_dirs() {
  mkdir -p "$RUN_DIR" "$LOG_DIR" "$DATA_DIR" "$EVIDENCE_DIR"
}

ensure_build() {
  if [[ ! -f "$PROJECT_DIR/.next/BUILD_ID" || ! -x "$PROJECT_DIR/tools/evidence-ocr/evidence-ocr" ]]; then
    echo "Building Cloud Garden production bundle and Apple Vision OCR..."
    npm run build
  fi
}

release_lock() {
  if [[ -d "$LOCK_DIR" ]]; then
    local holder
    holder="$(cat "$LOCK_DIR/pid" 2>/dev/null || true)"
    if [[ -z "$holder" || "$holder" == "$$" ]]; then
      rm -rf "$LOCK_DIR"
    fi
  fi
}

acquire_lock() {
  ensure_dirs
  local waited=0
  while ! mkdir "$LOCK_DIR" 2>/dev/null; do
    if [[ -f "$LOCK_DIR/pid" ]]; then
      local holder
      holder="$(cat "$LOCK_DIR/pid" 2>/dev/null || true)"
      if [[ "$holder" == "$$" ]]; then
        return 0
      fi
      if [[ -n "$holder" ]] && ! kill -0 "$holder" 2>/dev/null; then
        rm -rf "$LOCK_DIR"
        continue
      fi
    fi
    waited=$((waited + 1))
    if [[ "$waited" -ge 50 ]]; then
      echo "ERROR: Timed out waiting for lock $LOCK_DIR" >&2
      exit 1
    fi
    sleep 0.1
  done
  echo "$$" > "$LOCK_DIR/pid"
  trap 'release_lock' EXIT
}

listener_pids() {
  lsof -nP -iTCP:"$PORT" -sTCP:LISTEN -t 2>/dev/null || true
}

probe_health_json() {
  python3 - "$BASE_URL" "$PROJECT_DIR" "$PORT" "$DB_PATH" "$EVIDENCE_DIR" <<'PY'
import json, os, sys, urllib.request

base_url, expected_root, expected_port, expected_db, expected_ev = sys.argv[1:6]
try:
    with urllib.request.urlopen(f"{base_url}/api/health", timeout=2.5) as resp:
        data = json.loads(resp.read().decode("utf-8"))
except Exception as exc:
    print(json.dumps({"reachable": False, "error": str(exc)}))
    sys.exit(1)

def _same_path(a, b):
    if not a or not b:
        return False
    return os.path.realpath(str(a)) == os.path.realpath(str(b))

matches = (
    data.get("status") == "ok"
    and data.get("app") == "cloud-garden"
    and _same_path(data.get("project_root"), expected_root)
    and _same_path(data.get("db_path"), expected_db)
    and _same_path(data.get("evidence_dir"), expected_ev)
    and str(data.get("port")) == str(expected_port)
)
print(json.dumps({"reachable": True, "matches": matches, "health": data}, ensure_ascii=False))
sys.exit(0 if matches else 2)
PY
}

is_project_server_pid() {
  local pid="$1"
  local cmdline
  cmdline="$(ps -p "$pid" -o command= 2>/dev/null || true)"
  [[ "$cmdline" == *"next-server"* || "$cmdline" == *"next"* || "$cmdline" == *"node"* ]] || return 1
  if [[ "$cmdline" == *"$PROJECT_DIR"* ]]; then
    return 0
  fi
  local cwd_line
  cwd_line="$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -n 1 || true)"
  [[ "$cwd_line" == "$PROJECT_DIR" ]]
}

EXISTING_HEALTH_OUT=""

check_port_owner_or_adopt() {
  local pids
  pids="$(listener_pids)"
  if [[ -z "$pids" ]]; then
    return 1
  fi

  local rc=0
  EXISTING_HEALTH_OUT="$(probe_health_json)" || rc=$?
  if [[ "$rc" -eq 0 ]]; then
    local first_pid
    first_pid="$(echo "$pids" | head -n 1)"
    echo "$first_pid" > "$PID_FILE"
    return 0
  fi

  echo "ERROR: Port $PORT is already occupied by a different instance or non-matching process!" >&2
  lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >&2 || true
  echo "Health check output: $EXISTING_HEALTH_OUT" >&2
  exit 3
}

start_server() {
  acquire_lock
  ensure_build

  local adopt_rc=0
  check_port_owner_or_adopt || adopt_rc=$?
  if [[ "$adopt_rc" -eq 0 ]]; then
    local pid
    pid="$(cat "$PID_FILE" 2>/dev/null || listener_pids | head -n 1)"
    echo "Cloud Garden is ALREADY RUNNING (verified): PID=$pid URL=$BASE_URL"
    echo "$EXISTING_HEALTH_OUT"
    return 0
  elif [[ "$adopt_rc" -ne 1 ]]; then
    exit "$adopt_rc"
  fi

  rm -f "$PID_FILE"

  local node_bin
  node_bin="$(resolve_node_bin)"

  local spawned_pid
  spawned_pid="$(
    python3 - "$PROJECT_DIR" "$node_bin" "$HOST" "$PORT" "$DB_PATH" "$EVIDENCE_DIR" "$LOG_FILE" <<'PY'
import os, subprocess, sys
from pathlib import Path

project_dir, node_bin, host, port, db_path, evidence_dir, log_file = sys.argv[1:8]

env = os.environ.copy()
for k in list(env.keys()):
    if k.startswith("ANTIGRAVITY_") or k.startswith("AGY_"):
        env.pop(k, None)

path_parts = [p for p in env.get("PATH", "").split(os.pathsep) if p and "agy-plugin-cli-" not in p]
if "/opt/homebrew/bin" not in path_parts:
    path_parts.insert(0, "/opt/homebrew/bin")
env["PATH"] = os.pathsep.join(path_parts)
env["CLOUD_GARDEN_HOST"] = host
env["CLOUD_GARDEN_PORT"] = port
env["PORT"] = port
env["CLOUD_GARDEN_DB_PATH"] = db_path
env["CLOUD_GARDEN_EVIDENCE_DIR"] = evidence_dir
env["NODE_ENV"] = "production"

next_bin = str(Path(project_dir) / "node_modules" / "next" / "dist" / "bin" / "next")
with open(log_file, "ab") as logf, open(os.devnull, "rb") as devnull:
    proc = subprocess.Popen(
        [node_bin, next_bin, "start", "-H", host, "-p", port],
        cwd=project_dir,
        env=env,
        stdin=devnull,
        stdout=logf,
        stderr=subprocess.STDOUT,
        start_new_session=True,
        close_fds=True,
    )
print(proc.pid)
PY
  )"
  echo "$spawned_pid" > "$PID_FILE"

  local attempts=0
  while [[ "$attempts" -lt 40 ]]; do
    if ! kill -0 "$spawned_pid" 2>/dev/null; then
      echo "ERROR: Server process $spawned_pid exited prematurely. Last log lines:" >&2
      tail -n 30 "$LOG_FILE" >&2 || true
      rm -f "$PID_FILE"
      exit 1
    fi
    local health_out
    if health_out="$(probe_health_json 2>/dev/null)"; then
      local real_pid
      real_pid="$(listener_pids | head -n 1 || true)"
      if [[ -n "$real_pid" ]]; then
        echo "$real_pid" > "$PID_FILE"
      fi
      echo "Cloud Garden STARTED (verified): PID=${real_pid:-$spawned_pid} URL=$BASE_URL"
      echo "$health_out"
      return 0
    fi
    attempts=$((attempts + 1))
    sleep 0.25
  done

  echo "ERROR: Server $spawned_pid failed health verification at $BASE_URL/api/health" >&2
  kill -TERM "$spawned_pid" 2>/dev/null || true
  rm -f "$PID_FILE"
  tail -n 30 "$LOG_FILE" >&2 || true
  exit 1
}

stop_server() {
  acquire_lock
  local pids
  pids="$(listener_pids)"
  if [[ -z "$pids" ]]; then
    if [[ -f "$PID_FILE" ]]; then
      local file_pid
      file_pid="$(cat "$PID_FILE" 2>/dev/null || true)"
      if [[ -n "$file_pid" ]] && kill -0 "$file_pid" 2>/dev/null && is_project_server_pid "$file_pid"; then
        pids="$file_pid"
      fi
      rm -f "$PID_FILE"
    fi
    if [[ -z "$pids" ]]; then
      echo "Cloud Garden is ALREADY STOPPED on $BASE_URL"
      return 0
    fi
  fi

  local health_rc=0
  probe_health_json >/dev/null 2>&1 || health_rc=$?
  if [[ "$health_rc" -eq 2 ]]; then
    echo "ERROR: Port $PORT belongs to another project/process; refusing to stop it!" >&2
    lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >&2 || true
    exit 3
  fi

  local target_pid
  for target_pid in $pids; do
    if ! is_project_server_pid "$target_pid"; then
      echo "ERROR: Listener PID $target_pid is not this project's server; refusing to kill!" >&2
      ps -p "$target_pid" -o pid,ppid,command >&2 || true
      exit 3
    fi
    kill -TERM "$target_pid"
  done

  local waited=0
  while [[ -n "$(listener_pids)" && "$waited" -lt 40 ]]; do
    waited=$((waited + 1))
    sleep 0.15
  done

  if [[ -n "$(listener_pids)" ]]; then
    echo "ERROR: Server on port $PORT did not stop cleanly after SIGTERM" >&2
    exit 1
  fi
  rm -f "$PID_FILE"
  echo "Cloud Garden STOPPED on $BASE_URL"
}

status_server() {
  local pids
  pids="$(listener_pids)"
  if [[ -z "$pids" ]]; then
    echo "STATUS=STOPPED URL=$BASE_URL PROJECT=$PROJECT_DIR"
    return 1
  fi
  local health_out rc=0
  health_out="$(probe_health_json)" || rc=$?
  if [[ "$rc" -eq 0 ]]; then
    local first_pid
    first_pid="$(echo "$pids" | head -n 1)"
    echo "STATUS=RUNNING PID=$first_pid URL=$BASE_URL"
    echo "$health_out"
    return 0
  fi
  echo "STATUS=PORT_CONFLICT URL=$BASE_URL"
  echo "$health_out"
  return 3
}

case "$CMD" in
  start)
    start_server
    ;;
  stop)
    stop_server
    ;;
  restart)
    stop_server
    start_server
    ;;
  status)
    status_server
    ;;
  open)
    start_server
    if [[ "${CLOUD_GARDEN_NO_BROWSER:-0}" != "1" ]] && command -v open >/dev/null 2>&1; then
      open "$BASE_URL"
    fi
    echo "OPEN_URL=$BASE_URL"
    ;;
  fg|foreground)
    ensure_build
    fg_rc=0
    check_port_owner_or_adopt || fg_rc=$?
    if [[ "$fg_rc" -eq 0 ]]; then
      echo "Cloud Garden is already running on $BASE_URL; stop it first before foreground mode." >&2
      exit 3
    elif [[ "$fg_rc" -ne 1 ]]; then
      exit "$fg_rc"
    fi
    node_bin="$(resolve_node_bin)"
    exec "$node_bin" "$PROJECT_DIR/node_modules/next/dist/bin/next" start -H "$HOST" -p "$PORT"
    ;;
  *)
    echo "Usage: $0 {start|stop|restart|status|open|fg}" >&2
    exit 2
    ;;
esac
