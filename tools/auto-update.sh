#!/bin/bash
# GitHub에 새 커밋이 있으면 받아서 게임 서버 재시작(1분마다 실행)
DIR=/home/butter3662/the-spike
U=butter3662
cd "$DIR" || exit 1
runuser -u "$U" -- git fetch -q origin main || exit 0
if [ "$(runuser -u "$U" -- git rev-parse HEAD)" != "$(runuser -u "$U" -- git rev-parse origin/main)" ]; then
  runuser -u "$U" -- git reset -q --hard origin/main
  systemctl restart the-spike
  echo "updated to $(runuser -u "$U" -- git log -1 --format='%h %s')"
fi
