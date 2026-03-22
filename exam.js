/**
 * 시험 시스템 — 객관식 5문항, 제한 시간, 점수·보상·오답노트
 */
(function () {
  const EXAM_QUESTIONS = [
    {
      q: "재무상태표에서 자산, 부채, 자본의 관계로 옳은 것은?",
      options: [
        "자산 = 부채 - 자본",
        "자산 = 부채 + 자본",
        "자산 + 부채 = 자본",
        "자본 = 자산 + 부채",
      ],
      correct: 1,
    },
    {
      q: "복식부기에서 차변에 기록되는 것은?",
      options: ["수익", "비용", "부채", "자본"],
      correct: 1,
    },
    {
      q: "현금흐름표에서 영업활동 현금흐름에 해당하는 예는?",
      options: [
        "유형자산 취득",
        "차입금 상환",
        "이자의 수취",
        "유상증자",
      ],
      correct: 2,
    },
    {
      q: "감가상각비가 손익계산서에 미치는 영향은?",
      options: [
        "수익 증가",
        "비용 증가로 당기순이익 감소",
        "자산 순액 증가",
        "부채 감소",
      ],
      correct: 1,
    },
    {
      q: "수익인식 시점(기준)으로 가장 일반적인 개념은?",
      options: [
        "현금 수령 시점",
        "재화나 용역의 통제 이전 시점",
        "세금 신고 시점",
        "계약 체결 시점",
      ],
      correct: 1,
    },
  ];

  let timerId = null;
  let endTime = 0;
  let answers = [];
  let gameRef = null;
  let examFinished = false;

  const EXAM_SECONDS = 180;

  function init(game) {
    gameRef = game;
    const back = document.getElementById("exam-back");
    if (back) {
      back.addEventListener("click", () => {
        if (timerId) clearInterval(timerId);
        timerId = null;
        game.showScreen("game");
      });
    }
  }

  function startExam() {
    if (!gameRef || !gameRef.state) return;
    examFinished = false;
    answers = new Array(EXAM_QUESTIONS.length).fill(null);
    const body = document.getElementById("exam-body");
    const resultEl = document.getElementById("exam-result");
    if (resultEl) {
      resultEl.classList.add("hidden");
      resultEl.innerHTML = "";
    }
    if (!body) return;

    body.innerHTML = "";
    EXAM_QUESTIONS.forEach((item, idx) => {
      const wrap = document.createElement("div");
      wrap.className = "exam-q";
      wrap.innerHTML = "<p>" + (idx + 1) + ". " + item.q + "</p>";
      const opts = document.createElement("div");
      opts.className = "exam-options";
      item.options.forEach((opt, oi) => {
        const id = "q" + idx + "o" + oi;
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "radio";
        input.name = "q" + idx;
        input.value = String(oi);
        input.id = id;
        input.addEventListener("change", () => {
          answers[idx] = oi;
        });
        const span = document.createElement("span");
        span.textContent = opt;
        label.appendChild(input);
        label.appendChild(span);
        opts.appendChild(label);
      });
      wrap.appendChild(opts);
      body.appendChild(wrap);
    });

    const submit = document.createElement("button");
    submit.type = "button";
    submit.className = "btn btn-primary exam-submit";
    submit.textContent = "제출하기";
    submit.addEventListener("click", () => finishExam());
    body.appendChild(submit);

    endTime = Date.now() + EXAM_SECONDS * 1000;
    if (timerId) clearInterval(timerId);
    timerId = setInterval(updateTimer, 250);
    updateTimer();
  }

  function updateTimer() {
    const el = document.getElementById("exam-timer");
    if (!el) return;
    const left = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
    const m = Math.floor(left / 60);
    const s = left % 60;
    el.textContent =
      "남은 시간: " + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
    if (left <= 0) {
      clearInterval(timerId);
      timerId = null;
      finishExam(true);
    }
  }

  function finishExam(timeUp) {
    if (examFinished) return;
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    if (!gameRef || !gameRef.state) return;
    examFinished = true;

    let correct = 0;
    EXAM_QUESTIONS.forEach((item, idx) => {
      const sel = answers[idx];
      if (sel === item.correct) correct++;
      else if (sel !== null && sel !== undefined) {
        gameRef.addWrongNote({
          question: item.q,
          options: item.options.slice(),
          selected: sel,
          correct: item.correct,
        });
      }
    });

    let score = Math.round((correct / EXAM_QUESTIONS.length) * 100);
    if (gameRef.state.shopFlags.calculator) {
      score = Math.min(100, Math.round(score * 1.1));
    }

    const bonusKnowledge = correct * 8 + (timeUp ? 0 : 5);
    const bonusMoney = correct * 40 + (correct === EXAM_QUESTIONS.length ? 200 : 0);
    const bonusExp = correct * 25 + 20;

    gameRef.state.knowledge += bonusKnowledge;
    gameRef.state.money += bonusMoney;
    gameRef.state.exp += bonusExp;
    if (gameRef.checkLevelUp) gameRef.checkLevelUp();

    gameRef.addLog(
      (timeUp ? "[시간 종료] " : "") +
        "시험 결과: " +
        correct +
        "/" +
        EXAM_QUESTIONS.length +
        " 정답, 점수 " +
        score +
        "점 — 지식 +" +
        bonusKnowledge +
        ", 돈 +" +
        bonusMoney
    );

    if (correct === EXAM_QUESTIONS.length) {
      gameRef.state.examPerfectOnce = true;
    }

    gameRef.checkTitles && gameRef.checkTitles();

    const body = document.getElementById("exam-body");
    const resultEl = document.getElementById("exam-result");
    if (body) body.innerHTML = "";
    if (resultEl) {
      resultEl.classList.remove("hidden");
      resultEl.innerHTML =
        '<div class="result-box card">' +
        "<h3>시험 결과</h3>" +
        "<p>점수: <strong>" +
        score +
        "</strong>점</p>" +
        "<p>정답: " +
        correct +
        " / " +
        EXAM_QUESTIONS.length +
        "</p>" +
        "<p>보상: 지식 +" +
        bonusKnowledge +
        ", 돈 +" +
        bonusMoney +
        "원</p>" +
        '<button type="button" class="btn btn-primary btn-block" id="exam-result-close">메인으로</button>' +
        "</div>";
      const closeBtn = document.getElementById("exam-result-close");
      if (closeBtn) {
        closeBtn.addEventListener("click", () => {
          gameRef.showScreen("game");
          gameRef.updateUI && gameRef.updateUI();
          gameRef.saveGame && gameRef.saveGame();
        });
      }
    }
  }

  window.ExamModule = {
    init,
    startExam,
    EXAM_QUESTIONS,
  };
})();
