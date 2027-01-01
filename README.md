# VOLLEY ACE (the-spike)

3:3 온라인 배구 게임. 라즈베리파이에서 Node.js 서버가 공 물리를 계산하고, 브라우저(아이패드·아이폰·PC)는 화면과 입력만 맡는다.

## 규칙
- 팀당 3명: 윙스파이커(WS) · 미들블로커(MB) · 세터(S)
- 조작은 WS와 MB만 가능(공 위치에 따라 자동 전환), 세터는 자동 토스
- 첫 배치: 맨 뒤 WS → 가운데 S → 네트 앞 MB (서브 순간에만 이 자리, 서브 후 자유 이동)
- 서브권을 되찾으면(사이드아웃) 로테이션: 네트 앞 선수가 맨 뒤로 가서 서브
- 15점 선승, 2점 차

## 조작
| 버튼 | 키보드 | 동작 |
|---|---|---|
| 조이스틱 | ←/→, A/D | 이동 |
| 슬라이드 | J | 다이빙 리시브 |
| 리시브 | K | 리시브 · **네트 가까이 가면 블로킹**(누르고 있다가 떼면 점프, 오래 누를수록 높이) |
| 점프 | L, 스페이스 | 점프 → 공중에서 **스파이크**로 바뀜 (방향키: 네트 쪽 짧게, 반대쪽 길게) |

## 라즈베리파이 설치
```bash
node -v            # v18 이상이면 OK. 없으면: sudo apt install -y nodejs npm
cd ~
git clone https://github.com/butter3662/the-spike.git
cd the-spike
npm install --omit=dev
node server.js     # 확인 후 Ctrl+C
```

### 항상 켜 두기(systemd)
```bash
sudo cp the-spike.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now the-spike
systemctl status the-spike
```

### 외부 공개(Tailscale Funnel)
FreeLLMAPI가 이미 443을 쓰고 있으면 다른 포트(8443)로 연다.
```bash
tailscale funnel status
sudo tailscale funnel --bg --https=8443 3000
```
접속 주소: `https://<파이이름>.<tailnet>.ts.net:8443`

짧은 주소: `https://volleyace.pages.dev` (Cloudflare Pages가 파이로 이어 줌 — `cloudflare/pages-worker.js`)
→ 사파리에서 열고 공유 → **홈 화면에 추가**하면 아이콘이 생기고 전체 화면으로 실행된다.

### 업데이트
```bash
cd ~/the-spike && git pull && npm install --omit=dev && sudo systemctl restart the-spike
```

## 구조
- `public/game.js` — 게임 엔진(서버·브라우저 공용)
- `public/client.js` — 화면·입력·네트워크
- `server.js` — 정적 파일 + WebSocket(`/ws`), 60Hz 계산·30Hz 전송, 방 번호 4자리, 빈자리는 CPU
- `tools/simtest.js` — CPU 대 CPU 엔진 테스트(`npm test`)

## 소리 출처
- 서사라 태풍 목표 점·돌풍 대시의 유리 깨지는 소리: [Minetest Game](https://github.com/minetest/minetest_game)의 `default_break_glass` 소리를 길이·높낮이를 바꾸고 겹쳐서 씀. [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) — 고친 소리도 같은 조건으로 쓸 수 있음
