const { chromium } = require("playwright");
const { spawn } = require("child_process");
const path = require("path");
const assert = require("node:assert/strict");
const start = (app, args) =>
  spawn(process.execPath, args, {
    cwd: path.resolve(__dirname, "../apps/" + app),
    env: {
      ...process.env,
      NODE_ENV: "test",
      DATABASE_URL: "",
      AUTH_ENFORCE: "false",
      PORT: "4176",
      LOCAL_DB: "memory://",
      CORS_ORIGIN: "http://127.0.0.1:4177",
      API_PROXY: "http://127.0.0.1:4176",
    },
    windowsHide: true,
    stdio: "inherit",
  });
const api = start("api", ["dist/index.js"]),
  vite = start("web", [
    "node_modules/vite/bin/vite.js",
    "--host",
    "127.0.0.1",
    "--port",
    "4177",
  ]);
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--use-fake-device-for-media-stream"],
  });
  try {
    await new Promise((r) =>
      api.stdout ? api.stdout.once("data", r) : setTimeout(r, 8500),
    );
    const p = await browser.newPage({
      viewport: { width: 360, height: 800 },
      permissions: [],
    });
    p.setDefaultTimeout(18000);
    p.on("pageerror", console.error);
    p.on("response", (r) => {
      if (r.status() >= 400) console.log(r.status(), r.url());
    });
    for (const route of ["admin", "landing", "company", "app"]) {
      await p.goto("http://127.0.0.1:4177/" + route);
      for (const mode of ["Dark", "Light", "Black"]) {
        await p.getByLabel(mode, { exact: true }).click();
        await p.waitForFunction(
          (m) => document.documentElement.dataset.theme === m,
          mode.toLowerCase(),
        );
        assert.equal(
          await p.evaluate(() => document.documentElement.scrollWidth),
          360,
        );
      }
      console.log(route, "3 themes and mobile width passed");
    }
    await p.getByText("Share duty location").click();
    await p.getByText("Fleet/Ops").click();
    await p.getByText("Tasks locked", { exact: false }).waitFor();
    console.log("GPS denied, tasks locked");
    await p.getByText("Radio", { exact: true }).click();
    const talk = async () => {
      await p.getByText("Hold to Talk").hover();
      await p.mouse.down();
      await p.waitForTimeout(1100);
      await p.mouse.up();
    };
    await talk();
    await p.getByText("Microphone unavailable", { exact: false }).waitFor();
    console.log("Denied microphone handled");
    await p.context().grantPermissions(["microphone"]);
    await talk();
    await p.getByText("Dispatch audio").click();
    await p.waitForTimeout(700);
    await p.getByText("Queue (").click();
    await p.locator("audio").waitFor();
    await p.locator("audio").evaluate((a) => a.play());
    console.log("Opus upload, dispatch and playback passed");
    await p.goto("http://127.0.0.1:4177/company");
    await p.getByText("QR Catalog", { exact: false }).click();
    await p.getByLabel("Customer / machine").fill("Test machine");
    await p.getByText("Reserve on job card").click();
    await p.getByText("Saved", { exact: false }).waitFor();
    await p.getByText("Repair-to-POS", { exact: false }).click();
    await p.getByText("Complete repair", { exact: false }).click();
    await p.getByText("Approve Payment", { exact: false }).click();
    await p.getByText("Paid ₹1475", { exact: false }).waitFor();
    console.log("ERP checkout passed");
  } finally {
    await browser.close();
  }
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => {
    api.kill();
    vite.kill();
  });
