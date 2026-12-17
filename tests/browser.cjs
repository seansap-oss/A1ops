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
      for (const mode of ["Dark", "Light", "System"]) {
        await p
          .getByLabel("Color theme")
          .first()
          .selectOption(mode.toLowerCase());
        await p.waitForFunction(
          (m) => document.documentElement.dataset.theme === m,
          mode === "System" ? "light" : mode.toLowerCase(),
        );
        assert.equal(
          await p.evaluate(() => document.documentElement.scrollWidth),
          360,
        );
      }
      console.log(route, "3 themes and mobile width passed");
    }

    await p.getByText("Upcoming jobs").waitFor();
    await p.locator(".dock").getByText("My pay").click();
    await p.getByText("Current monthly pay").waitFor();
    await p.locator(".dock").getByText("Chat").click();
    await p.getByPlaceholder("Type a message").fill("Field check");
    await p.getByLabel("Send message").click();
    await p.getByText("Field check", { exact: false }).first().waitFor();
    await p.locator(".dock").getByText("More").click();
    await p
      .locator("main.space")
      .getByText("Fleet operations", { exact: true })
      .click();
    await p.getByText("Share duty location").click();
    await p.getByText("Tasks locked", { exact: false }).waitFor();
    console.log("GPS denied, tasks locked");
    await p.locator(".dock").getByText("More").click();
    await p.locator("main.space").getByText("Radio", { exact: true }).click();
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
    await p.locator(".dock").getByText("More").click();
    await p.locator("main.space").getByText("Queue", { exact: true }).click();
    await p.locator("audio").waitFor();
    await p.locator("audio").evaluate((a) => a.play());
    console.log("Opus upload, dispatch and playback passed");
    await p.goto("http://127.0.0.1:4177/company");
    await p.locator(".dock").getByText("Staff").click();
    await p.locator(".orgbox").first().waitFor();
    assert.equal(await p.locator(".orgbox").count(), 42);
    await p.getByText("Add box").click();
    await p.getByLabel("name", { exact: true }).fill("Clinic");
    await p.getByText("Save changes").click();
    await p.locator("dialog").waitFor({ state: "hidden" });
    await p.reload();
    await p.getByText("List", { exact: true }).click();
    await p
      .locator(".directory button")
      .filter({ hasText: "Clinic" })
      .first()
      .waitFor();
    console.log("Hierarchy persisted");
    await p.locator(".directory button").filter({ hasText: "Clinic" }).click();
    await p.getByText("Add person").click();
    await p.getByLabel("name", { exact: true }).fill("Tester");
    await p.getByText("Save changes").click();
    await p.locator("dialog").waitFor({ state: "hidden" });
    await p.locator(".split").getByText("Assign job").click();
    await p.locator("input[name=title]").fill("Site test");
    await p.locator("input[name=place]").fill("Clinic");
    await p.getByText("Save job").click();
    await p.getByText("Site test").first().waitFor();
    console.log("Assignment passed");
    await p.getByLabel("Menu", { exact: true }).click();
    await p.getByText("Inventory, POS & finance").click();
    await p.getByText("ERP modules", { exact: true }).click();
    await p.getByText("QR Catalog", { exact: false }).click();
    await p.getByLabel("Customer / machine").fill("Test machine");
    await p.getByText("Reserve on job card").click();
    await p.getByText("Saved", { exact: false }).waitFor();
    await p.getByText("Repair-to-POS", { exact: false }).click();
    await p.getByText("Complete repair", { exact: false }).click();
    await p.getByText("Approve Payment", { exact: false }).click();
    await p.getByText("Paid ₹1475", { exact: false }).waitFor();
    console.log("ERP checkout passed");
    await p.getByText("← Overview").click();
    await p
      .locator(".erp .metrics button")
      .first()
      .getByText("₹1,475")
      .waitFor();
    await p.getByText("New transaction", { exact: true }).click();
    await p.locator("dialog select[name=type]").selectOption("Expense");
    await p.locator("dialog input[name=amount]").fill("175");
    await p.locator("dialog input[name=note]").fill("Delivery");
    await p
      .locator("dialog button[type=submit],dialog form button")
      .last()
      .click();
    await p
      .locator(".erp .metrics button")
      .nth(4)
      .getByText("₹1,300")
      .waitFor();
    console.log("POS and manual expenses reconciled");
    await p.locator(".dock").getByText("Calendar").click();
    await p.locator(".planner").getByText("Month", { exact: true }).click();
    await p.locator(".month .float-right").nth(13).click();
    await p.getByText("Personal reminder", { exact: true }).click();
    await p.locator("dialog [name=title]").fill("Review numbers");
    await p.locator("dialog select").selectOption("Weekly");
    await p.getByText("Save reminder").click();
    await p.locator(".month .personal").first().waitFor({ state: "attached" });
    await p.locator(".switcher").getByText("Reminders").click();
    await p.getByText("Review numbers").click();
    await p.getByText("Save reminder").click();
    await p.locator("dialog").waitFor({ state: "hidden" });
    for (const width of [360, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 820 });
      for (const view of ["Year", "Month", "Week", "List", "Day"]) {
        await p.locator(".switcher").getByText(view, { exact: true }).click();
        assert.equal(
          await p.evaluate(() => document.documentElement.scrollWidth),
          width,
          view + " " + width,
        );
      }
    }
    console.log(
      "Calendar views, recurring reminder and responsive widths passed",
    );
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
