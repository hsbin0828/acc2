/**
 * Phaser 3 — CLEAN FIXED WORLD (FULL REWRITE SAFE)
 */

(function () {
  const PLAYER_FALLBACK_URL =
    "https://labs.phaser.io/assets/sprites/phaser-dude.png";

  const PLAYER_DATA_URI =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

  const MAP = {
    w: 1200,
    h: 900,
    walls: [
      { x: 0, y: 0, w: 1200, h: 20 },
      { x: 0, y: 880, w: 1200, h: 20 },
      { x: 0, y: 0, w: 20, h: 900 },
      { x: 1180, y: 0, w: 20, h: 900 },
      { x: 380, y: 120, w: 440, h: 24 },
      { x: 380, y: 380, w: 180, h: 20 },
      { x: 640, y: 380, w: 180, h: 20 },
      { x: 560, y: 520, w: 80, h: 200 },
    ],
    zones: [
      { id: "library", x: 60, y: 160, w: 200, h: 150, label: "도서관", action: "study" },
      { id: "store", x: 940, y: 160, w: 200, h: 150, label: "편의점", action: "work" },
      { id: "home", x: 60, y: 620, w: 200, h: 150, label: "집", action: "sleep" },
      { id: "park", x: 940, y: 620, w: 200, h: 150, label: "공원", action: "rest" },
      { id: "diner", x: 520, y: 700, w: 160, h: 120, label: "식당", action: "meal" },
    ],
  };

  const SPEED = 220;

  let gameRef = null;
  let phaserGame = null;

  class MainScene extends Phaser.Scene {
    constructor() {
      super({ key: "MainScene" });
    }

    preload() {
      this.load.crossOrigin = "anonymous";
      this.load.image("player", "assets/player.png");
      this.load.image("player_fallback", PLAYER_FALLBACK_URL);
      this.load.image("player_pixel", PLAYER_DATA_URI);
    }

    create() {
      gameRef = window.__gameForWorld;
      this.gameRef = gameRef;

      // 🔥 배경 (이거 없으면 "빈 화면처럼 보임")
      this.add.rectangle(
        MAP.w / 2,
        MAP.h / 2,
        MAP.w,
        MAP.h,
        0x0f172a
      );

      let texKey = "player";

      if (!this.textures.exists("player")) {
        texKey = this.textures.exists("player_fallback")
          ? "player_fallback"
          : "player_pixel";
      }

      const ws = this.gameRef?.state?.world || {};
      const x = typeof ws.px === "number" ? ws.px : MAP.w / 2;
      const y = typeof ws.py === "number" ? ws.py : MAP.h / 2;

      this.player = this.physics.add.sprite(x, y, texKey);
      this.player.setCollideWorldBounds(true);

      // world bounds
      this.physics.world.setBounds(0, 0, MAP.w, MAP.h);

      // camera bounds + follow (🔥 핵심)
      this.cameras.main.setBounds(0, 0, MAP.w, MAP.h);
      this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
      this.cameras.main.setZoom(1);

      // input
      this.keys = this.input.keyboard.addKeys({
        up: Phaser.Input.Keyboard.KeyCodes.W,
        down: Phaser.Input.Keyboard.KeyCodes.S,
        left: Phaser.Input.Keyboard.KeyCodes.A,
        right: Phaser.Input.Keyboard.KeyCodes.D,
      });

      // walls
      this.wallGroup = this.physics.add.staticGroup();

      MAP.walls.forEach((w) => {
        const r = this.add.rectangle(
          w.x + w.w / 2,
          w.y + w.h / 2,
          w.w,
          w.h,
          0x64748b
        );

        this.physics.add.existing(r, true);
        this.wallGroup.add(r);
      });

      this.physics.add.collider(this.player, this.wallGroup);

      window.focus();
    }

    update() {
      if (!this.player?.body || !this.keys) return;

      let vx = 0;
      let vy = 0;

      if (this.keys.left.isDown) vx -= 1;
      if (this.keys.right.isDown) vx += 1;
      if (this.keys.up.isDown) vy -= 1;
      if (this.keys.down.isDown) vy += 1;

      const len = Math.hypot(vx, vy);

      if (len > 0) {
        vx = (vx / len) * SPEED;
        vy = (vy / len) * SPEED;
      }

      this.player.body.setVelocity(vx, vy);

      // sync state
      if (this.gameRef?.state?.world) {
        this.gameRef.state.world.px = this.player.x;
        this.gameRef.state.world.py = this.player.y;
      }
    }
  }

  window.WorldGame = {
    MAP,

    init(game) {
      gameRef = game;
      window.__gameForWorld = game;

      const config = {
        type: Phaser.AUTO,
        parent: "phaser-game",

        // 🔥 중요: 화면 꽉 채우기
        width: window.innerWidth,
        height: window.innerHeight,

        backgroundColor: "#0f172a",

        physics: {
          default: "arcade",
          arcade: { gravity: { y: 0 }, debug: false },
        },

        scene: MainScene,
      };

      if (phaserGame) phaserGame.destroy(true);

      phaserGame = new Phaser.Game(config);
    },
  };
})();
MAP.zones.forEach((z) => {
  const zone = this.add.rectangle(
    z.x + z.w / 2,
    z.y + z.h / 2,
    z.w,
    z.h,
    0x1e293b,
    0.4
  );

  this.physics.add.existing(zone, true);

  const label = this.add.text(
    z.x + z.w / 2,
    z.y + z.h / 2,
    z.label,
    {
      fontSize: "16px",
      color: "#ffffff",
    }
  ).setOrigin(0.5);

  zone.label = label;
});