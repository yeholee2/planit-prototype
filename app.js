// PLAN IT – 간단 추천 로직 데모 (정적 JSON + 로컬 스코어링)
// 로컬 스토리지 키
const LS_KEYS = {
  PROFILE: "planit_profile",
  FOLLOW: "planit_follow",
  DOCS: "planit_docs"
};

// 간단 매칭: 자격 필터 + 관심사/지역/연령 점수 합산
function scorePolicy(profile, policy) {
  let score = 0;

  // 1) 필수 자격 필터
  if (policy.eligibility.minAge && profile.age < policy.eligibility.minAge) return -1;
  if (policy.eligibility.maxAge && profile.age > policy.eligibility.maxAge) return -1;
  if (policy.eligibility.jobGroups && policy.eligibility.jobGroups.length) {
    if (profile.job && !policy.eligibility.jobGroups.includes(profile.job)) return -1;
  }
  if (policy.eligibility.incomeMaxBand != null) {
    // 소득 밴드(0~3): 값이 낮을수록 소득이 낮음
    if (profile.incomeBand != null && profile.incomeBand > policy.eligibility.incomeMaxBand) return -1;
  }

  // 2) 가산점
  // 지역
  if (policy.region === "전국" || policy.region === profile.region) score += 20;

  // 관심사
  const interests = (profile.interests || []);
  const matchedInterests = policy.tags.filter(t => interests.includes(t));
  score += matchedInterests.length * 10;

  // 연령 우대 (범위 중앙에 가까울수록 약간 가산)
  if (policy.eligibility.minAge && policy.eligibility.maxAge && profile.age) {
    const mid = (policy.eligibility.minAge + policy.eligibility.maxAge) / 2;
    const dist = Math.abs(profile.age - mid);
    score += Math.max(0, 10 - dist); // 최대 10점
  }

  // 직군 일치
  if (policy.eligibility.jobGroups && policy.eligibility.jobGroups.includes(profile.job)) {
    score += 10;
  }

  return score;
}

// 예상 혜택 계산 (데모)
function estimateBenefit(profile, policy) {
  if (!policy.benefit) return null;
  if (policy.benefit.type === "payback" && policy.benefit.rate) {
    // 월 교통비 가정 85,000원
    const monthlySpend = 85000;
    const raw = Math.round(monthlySpend * policy.benefit.rate);
    return Math.min(raw, policy.benefit.cap || raw);
  }
  if (policy.benefit.type === "voucher" && policy.benefit.amount) {
    return policy.benefit.amount;
  }
  if (policy.benefit.type === "savingsMatch" && policy.benefit.matchRate && policy.benefit.cap) {
    // 월 저축 10만원 가정
    const monthlySave = 100000;
    const raw = Math.round(monthlySave * policy.benefit.matchRate);
    return Math.min(raw, policy.benefit.cap);
  }
  return null;
}

function formatCurrencyKRW(n) {
  return new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'KRW', maximumFractionDigits: 0}).format(n);
}

// UI Helpers
function el(tag, className, children) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (children) {
    if (Array.isArray(children)) children.forEach(c => e.appendChild(c));
    else e.textContent = children;
  }
  return e;
}

function chip(text) {
  return `<span class="inline-flex items-center text-xs border rounded-full px-2 py-0.5 mr-1 mb-1">${text}</span>`;
}

// Sections
const recSection = document.getElementById("recommend-section");
const recList = document.getElementById("rec-list");
const followSection = document.getElementById("following-section");
const followList = document.getElementById("follow-list");
const walletSection = document.getElementById("wallet-section");

// Nav
document.getElementById("nav-home").addEventListener("click", (e)=>{e.preventDefault(); show("home");});
document.getElementById("nav-following").addEventListener("click", (e)=>{e.preventDefault(); show("follow");});
document.getElementById("nav-wallet").addEventListener("click", (e)=>{e.preventDefault(); show("wallet");});

