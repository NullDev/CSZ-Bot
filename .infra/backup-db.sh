#!/usr/bin/env sh
set -eu

TODAY=$(date +"%Y-%m-%d")

mkdir -p backups
TARGET_FILE=backups/$TODAY-backup.db

sqlite3 /home/csc/data/storage.db ".backup $TARGET_FILE"
zstd -19 --rm "$TARGET_FILE"

# Rotation: keep daily backups for 14 days, keep backups from the 1st of each month forever
# If we ever need weekly/yearly tiers, rotate-backups via uv is an option. It needs Python 3.12
# (its dependency `executor` imports `pipes`, removed in 3.13) and uvx is not on cron's PATH:
#   /root/.local/bin/uvx -q --python 3.12 rotate-backups==8.1 --daily=14 --monthly=always --include='*-backup.db.zst' backups
find backups -maxdepth 1 -name '*-backup.db.zst' ! -name '*-01-backup.db.zst' -mtime +14 -delete
