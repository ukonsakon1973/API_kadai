// ==========================================
// 1. 宿場マスタと走行履歴の初期設定
// ==========================================

const SPOTS = [
  { km: 0.0,   name: "1. 日本橋（起点）",      lat: 35.6841, lng: 139.7745, desc: "すべての旅の始まり。",            img: "./images/01_nihonbashi.png" },
  { km: 14.1,  name: "2. 川崎宿",            lat: 35.5308, lng: 139.7029, desc: "多摩川を渡った先の宿場町。",      img: "./images/02_kawasaki.png" },
  { km: 33.4,  name: "3. 戸塚宿",            lat: 35.3997, lng: 139.5356, desc: "権太坂などのアップダウン。",      img: "./images/03_totsuka.png" },
  { km: 75.1,  name: "4. 小田原宿",          lat: 35.2562, lng: 139.1554, desc: "箱根の山越えを控えた城下町。",    img: "./images/04_odawara.png" },
  { km: 106.9, name: "5. 三島宿",            lat: 35.1185, lng: 138.9188, desc: "箱根八里を抜けて迎える宿場。",    img: "./images/05_mishima.png" },
  { km: 168.1, name: "6. 静岡（府中宿）",    lat: 34.9756, lng: 138.3831, desc: "駿府城を中心とした要衝。",      img: "./images/06_shizuoka.png" },
  { km: 236.7, name: "7. 浜松宿",            lat: 34.7108, lng: 137.7261, desc: "遠州灘の風を感じる宿場町。",    img: "./images/07_hamamatsu.png" },
  { km: 298.6, name: "8. 宮宿（熱田）",      lat: 35.1257, lng: 136.9096, desc: "桑名へ渡る「七里の渡し」の港。",  img: "./images/08_miya.png" },
  { km: 323.1, name: "9. 桑名宿",            lat: 35.0663, lng: 136.6857, desc: "船旅で到着する伊勢国の玄関口。",  img: "./images/09_kuwana.png" },
  { km: 347.3, name: "10. 亀山宿",           lat: 34.8559, lng: 136.4539, desc: "鈴鹿峠へ向かう丘陵の城下町。",  img: "./images/10_kameyama.png" },
  { km: 375.8, name: "11. 土山宿",           lat: 34.9389, lng: 136.2836, desc: "鈴鹿山脈を越えた近江の宿場。",  img: "./images/11_tsuchiyama.png" },
  { km: 402.4, name: "12. 草津宿",           lat: 35.0177, lng: 135.9604, desc: "東海道と中山道が合流する要所。",  img: "./images/12_kusatsu.png" },
  { km: 414.4, name: "13. 大津宿",           lat: 35.0044, lng: 135.8686, desc: "琵琶湖のほとり、京都まであと少し。",img: "./images/13_otsu.png" },
  { km: 425.6, name: "14. 三条大橋（終点）", lat: 35.0089, lng: 135.7760, desc: "五十三次ゴール！鴨川を渡る橋。",  img: "./images/14_sanjo.png" }
];

const STORAGE_KEY = "tokaido_jogging_logs_v1";

// 初回表示用の走行履歴（空にしたい場合は [] にしてください）
const DEFAULT_LOGS = [
  { id: 1, date: "2026-12-06", km: 5.0 }
];

let logs = loadLogs();
let selectedSpotIndex = null; // null なら到達宿場カードを表示、数値ならクリック選択した宿場カードを表示

// ==========================================
// 2. Leaflet 地図と国土地理院タイルの初期化
// ==========================================
// 標準地図タイルレイヤー
const stdLayer = L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png", {
  attribution: "国土地理院",
  maxZoom: 18
});

// 航空写真・衛星写真タイルレイヤー
const photoLayer = L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg", {
  attribution: "国土地理院（写真）",
  maxZoom: 18
});

// 地図インスタンスとマーカーの作成
const map = L.map("map", { center: [35.3997, 139.5356], zoom: 14, layers: [stdLayer] });
const marker = L.marker([35.3997, 139.5356]).addTo(map);

// ==========================================
// 3. DOM 要素の取得と初期値セット
// ==========================================
const progressSummaryEl = document.getElementById("progress-summary");
const spotTitleEl = document.getElementById("spot-title");
const spotDescEl = document.getElementById("spot-desc");
const spotElevationEl = document.getElementById("spot-elevation");
const spotImgEl = document.getElementById("spot-img");
const logFormEl = document.getElementById("log-form");
const logDateEl = document.getElementById("log-date");
const logKmEl = document.getElementById("log-km");
const historyListEl = document.getElementById("history-list");
const roadmapListEl = document.getElementById("roadmap-list");
const resetBtnEl = document.getElementById("reset-btn");
const btnStdEl = document.getElementById("btn-std");
const btnPhotoEl = document.getElementById("btn-photo");

