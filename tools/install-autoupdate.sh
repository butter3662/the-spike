#!/bin/bash
# 한 번만 실행: sudo bash tools/install-autoupdate.sh
set -e
cat > /etc/systemd/system/the-spike-update.service <<'UNIT'
[Unit]
Description=the-spike auto update from GitHub
After=network-online.target
[Service]
Type=oneshot
ExecStart=/bin/bash /home/butter3662/the-spike/tools/auto-update.sh
UNIT
cat > /etc/systemd/system/the-spike-update.timer <<'UNIT'
[Unit]
Description=the-spike auto update every minute
[Timer]
OnBootSec=1min
OnUnitActiveSec=1min
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now the-spike-update.timer
echo "자동 업데이트 켜짐 (1분마다 확인)"
systemctl list-timers the-spike-update.timer --no-pager
