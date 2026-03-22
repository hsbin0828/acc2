/**
 * 상점 시스템 — 아이템 정의 및 구매 처리
 * Game 전역 객체와 연동 (game.js에서 주입)
 */
(function () {
  const SHOP_ITEMS = [
    {
      id: "energy_drink",
      name: "에너지 드링크",
      price: 200,
      desc: "다음 공부 1회 체력 소모가 절반으로 줄어듭니다.",
    },
    {
      id: "quick_meal",
      name: "간편식",
      price: 150,
      desc: "식사 소요 시간이 15분으로 줄어듭니다. (다음 식사 1회)",
    },
    {
      id: "calculator",
      name: "고급 계산기",
      price: 500,
      desc: "시험 점수에 +10% 보너스 (영구)",
    },
    {
      id: "lecture",
      name: "명강사 강의",
      price: 800,
      desc: "공부 시 지식 획득량 +15% (영구)",
    },
  ];

  function getItem(id) {
    return SHOP_ITEMS.find((i) => i.id === id);
  }

  function renderShopList(game) {
    const ul = document.getElementById("shop-list");
    const moneyEl = document.getElementById("shop-money-display");
    if (!ul || !game || !game.state) return;

    moneyEl.textContent = String(game.state.money);
    ul.innerHTML = "";

    SHOP_ITEMS.forEach((item) => {
      const li = document.createElement("li");
      li.className = "shop-item";
      const perm = ownedPermanent(item.id, game.state);
      const canBuy = game.state.money >= item.price && !perm;

      li.innerHTML =
        "<h3>" +
        item.name +
        "</h3>" +
        "<p>" +
        item.desc +
        "</p>" +
        "<p><strong>" +
        item.price +
        "원</strong>" +
        (perm ? " <span style='color:#3d7c5f'>(영구 보유)</span>" : "") +
        "</p>";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-primary";
      btn.textContent = perm ? "이미 보유" : "구매";
      btn.disabled = !canBuy || perm;
      btn.addEventListener("click", () => {
        if (buy(game, item.id)) {
          renderShopList(game);
          game.updateUI && game.updateUI();
          game.saveGame && game.saveGame();
        }
      });
      li.appendChild(btn);
      ul.appendChild(li);
    });
  }

  function ownedPermanent(id, state) {
    if (id === "calculator") return state.shopFlags.calculator;
    if (id === "lecture") return state.shopFlags.lecture;
    return false;
  }

  function buy(game, itemId) {
    const item = getItem(itemId);
    if (!item || !game.state) return false;
    const s = game.state;

    if (ownedPermanent(itemId, s) && (itemId === "calculator" || itemId === "lecture")) {
      game.addLog && game.addLog("이미 보유한 영구 아이템입니다.");
      return false;
    }

    if (s.money < item.price) {
      game.addLog && game.addLog("돈이 부족합니다.");
      return false;
    }

    s.money -= item.price;

    switch (itemId) {
      case "energy_drink":
        s.consumables.energyDrink += 1;
        game.addLog && game.addLog("에너지 드링크를 구매했습니다.");
        break;
      case "quick_meal":
        s.consumables.quickMealReady += 1;
        game.addLog && game.addLog("간편식을 구매했습니다.");
        break;
      case "calculator":
        s.shopFlags.calculator = true;
        game.addLog && game.addLog("고급 계산기를 구매했습니다.");
        break;
      case "lecture":
        s.shopFlags.lecture = true;
        game.addLog && game.addLog("명강사 강의를 구매했습니다.");
        break;
      default:
        return false;
    }

    return true;
  }

  window.ShopModule = {
    SHOP_ITEMS,
    renderShopList,
    buy,
    getItem,
  };
})();