// 日付入力欄の初期値を今日（YYYY-MM-DD）に設定
if (logDateEl) {
  logDateEl.value = new Date().toISOString().slice(0, 10);
}

// ==========================================
// 4. 走行履歴の保存・読み込み・現在地計算
// ==========================================
// localStorage から走行履歴を読み込む（破損や初回時は DEFAULT_LOGS を返す）
function loadLogs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return [...DEFAULT_LOGS];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...DEFAULT_LOGS];
  } catch {
    return [...DEFAULT_LOGS];
  }
}

// 現在の走行履歴を localStorage に保存する
function saveLogs() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
}

// 全履歴の走行距離を合計する
const getTotalKm = () => logs.reduce((sum, item) => sum + Number(item.km || 0), 0);

// 累計走行距離から、すでに到達した最も先の宿場インデックスを返す
function getReachedSpotIndex(totalKm) {
  let idx = 0;
  SPOTS.forEach((spot, i) => {
    if (totalKm >= spot.km) idx = i;
  });
  return idx;
}

// 累計走行距離に応じて宿場間を線形補間し、現在地座標とラベルを返す
function getPositionByKm(totalKm) {
  const first = SPOTS[0];
  const last = SPOTS[SPOTS.length - 1];
  if (totalKm <= first.km) return { lat: first.lat, lng: first.lng, label: `${first.name}（${totalKm.toFixed(1)} km）` };
  if (totalKm >= last.km) return { lat: last.lat, lng: last.lng, label: `${last.name}（完走: ${totalKm.toFixed(1)} km）` };

  for (let i = 0; i < SPOTS.length - 1; i++) {
    const prev = SPOTS[i];
    const next = SPOTS[i + 1];
    if (totalKm >= prev.km && totalKm <= next.km) {
      // prev から next までの区間内での進捗率（0.0 〜 1.0）
      const ratio = (totalKm - prev.km) / (next.km - prev.km || 1);
      return {
        lat: prev.lat + (next.lat - prev.lat) * ratio,
        lng: prev.lng + (next.lng - prev.lng) * ratio,
        label: `現在地（${totalKm.toFixed(1)} km / ${prev.name} → ${next.name}）`
      };
    }
  }
  return { lat: first.lat, lng: first.lng, label: first.name };
}

// ==========================================
// 5. 現在地座標の標高を国土地理院APIから取得
// ==========================================
let latestElevationRequestId = 0;

// 常に現在地（pos.lat, pos.lng）の標高を取得し、requestId で最新リクエストか照合する
// 国土地理院のヘルプページ https://maps.gsi.go.jp/development/elevation_s.html
async function updateCurrentElevation(lat, lng, requestId) {
  if (spotElevationEl) {
    spotElevationEl.textContent = "標高: 取得中...";
  }

  try {
    const url = `https://cyberjapandata2.gsi.go.jp/general/dem/scripts/getelevation.php?lon=${lng}&lat=${lat}&outtype=JSON`;
    const res = await fetch(url);
    const data = await res.json();
    const elev = Number(data?.elevation);

    // 走行距離が変わるなどして別のリクエストが発行された場合は、古い応答で上書きしない
    if (requestId !== latestElevationRequestId) return;

    if (spotElevationEl) {
      spotElevationEl.textContent = Number.isFinite(elev)
        ? `標高: ${elev.toFixed(1)} m（国土地理院API）`
        : "標高: 取得不可";
    }
  } catch {
    if (requestId === latestElevationRequestId && spotElevationEl) {
      spotElevationEl.textContent = "標高: 取得できませんでした";
    }
  }
}