function show(key) {
  recSection.classList.add("hidden");
  followSection.classList.add("hidden");
  walletSection.classList.add("hidden");
  if (key === "home") recSection.classList.remove("hidden");
  if (key === "follow") followSection.classList.remove("hidden");
  if (key === "wallet") walletSection.classList.remove("hidden");
}

// Profile
function loadProfile() {
  try {
    const raw = localStorage.getItem(LS_KEYS.PROFILE);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}
function saveProfile(p) {
  localStorage.setItem(LS_KEYS.PROFILE, JSON.stringify(p));
}

function getFollow() {
  try {
    const raw = localStorage.getItem(LS_KEYS.FOLLOW);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}
function setFollow(list) {
  localStorage.setItem(LS_KEYS.FOLLOW, JSON.stringify(list));
}

function getDocs() {
  try {
    const raw = localStorage.getItem(LS_KEYS.DOCS);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}
function setDocs(list) {
  localStorage.setItem(LS_KEYS.DOCS, JSON.stringify(list));
}

// Render profile
const ageEl = document.getElementById("age");
const regionEl = document.getElementById("region");
const jobEl = document.getElementById("job");
const incomeEl = document.getElementById("income");
const interestsEl = document.getElementById("interests");
const saveStatus = document.getElementById("save-status");

function fillProfile() {
  const p = loadProfile();
  if (p.age) ageEl.value = p.age;
  if (p.region) regionEl.value = p.region;
  if (p.job) jobEl.value = p.job;
  if (p.incomeBand != null) incomeEl.value = String(p.incomeBand);
  if (p.interests && p.interests.length) interestsEl.value = p.interests.join(", ");
}
fillProfile();

document.getElementById("save-profile").addEventListener("click", ()=>{
  const p = {
    age: parseInt(ageEl.value || "0", 10),
    region: regionEl.value,
    job: jobEl.value,
    incomeBand: incomeEl.value === "" ? null : parseInt(incomeEl.value, 10),
    interests: (interestsEl.value || "").split(",").map(s=>s.trim()).filter(Boolean)
  };
  saveProfile(p);
  saveStatus.textContent = "저장됨";
  setTimeout(()=> saveStatus.textContent = "", 1500);
});

document.getElementById("recommend").addEventListener("click", async ()=>{
  const p = loadProfile();
  const res = await fetch("./policies.json");
  const data = await res.json();
  const scored = data.map(pol => {
    const s = scorePolicy(p, pol);
    const est = estimateBenefit(p, pol);
    return { ...pol, _score: s, _est: est };
  }).filter(x => x._score >= 0).sort((a,b)=> b._score - a._score);

  recList.innerHTML = "";
  if (!scored.length) {
    recList.innerHTML = `<div class="text-gray-500">조건에 맞는 추천이 없습니다. 프로필을 조정해 보세요.</div>`;
  }
  scored.forEach(pol => {
    const card = document.createElement("div");
    card.className = "bg-white rounded-2xl shadow-sm p-4";
    card.innerHTML = `
      <div class="flex items-start justify-between">
        <div class="font-semibold">${pol.title}</div>
        <div class="text-xs text-gray-500">${pol.region} · D-${pol.dday}</div>
      </div>
      <div class="mt-1 text-sm text-gray-600">${pol.summary}</div>
      <div class="mt-2 text-xs text-gray-500">태그: ${pol.tags.map(chip).join(" ")}</div>
      <div class="mt-3 text-sm">
        <div class="mb-1">예상 혜택: ${pol._est ? `<b>${formatCurrencyKRW(pol._est)}</b>` : "정책별 상이"}</div>
        <div class="text-xs text-gray-500">적합도 점수: ${pol._score}</div>
      </div>
      <div class="mt-3 flex gap-2">
        <button class="px-3 py-1.5 rounded-xl text-sm bg-black text-white" data-follow="${pol.id}">팔로우</button>
        <a class="px-3 py-1.5 rounded-xl text-sm bg-gray-200" href="${pol.applyUrl}" target="_blank" rel="noopener">신청하기</a>
      </div>
    `;
    recList.appendChild(card);
  });

  // follow handlers
  document.querySelectorAll("[data-follow]").forEach(btn => {
    btn.addEventListener("click", ()=> {
      const id = btn.getAttribute("data-follow");
      const curr = getFollow();
      if (!curr.includes(id)) {
        curr.push(id);
        setFollow(curr);
        btn.textContent = "팔로잉";
        btn.classList.remove("bg-black","text-white");
        btn.classList.add("bg-gray-300");
        renderFollow(); // update
      }
    });
  });

  show("home");
});

// Following
async function renderFollow() {
  const res = await fetch("./policies.json");
  const data = await res.json();
  const ids = new Set(getFollow());
  const items = data.filter(d => ids.has(d.id));

  followList.innerHTML = "";
  if (!items.length) {
    followList.innerHTML = `<div class="text-gray-500">팔로잉한 정책이 없습니다.</div>`;
  }
  items.forEach(pol => {
    const card = document.createElement("div");
    card.className = "bg-white rounded-2xl shadow-sm p-4";
    card.innerHTML = `
      <div class="flex items-start justify-between">
        <div class="font-semibold">${pol.title}</div>
        <div class="text-xs text-gray-500">${pol.region} · D-${pol.dday}</div>
      </div>
      <div class="mt-1 text-sm text-gray-600">${pol.summary}</div>
      <div class="mt-3 flex gap-2">
        <button class="px-3 py-1.5 rounded-xl text-sm bg-gray-800 text-white" data-unfollow="${pol.id}">언팔로우</button>
        <a class="px-3 py-1.5 rounded-xl text-sm bg-gray-200" href="${pol.applyUrl}" target="_blank" rel="noopener">신청하기</a>
      </div>
    `;
    followList.appendChild(card);
  });

  document.querySelectorAll("[data-unfollow]").forEach(btn => {
    btn.addEventListener("click", ()=> {
      const id = btn.getAttribute("data-unfollow");
      const curr = getFollow().filter(x => x !== id);
      setFollow(curr);
      renderFollow();
    });
  });
}

// Wallet
function renderDocs() {
  const docs = getDocs();
  const wrap = document.getElementById("doc-list");
  wrap.innerHTML = "";
  if (!docs.length) {
    wrap.innerHTML = `<div class="text-gray-500 text-sm">저장된 서류가 없습니다.</div>`;
    return;
  }
  const table = document.createElement("table");
  table.className = "w-full text-sm";
  table.innerHTML = `<thead>
    <tr class="text-left text-xs text-gray-500">
      <th class="py-2">서류명</th><th>발급기관</th><th>발급일</th><th></th>
    </tr></thead><tbody></tbody>`;
  const tbody = table.querySelector("tbody");
  docs.forEach((d, i) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td class="py-2">${d.name}</td>
      <td>${d.org||"-"}</td>
      <td>${d.date||"-"}</td>
      <td><button class="text-red-600 text-xs" data-del="${i}">삭제</button></td>
    `;
    tbody.appendChild(tr);
  });
  wrap.appendChild(table);

  wrap.querySelectorAll("[data-del]").forEach(btn => {
    btn.addEventListener("click", ()=>{
      const idx = parseInt(btn.getAttribute("data-del"), 10);
      const updated = getDocs().filter((_,i)=> i!==idx);
      setDocs(updated);
      renderDocs();
    });
  });
}

document.getElementById("add-doc").addEventListener("click", ()=>{
  const name = document.getElementById("doc-name").value.trim();
  const org = document.getElementById("doc-org").value.trim();
  const date = document.getElementById("doc-date").value;
  if (!name) return;
  const docs = getDocs();
  docs.push({name, org, date});
  setDocs(docs);
  document.getElementById("doc-name").value = "";
  document.getElementById("doc-org").value = "";
  document.getElementById("doc-date").value = "";
  renderDocs();
});

// Initial
renderFollow();
renderDocs();
show("home");
