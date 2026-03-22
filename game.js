/**
 * 회계사 키우기 — 메인 로직, Firebase, 시간·행동·칭호·이벤트
 *
 * Firebase 콘솔에서 프로젝트를 만든 뒤 아래 값을 본인 프로젝트로 교체하세요.
 * Authentication: 이메일/비밀번호 활성화
 * Firestore: 데이터베이스 생성 (테스트 모드 또는 본인 규칙)
 */


// Firebase 설정
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDMXVTxN1WXaXTZ-vLhsD3ov3TeZAH-vzQ",
  authDomain: "acc-4-2dea6.firebaseapp.com",
  projectId: "acc-4-2dea6",
  storageBucket: "acc-4-2dea6.firebasestorage.app",
  messagingSenderId: "326034666174",
  appId: "1:326034666174:web:161cbc6cb744733fe4a4ef",
  measurementId: "G-MWP9PJSE2Q"
};

const SAVE_DEBOUNCE_MS = 800;

const TITLE_DEFS = [
  {
    id: "first_study",
    name: "첫 걸음",
    desc: "공부를 처음 완료했습니다.",
    check: (s) => s.totalStudyBlocks >= 1,
  },
  {
    id: "worker",
    name: "알바왕",
    desc: "알바를 5회 했습니다.",
    check: (s) => s.totalWorkBlocks >= 5,
  },
  {
    id: "rich",
    name: "저축 습관",
    desc: "보유 금액 2,000원 이상.",
    check: (s) => s.money >= 2000,
  },
  {
    id: "scholar",
    name: "지식인",
    desc: "지식 80 이상.",
    check: (s) => s.knowledge >= 80,
  },
  {
    id: "veteran",
    name: "수험생",
    desc: "레벨 5 이상.",
    check: (s) => s.level >= 5,
  },
  {
    id: "exam_ace",
    name: "모의고사 만점",
    desc: "시험에서 만점을 받았습니다.",
    check: (s) => s.examPerfectOnce === true,
  },
];

const RANDOM_EVENTS = [
  {
    title: "독서실 자리",
    text: "창가 자리가 비었습니다. 어떻게 할까요?",
    choices: [
      {
        label: "앉아서 집중한다",
        apply: (g) => {
          g.state.focus = Math.min(100, g.state.focus + 8);
          g.addLog("[이벤트] 창가 자리에서 집중력이 올랐습니다.");
        },
      },
      {
        label: "그냥 지나간다",
        apply: () => {},
      },
    ],
  },
  {
    title: "긴급 과제",
    text: "친구가 회계 문제를 물어봅니다. 도와줄까요?",
    choices: [
      {
        label: "설명해 준다",
        apply: (g) => {
          g.state.stamina = Math.max(0, g.state.stamina - 5);
          g.state.knowledge += 3;
          g.addLog("[이벤트] 설명하며 지식이 조금 늘었습니다.");
        },
      },
      {
        label: "바쁘다고 한다",
        apply: (g) => {
          g.addLog("[이벤트] 조용히 넘어갔습니다.");
        },
      },
    ],
  },
  {
    title: "커피 쿠폰",
    text: "알바 중 손님이 커피 쿠폰을 줬습니다.",
    choices: [
      {
        label: "마신다",
        apply: (g) => {
          g.state.stamina = Math.min(g.state.maxStamina, g.state.stamina + 10);
          g.addLog("[이벤트] 커피로 체력이 회복되었습니다.");
        },
      },
      {
        label: "나중에 쓴다",
        apply: (g) => {
          g.state.money += 20;
          g.addLog("[이벤트] 쿠폰을 팔아 소일했습니다. (+20원)");
        },
      },
    ],
  },
];

function defaultGameState() {
  return {
    level: 1,
    exp: 0,
    knowledge: 0,
    stamina: 100,
    maxStamina: 100,
    focus: 100,
    money: 300,
    day: 1,
    minuteOfDay: 6 * 60,
    sleepMinutesToday: 0,
    mealsToday: 0,
    dailyTask: { type: "study", label: "공부 4시간 하기", targetMinutes: 240, progress: 0 },
    consumables: { energyDrink: 0, quickMealReady: 0 },
    shopFlags: { calculator: false, lecture: false },
    titlesUnlocked: [],
    wrongNotes: [],
    totalStudyBlocks: 0,
    totalWorkBlocks: 0,
    examPerfectOnce: false,
    lastDayEnded: 0,
  };
}

