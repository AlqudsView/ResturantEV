import { chromium } from "playwright-core";
import { writeFileSync } from "fs";

const BASE = "http://localhost:3000";
const SHOT_DIR = "C:\\Users\\MSI\\AppData\\Local\\Temp\\claude";

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();

const results = [];

function log(step, detail = "") {
  const msg = detail ? `[${step}] ${detail}` : `[${step}]`;
  console.log(msg);
  results.push(msg);
}

// ── 1. Landing page ──────────────────────────────────────────────────────────
await page.goto(BASE, { waitUntil: "networkidle" });
await page.screenshot({ path: `${SHOT_DIR}\\01-landing.png`, fullPage: false });
log("landing", `title="${await page.title()}" url=${page.url()}`);

const adminLink = await page.locator('a[href="/login"]').first();
const employeeLink = await page.locator('a[href*="employee"]').first();
log("landing-links",
  `adminLink=${await adminLink.isVisible()} employeeLink=${await employeeLink.isVisible()}`);

// ── 2. Admin login page ──────────────────────────────────────────────────────
await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
await page.screenshot({ path: `${SHOT_DIR}\\02-admin-login.png` });
log("admin-login", `url=${page.url()}`);

const emailField = page.locator('input[type="email"]');
const passwordField = page.locator('input[type="password"]');
const submitBtn = page.locator('button[type="submit"]');

log("form-fields",
  `email=${await emailField.isVisible()} password=${await passwordField.isVisible()} submit=${await submitBtn.isVisible()}`);

// ── 3. Submit empty form (validation) ────────────────────────────────────────
await submitBtn.click();
await page.waitForTimeout(1200);
await page.screenshot({ path: `${SHOT_DIR}\\03-empty-submit.png` });
log("empty-submit", `stayed-on-login=${page.url().includes("/login")}`);

// ── 4. Wrong credentials ─────────────────────────────────────────────────────
await emailField.fill("wrong@example.com");
await passwordField.fill("wrongpassword");
await submitBtn.click();
await page.waitForTimeout(3000);
await page.screenshot({ path: `${SHOT_DIR}\\04-wrong-creds.png` });

const errorEl = page.locator('[role="alert"], .text-red-500, .text-destructive, [class*="error"]').first();
const errorVisible = await errorEl.isVisible().catch(() => false);
const errorText = errorVisible ? await errorEl.textContent() : "(no visible error element)";
log("wrong-creds", `error-visible=${errorVisible} text="${errorText?.trim()}"`);
log("wrong-creds-url", page.url());

// ── 5. Employee login page ────────────────────────────────────────────────────
await page.goto(`${BASE}/employee/login`, { waitUntil: "networkidle" });
await page.screenshot({ path: `${SHOT_DIR}\\05-employee-login.png` });
log("employee-login", `url=${page.url()}`);
const empEmail = page.locator('input[type="email"]');
log("employee-form", `email-visible=${await empEmail.isVisible()}`);

// ── 6. Forgot password ───────────────────────────────────────────────────────
await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
const forgotLink = page.locator('a[href*="forgot"]');
const forgotVisible = await forgotLink.isVisible();
log("forgot-link", `visible=${forgotVisible}`);

if (forgotVisible) {
  await forgotLink.click();
  await page.waitForURL("**/forgot-password", { timeout: 5000 }).catch(() => {});
  await page.screenshot({ path: `${SHOT_DIR}\\06-forgot-password.png` });
  log("forgot-password", `url=${page.url()}`);
}

// ── 7. Auth guard — unauthenticated access to admin ─────────────────────────
await page.goto(`${BASE}/admin/dashboard`, { waitUntil: "networkidle" });
await page.screenshot({ path: `${SHOT_DIR}\\07-auth-guard.png` });
log("auth-guard", `redirected-to=${page.url()}`);

// ── Summary ───────────────────────────────────────────────────────────────────
console.log("\n=== SUMMARY ===");
results.forEach(r => console.log(r));
writeFileSync(`${SHOT_DIR}\\test-results.json`, JSON.stringify(results, null, 2));

await browser.close();