// ==========================================
// 6. 画面全体の描画処理
// ==========================================
function renderAll() {
  const totalKm = getTotalKm();
  const goalKm = SPOTS[SPOTS.length - 1].km;
  const reachedIndex = getReachedSpotIndex(totalKm);
  const reachedSpot = SPOTS[reachedIndex];
  const nextSpot = SPOTS[Math.min(reachedIndex + 1, SPOTS.length - 1)];
  const remaining = Math.max(0, nextSpot.km - totalKm);

  // ヘッダーの進捗サマリーを更新
  if (progressSummaryEl) {
    progressSummaryEl.textContent = reachedIndex === SPOTS.length - 1
      ? `総走行距離: ${totalKm.toFixed(1)} / ${goalKm.toFixed(1)} km ｜ 全宿場走破達成！`
      : `総走行距離: ${totalKm.toFixed(1)} / ${goalKm.toFixed(1)} km ｜ 到達: ${reachedSpot.name} ｜ 次の${nextSpot.name}まで あと ${remaining.toFixed(1)} km`;
  }

  // カード表示は選択中の宿場（なければ到達宿場）を使うが、標高は常に現在地座標から取得する
  const activeIndex = selectedSpotIndex ?? reachedIndex;
  const activeSpot = SPOTS[activeIndex];
  const pos = getPositionByKm(totalKm);

  if (spotTitleEl) spotTitleEl.textContent = activeSpot.name;
  if (spotDescEl) spotDescEl.textContent = `${activeSpot.desc}（基準: ${activeSpot.km.toFixed(1)} km）`;
  if (spotImgEl) {
    spotImgEl.src = activeSpot.img;
    spotImgEl.alt = `${activeSpot.name}の浮世絵`;
  }

  // 常に走行距離から求めた現在地座標（pos.lat, pos.lng）の標高を取得
  const requestId = ++latestElevationRequestId;
  updateCurrentElevation(pos.lat, pos.lng, requestId);

  // 宿場クリック選択中はその宿場座標、通常時は現在地座標へ地図を移動
  const targetLat = selectedSpotIndex !== null ? activeSpot.lat : pos.lat;
  const targetLng = selectedSpotIndex !== null ? activeSpot.lng : pos.lng;
  const popupText = selectedSpotIndex !== null ? activeSpot.name : pos.label;

  map.setView([targetLat, targetLng], 13);
  marker.setLatLng([targetLat, targetLng]).bindPopup(popupText);
  setTimeout(() => map.invalidateSize(), 60);

  renderHistory();
  renderRoadmap(totalKm, activeIndex);
}

// 走行履歴リストを描画（新しい日付・ID順に表示し、個別削除ボタンを付与）
function renderHistory() {
  if (!historyListEl) return;
  historyListEl.innerHTML = "";
  const sorted = [...logs].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

  if (!sorted.length) {
    historyListEl.innerHTML = "<li>まだ走行履歴がありません。</li>";
    return;
  }

  sorted.forEach((item) => {
    const li = document.createElement("li");
    li.innerHTML = `<span>${item.date}： <em>${Number(item.km).toFixed(1)} km</em></span>`;

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.textContent = "削除";
    delBtn.className = "delete-btn";
    delBtn.addEventListener("click", () => {
      logs = logs.filter((entry) => entry.id !== item.id);
      saveLogs();
      selectedSpotIndex = null;
      renderAll();
    });

    li.appendChild(delBtn);
    historyListEl.appendChild(li);
  });
}

// 全14宿場のロードマップを描画（到達済みは ✅、未到達は 🔒、クリックで該当宿場を表示）
function renderRoadmap(totalKm, activeIndex) {
  if (!roadmapListEl) return;
  roadmapListEl.innerHTML = "";
  SPOTS.forEach((spot, idx) => {
    const li = document.createElement("li");
    if (idx === activeIndex) li.classList.add("current");
    li.innerHTML = `<span>${totalKm >= spot.km ? "✅" : "🔒"} ${spot.name}</span><span>${spot.km.toFixed(1)} km</span>`;
    li.addEventListener("click", () => {
      selectedSpotIndex = idx;
      renderAll();
    });
    roadmapListEl.appendChild(li);
  });
}

// ==========================================
// 7. ユーザー操作イベントの登録
// ==========================================
// ジョギング記録フォーム送信時：入力を検証して追加保存し、現在地表示に戻して再描画
if (logFormEl) {
  logFormEl.addEventListener("submit", (e) => {
    e.preventDefault();
    const dateVal = logDateEl?.value;
    const kmVal = parseFloat(logKmEl?.value);
    if (!dateVal || Number.isNaN(kmVal) || kmVal <= 0) return;

    logs.push({ id: Date.now(), date: dateVal, km: kmVal });
    saveLogs();
    if (logKmEl) logKmEl.value = "";
    selectedSpotIndex = null;
    renderAll();
  });
}

// 履歴の全削除ボタン
if (resetBtnEl) {
  resetBtnEl.addEventListener("click", () => {
    logs = [];
    saveLogs();
    selectedSpotIndex = null;
    renderAll();
  });
}

// 標準地図と風景（写真）レイヤーを切り替える共通関数
function switchLayer(activeLayer, inactiveLayer, activeBtn, inactiveBtn) {
  if (!map.hasLayer(activeLayer)) map.addLayer(activeLayer);
  if (map.hasLayer(inactiveLayer)) map.removeLayer(inactiveLayer);
  activeBtn?.classList.add("active");
  inactiveBtn?.classList.remove("active");
  map.invalidateSize();
}

btnStdEl?.addEventListener("click", () => switchLayer(stdLayer, photoLayer, btnStdEl, btnPhotoEl));
btnPhotoEl?.addEventListener("click", () => switchLayer(photoLayer, stdLayer, btnPhotoEl, btnStdEl));
window.addEventListener("resize", () => map.invalidateSize());

// 初回画面描画を実行
renderAll();