function mergeState(base, loaded) {
  if (!loaded || typeof loaded !== "object") return base;
  const d = defaultGameState();
  Object.keys(d).forEach((k) => {
    if (loaded[k] !== undefined && loaded[k] !== null) {
      if (k === "dailyTask" && typeof loaded.dailyTask === "object") {
        base.dailyTask = { ...d.dailyTask, ...loaded.dailyTask };
      } else if (k === "consumables" && typeof loaded.consumables === "object") {
        base.consumables = { ...d.consumables, ...loaded.consumables };
      } else if (k === "shopFlags" && typeof loaded.shopFlags === "object") {
        base.shopFlags = { ...d.shopFlags, ...loaded.shopFlags };
      } else if (k === "wrongNotes" && Array.isArray(loaded.wrongNotes)) {
        base.wrongNotes = loaded.wrongNotes;
      } else if (k === "titlesUnlocked" && Array.isArray(loaded.titlesUnlocked)) {
        base.titlesUnlocked = loaded.titlesUnlocked;
      } else if (k === "world" && typeof loaded.world === "object") {
        base.world = { ...d.world, ...loaded.world };
      } else {
        base[k] = loaded[k];
      }
    }
  });
  return base;
}

const Game = {
  state: null,
  user: null,
  db: null,
  saveTimer: null,
  firebaseReady: false,
  worldPaused: false,

  init() {
    const authMsg = document.getElementById("auth-message");
    const loading = document.getElementById("loading-overlay");

    if (
      !FIREBASE_CONFIG.apiKey ||
      FIREBASE_CONFIG.apiKey === "YOUR_API_KEY"
    ) {
      authMsg.textContent =
        "game.js의 FIREBASE_CONFIG를 Firebase 콘솔 값으로 수정한 뒤 새로고침하세요.";
      authMsg.classList.remove("success");
      return;
    }

    try {
      firebase.initializeApp(FIREBASE_CONFIG);
      this.db = firebase.firestore();
      this.firebaseReady = true;
    } catch (e) {
      console.error(e);
      authMsg.textContent = "Firebase 초기화 실패: 설정을 확인하세요.";
      return;
    }

    firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL);

    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const tab = btn.dataset.tab;
        document.getElementById("form-login").classList.toggle("hidden", tab !== "login");
        document.getElementById("form-register").classList.toggle("hidden", tab !== "register");
      });
    });

    document.getElementById("form-login").addEventListener("submit", (e) => {
      e.preventDefault();
      const email = document.getElementById("login-email").value.trim();
      const pw = document.getElementById("login-password").value;
      authMsg.textContent = "";
      firebase
        .auth()
        .signInWithEmailAndPassword(email, pw)
        .catch((err) => {
          authMsg.textContent = err.message || "로그인 실패";
        });
    });

    document.getElementById("form-register").addEventListener("submit", (e) => {
      e.preventDefault();
      const email = document.getElementById("register-email").value.trim();
      const pw = document.getElementById("register-password").value;
      authMsg.textContent = "";
      firebase
        .auth()
        .createUserWithEmailAndPassword(email, pw)
        .then(() => {
          authMsg.textContent = "가입 완료. 로그인되었습니다.";
          authMsg.classList.add("success");
        })
        .catch((err) => {
          authMsg.textContent = err.message || "회원가입 실패";
          authMsg.classList.remove("success");
        });
    });

    document.getElementById("btn-logout").addEventListener("click", () => {
      firebase.auth().signOut();
    });

    firebase.auth().onAuthStateChanged(async (user) => {
      this.user = user;
      if (!user) {
        if (window.WorldGame) window.WorldGame.destroy();
        loading.classList.add("hidden");
        this.showScreen("auth");
        this.state = null;
        return;
      }

      loading.classList.remove("hidden");
      try {
        const snap = await this.db.collection("users").doc(user.uid).get();
        const data = snap.exists ? snap.data() : {};
        const gameData =
          data.game && typeof data.game === "object" ? data.game : {};
        this.state = mergeState(defaultGameState(), gameData);
        if (!snap.exists || Object.keys(gameData).length === 0) {
          await this.saveGameImmediate();
        }
      } catch (err) {
        console.error(err);
        this.state = defaultGameState();
        this.addLog("클라우드 불러오기 실패 — 로컬 기본값으로 시작합니다.");
      }

      loading.classList.add("hidden");
      this.showScreen("game");
      this.updateUI();
      ExamModule.init(this);
      this.bindGameUI();
      ShopModule.renderShopList(this);
    });

    document.getElementById("btn-shop").addEventListener("click", () => {
      ShopModule.renderShopList(this);
      document.getElementById("modal-shop").classList.add("open");
      document.getElementById("modal-shop").setAttribute("aria-hidden", "false");
    });

    document.getElementById("shop-close").addEventListener("click", () => this.closeShop());
    document.querySelectorAll("[data-close-shop]").forEach((el) => {
      el.addEventListener("click", () => this.closeShop());
    });

    document.getElementById("btn-exam").addEventListener("click", () => {
      this.showScreen("exam");
      ExamModule.startExam();
    });

    document.getElementById("btn-titles").addEventListener("click", () => {
      this.renderTitlesModal();
      document.getElementById("modal-titles").classList.add("open");
      document.getElementById("modal-titles").setAttribute("aria-hidden", "false");
    });
    document.querySelectorAll("[data-close-titles]").forEach((el) => {
      el.addEventListener("click", () => {
        document.getElementById("modal-titles").classList.remove("open");
        document.getElementById("modal-titles").setAttribute("aria-hidden", "true");
      });
    });

    document.getElementById("btn-wrongnotes").addEventListener("click", () => {
      this.renderWrongNotes();
      document.getElementById("modal-wrong").classList.add("open");
      document.getElementById("modal-wrong").setAttribute("aria-hidden", "false");
    });
    document.querySelectorAll("[data-close-wrong]").forEach((el) => {
      el.addEventListener("click", () => {
        document.getElementById("modal-wrong").classList.remove("open");
        document.getElementById("modal-wrong").setAttribute("aria-hidden", "true");
      });
    });
  },

  bindDrawer() {
    if (this._drawerBound) return;
    this._drawerBound = true;
    const drawer = document.getElementById("drawer-menu");
    const backdrop = document.getElementById("drawer-backdrop");
    const openDrawer = () => {
      if (!drawer) return;
      drawer.classList.add("open");
      if (backdrop) backdrop.classList.remove("hidden");
      drawer.setAttribute("aria-hidden", "false");
      const b = document.getElementById("btn-menu-drawer");
      if (b) b.setAttribute("aria-expanded", "true");
    };
    const closeDrawer = () => {
      if (!drawer) return;
      drawer.classList.remove("open");
      if (backdrop) backdrop.classList.add("hidden");
      drawer.setAttribute("aria-hidden", "true");
      const b = document.getElementById("btn-menu-drawer");
      if (b) b.setAttribute("aria-expanded", "false");
    };
    document.getElementById("btn-menu-drawer")?.addEventListener("click", () => {
      if (drawer && drawer.classList.contains("open")) closeDrawer();
      else openDrawer();
    });
    document.getElementById("btn-close-drawer")?.addEventListener("click", closeDrawer);
    backdrop?.addEventListener("click", closeDrawer);
  },

  bindGameUI() {
    if (this._gameUiBound) return;
    this._gameUiBound = true;
  },

  closeShop() {
    document.getElementById("modal-shop").classList.remove("open");
    document.getElementById("modal-shop").setAttribute("aria-hidden", "true");
  },

  showScreen(name) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    const el = document.getElementById("screen-" + name);
    if (el) el.classList.add("active");
    this.worldPaused = name !== "game";
  },

  formatClock() {
    const m = this.state.minuteOfDay;
    const h = Math.floor(m / 60) % 24;
    const min = m % 60;
    return String(h).padStart(2, "0") + ":" + String(min).padStart(2, "0");
  },

  advanceMinutes(min) {
    let left = min;
    while (left > 0) {
      const untilMidnight = 1440 - this.state.minuteOfDay;
      const step = Math.min(left, untilMidnight);
      this.state.minuteOfDay += step;
      left -= step;
      if (this.state.minuteOfDay >= 1440) {
        this.state.minuteOfDay = 0;
        this.endDay();
      }
    }
  },

  endDay() {
    const s = this.state;
    let msg = "Day " + s.day + " 종료 — ";
    const sleepOk = s.sleepMinutesToday >= 6 * 60;
    const mealOk = s.mealsToday >= 2;
    if (!sleepOk) {
      s.stamina = Math.max(0, s.stamina - 25);
      s.focus = Math.max(0, s.focus - 15);
      msg += "수면 부족! 체력·집중 페널티. ";
    }
    if (!mealOk) {
      s.stamina = Math.max(0, s.stamina - 15);
      msg += "식사 부족! 체력 페널티. ";
    }
    if (sleepOk && mealOk) msg += "규칙적인 하루였습니다. ";
    s.day += 1;
    s.sleepMinutesToday = 0;
    s.mealsToday = 0;
    s.lastDayEnded = s.day;
    this.rollDailyTask();
    this.addLog(msg);
    this.checkTitles();
  },

  rollDailyTask() {
    const pool = [
      { type: "study", label: "공부 4시간 하기", targetMinutes: 240, progress: 0 },
      { type: "study", label: "공부 3시간 하기", targetMinutes: 180, progress: 0 },
      { type: "work", label: "알바 2회 하기", targetMinutes: 240, progress: 0, workCount: 0, workTarget: 2 },
    ];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    this.state.dailyTask = { ...pick };
  },

  doStudy() {
    const s = this.state;
    if (s.stamina < 8) {
      this.addLog("체력이 부족해 공부할 수 없습니다.");
      return;
    }
    let cost = 12;
    let usedDrink = false;
    if (s.consumables.energyDrink > 0) {
      s.consumables.energyDrink -= 1;
      cost = Math.floor(cost / 2);
      usedDrink = true;
    }
    s.stamina = Math.max(0, s.stamina - cost);
    s.focus = Math.max(0, s.focus - 3);
    let gain = 10;
    if (s.shopFlags.lecture) gain = Math.round(gain * 1.15);
    s.knowledge += gain;
    s.exp += 15;
    s.totalStudyBlocks += 1;
    this.advanceMinutes(60);
    if (s.dailyTask.type === "study") {
      s.dailyTask.progress = Math.min(
        s.dailyTask.targetMinutes,
        s.dailyTask.progress + 60
      );
    }
    this.checkLevelUp();
    this.addLog(
      "공부 1시간 — 지식 +" + gain + (usedDrink ? " (드링크 적용)" : "")
    );
    this.maybeRandomEvent();
    this.updateUI();
    this.saveGame();
  },

  doWork() {
    const s = this.state;
    if (s.stamina < 10) {
      this.addLog("체력이 부족해 알바를 갈 수 없습니다.");
      return;
    }
    s.stamina = Math.max(0, s.stamina - 15);
    s.focus = Math.max(0, s.focus - 2);
    const pay = 80 + Math.floor(Math.random() * 20);
    s.money += pay;
    s.exp += 12;
    s.totalWorkBlocks += 1;
    this.advanceMinutes(120);
    if (s.dailyTask.type === "work") {
      s.dailyTask.workCount = (s.dailyTask.workCount || 0) + 1;
      s.dailyTask.progress = Math.min(
        s.dailyTask.targetMinutes || 240,
        s.dailyTask.progress + 120
      );
    }
    this.checkLevelUp();
    this.addLog("알바 2시간 — +" + pay + "원");
    this.maybeRandomEvent();
    this.updateUI();
    this.saveGame();
  },

  doRest() {
    const s = this.state;
    s.stamina = Math.min(s.maxStamina, s.stamina + 22);
    s.focus = Math.min(100, s.focus + 6);
    this.advanceMinutes(60);
    this.addLog("휴식 1시간 — 체력·집중 회복");
    this.maybeRandomEvent();
    this.updateUI();
    this.saveGame();
  },

  doSleep() {
    const s = this.state;
    s.sleepMinutesToday = Math.min(24 * 60, s.sleepMinutesToday + 360);
    s.stamina = Math.min(s.maxStamina, s.stamina + 40);
    s.focus = Math.min(100, s.focus + 10);
    this.advanceMinutes(360);
    this.addLog("수면 6시간 — 체력 회복");
    this.maybeRandomEvent();
    this.updateUI();
    this.saveGame();
  },

  doMeal() {
    const s = this.state;
    if (s.mealsToday >= 2) {
      this.addLog("오늘 식사는 이미 2회 완료했습니다.");
      return;
    }
    let mealMin = 30;
    if (s.consumables.quickMealReady > 0) {
      s.consumables.quickMealReady -= 1;
      mealMin = 15;
    }
    s.mealsToday += 1;
    s.stamina = Math.min(s.maxStamina, s.stamina + 8);
    this.advanceMinutes(mealMin);
    this.addLog("식사 — 체력 소폭 회복 (" + mealMin + "분)");
    this.updateUI();
    this.saveGame();
  },

  maybeRandomEvent() {
    if (Math.random() > 0.14) return;
    const ev = RANDOM_EVENTS[Math.floor(Math.random() * RANDOM_EVENTS.length)];
    const modal = document.getElementById("modal-event");
    document.getElementById("event-title").textContent = ev.title;
    document.getElementById("event-desc").textContent = ev.text;
    const box = document.getElementById("event-actions");
    box.innerHTML = "";
    ev.choices.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn-primary";
      b.textContent = c.label;
      b.addEventListener("click", () => {
        c.apply(this);
        modal.classList.remove("open");
        modal.setAttribute("aria-hidden", "true");
        this.updateUI();
        this.saveGame();
      });
      box.appendChild(b);
    });
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  },

  checkLevelUp() {
    const s = this.state;
    while (s.exp >= s.level * 200) {
      s.exp -= s.level * 200;
      s.level += 1;
      s.maxStamina += 5;
      s.stamina = Math.min(s.maxStamina, s.stamina + 20);
      this.addLog("레벨 업! Lv." + s.level);
    }
  },

  checkTitles() {
    const s = this.state;
    TITLE_DEFS.forEach((t) => {
      if (s.titlesUnlocked.includes(t.id)) return;
      if (t.check(s)) {
        s.titlesUnlocked.push(t.id);
        this.addLog("칭호 획득: 「" + t.name + "」");
      }
    });
    this.updateCharacterTitle();
  },

  updateCharacterTitle() {
    const s = this.state;
    const el = document.getElementById("char-title-display");
    if (!el) return;
    if (s.titlesUnlocked.includes("veteran")) {
      el.textContent = "노련한 수험생";
    } else if (s.titlesUnlocked.includes("scholar")) {
      el.textContent = "독학 마스터";
    } else if (s.titlesUnlocked.includes("first_study")) {
      el.textContent = "열정 회계 지망생";
    } else {
      el.textContent = "회계 지망생";
    }
  },

  renderTitlesModal() {
    const ul = document.getElementById("titles-list");
    if (!ul) return;
    ul.innerHTML = "";
    const s = this.state;
    TITLE_DEFS.forEach((t) => {
      const li = document.createElement("li");
      const ok = s.titlesUnlocked.includes(t.id);
      li.className = ok ? "unlocked" : "locked";
      li.textContent = (ok ? "✓ " : "🔒 ") + t.name + " — " + t.desc;
      ul.appendChild(li);
    });
  },

  addWrongNote(entry) {
    this.state.wrongNotes.unshift({
      ...entry,
      at: new Date().toISOString(),
    });
    if (this.state.wrongNotes.length > 30) {
      this.state.wrongNotes.length = 30;
    }
  },

  renderWrongNotes() {
    const ul = document.getElementById("wrong-list");
    if (!ul) return;
    ul.innerHTML = "";
    const notes = this.state.wrongNotes;
    if (!notes.length) {
      ul.innerHTML = "<li>저장된 오답이 없습니다.</li>";
      return;
    }
    notes.forEach((n) => {
      const li = document.createElement("li");
      const q = document.createElement("div");
      q.className = "q";
      q.textContent = n.question;
      const a = document.createElement("div");
      a.textContent =
        "내 선택: " +
        (n.options[n.selected] || "?") +
        " / 정답: " +
        (n.options[n.correct] || "?");
      li.appendChild(q);
      li.appendChild(a);
      ul.appendChild(li);
    });
  },

  addLog(text) {
    const log = document.getElementById("game-log");
    if (!log) return;
    const li = document.createElement("li");
    li.textContent = "[" + this.formatClock() + "] " + text;
    log.insertBefore(li, log.firstChild);
    while (log.children.length > 40) {
      log.removeChild(log.lastChild);
    }
  },

  updateUI() {
    if (!this.state) return;
    const s = this.state;
    document.getElementById("stat-level").textContent = String(s.level);
    document.getElementById("stat-knowledge").textContent = String(s.knowledge);
    document.getElementById("stat-stamina").textContent = String(Math.round(s.stamina));
    document.getElementById("stat-max-stamina").textContent = String(s.maxStamina);
    document.getElementById("stat-focus").textContent = String(Math.round(s.focus));
    document.getElementById("stat-money").textContent = String(s.money);
    document.getElementById("game-day").textContent = String(s.day);
    document.getElementById("game-clock").textContent = this.formatClock();

    const task = s.dailyTask;
    document.getElementById("daily-task-text").textContent = task.label;
    const unitEl = document.getElementById("daily-task-unit");
    let pct = 0;
    if (task.type === "work") {
      const wc = task.workCount || 0;
      const wt = task.workTarget || 2;
      pct = Math.min(100, Math.round((wc / wt) * 100));
      document.getElementById("daily-task-current").textContent = String(wc);
      document.getElementById("daily-task-target").textContent = String(wt);
      if (unitEl) unitEl.textContent = "회";
    } else {
      const prog = task.progress || 0;
      const target = task.targetMinutes || 240;
      pct = Math.min(100, Math.round((prog / target) * 100));
      document.getElementById("daily-task-current").textContent = String(
        Math.round(prog / 60)
      );
      document.getElementById("daily-task-target").textContent = String(
        Math.round(target / 60)
      );
      if (unitEl) unitEl.textContent = "시간";
    }
    document.getElementById("daily-task-bar").style.width = pct + "%";

    const sleepH = Math.floor(s.sleepMinutesToday / 60);
    document.getElementById("sleep-hours").textContent = String(sleepH);
    document.getElementById("meal-count").textContent = String(s.mealsToday);

    const chipSleep = document.getElementById("chip-sleep");
    const chipMeal = document.getElementById("chip-meal");
    chipSleep.classList.toggle("warn", sleepH < 6);
    chipMeal.classList.toggle("warn", s.mealsToday < 2);

    this.updateCharacterTitle();
    this.checkTitles();
  },

  saveGame() {
    if (!this.user || !this.firebaseReady) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveGameImmediate(), SAVE_DEBOUNCE_MS);
  },

  async saveGameImmediate() {
    if (!this.user || !this.db || !this.state) return;
    try {
      await this.db.collection("users").doc(this.user.uid).set(
        {
          game: this.state,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    } catch (e) {
      console.error("save", e);
    }
  },
};

document.addEventListener("DOMContentLoaded", () => {
  Game.init();
});
document.addEventListener("DOMContentLoaded", () => {
  window.__gameForWorld = window.__gameForWorld || {
    state: {
      world: {
        px: 600,
        py: 450,
      },
    },
    worldPaused: false,
  };

  const tryInitWorld = () => {
    if (window.WorldGame && window.__gameForWorld) {
      window.WorldGame.init(window.__gameForWorld);
      return true;
    }
    return false;
  };

  let tries = 0;
  const interval = setInterval(() => {
    tries++;
    if (tryInitWorld() || tries > 20) clearInterval(interval);
  }, 300);
});