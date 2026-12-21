#!/usr/bin/env bash
# Backup harian database MySQL (hanya MEMBACA database lewat mysqldump).
# Skrip ini TIDAK pernah menjalankan DROP / DELETE / TRUNCATE / restore ke database.
# Satu-satunya penghapusan: berkas backup *.sql.gz milik skrip ini di BACKUP_DIR
# yang umurnya lebih dari RETENTION_DAYS (dan hanya bila backup hari ini sudah berhasil).
set -euo pipefail

DBS=(bisnis_korea db_sim katsm kandidat_db kuliahdikorea_db)
BACKUP_DIR="${BACKUP_DIR:-/var/backups/mysql-harian}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
MIN_FREE_PCT="${MIN_FREE_PCT:-10}"            # tolak backup bila sisa disk di bawah ini
CNF="${CNF:-/root/.backup-mysql.cnf}"         # berisi [client] user & password (chmod 600), dibuat manual
LOG="$BACKUP_DIR/backup.log"
STAMP="$(date +%F_%H%M)"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
log() { echo "[$(date '+%F %T')] $*" | tee -a "$LOG"; }

# Cegah dua backup berjalan bersamaan
exec 9>"$BACKUP_DIR/.lock"
flock -n 9 || { log "SKIP: backup lain masih berjalan"; exit 0; }

[ -r "$CNF" ] || { log "GAGAL: berkas kredensial $CNF tidak ada / tidak terbaca"; exit 1; }

free_pct=$(df --output=pcent "$BACKUP_DIR" | tail -1 | tr -dc '0-9')
free_pct=$((100 - free_pct))
if [ "$free_pct" -lt "$MIN_FREE_PCT" ]; then
  log "GAGAL: sisa disk ${free_pct}% < ${MIN_FREE_PCT}%, backup dibatalkan"
  exit 1
fi

fail=0
for db in "${DBS[@]}"; do
  out="$BACKUP_DIR/${db}_${STAMP}.sql.gz"
  tmp="$out.part"
  if mysqldump --defaults-extra-file="$CNF" --single-transaction --quick \
       --routines --triggers --events --no-tablespaces --set-gtid-purged=OFF "$db" \
       | gzip -9 > "$tmp" && gzip -t "$tmp"; then
    mv "$tmp" "$out"
    chmod 600 "$out"
    log "OK   $db -> $(basename "$out") ($(du -h "$out" | cut -f1))"
  else
    rm -f "$tmp"
    log "GAGAL $db"
    fail=1
  fi
done

# Rotasi: hanya berkas backup milik skrip ini, dan hanya bila semua backup hari ini berhasil
if [ "$fail" -eq 0 ]; then
  find "$BACKUP_DIR" -maxdepth 1 -type f -name '*_*.sql.gz' -mtime "+$RETENTION_DAYS" -print -delete \
    | sed 's/^/[rotasi] hapus backup lama: /' | tee -a "$LOG" || true
else
  log "Rotasi dilewati karena ada backup yang gagal"
fi

exit "$fail"
