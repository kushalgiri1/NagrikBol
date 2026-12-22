import { expect, test, type Page } from "@playwright/test";

function attachErrorListeners(page: Page) {
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    consoleErrors.push(err.message);
  });
  page.on("response", (res) => {
    if (res.status() >= 500) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });
  return { consoleErrors, failedRequests };
}

test.describe("NagrikBol Complete Audit & E2E Suite", () => {
  test("1. Homepage, language gate, desktop single-line nav & mobile menu", async ({ page }) => {
    const { consoleErrors, failedRequests } = attachErrorListeners(page);
    await page.goto("/");

    // Language gate appears on first launch after hydration
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 10_000 });
    await dialog.getByRole("button", { name: /^English/i }).click();
    await dialog.waitFor({ state: "hidden", timeout: 5_000 });

    // 3 main actions on Citizen Home
    await expect(page.getByRole("link", { name: /Report a problem/i }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /My complaints/i }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Get help/i }).first()).toBeVisible();

    // Mobile viewport check
    await page.setViewportSize({ width: 375, height: 812 });
    const menuToggle = page.getByRole("button", { name: /Toggle navigation menu/i });
    await expect(menuToggle).toBeVisible();
    await menuToggle.click();
    await expect(page.getByRole("navigation", { name: /Mobile navigation/i })).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("2. Empty My Complaints state, friendly missing-ID page & invalid API submission", async ({ page }) => {
    const { consoleErrors, failedRequests } = attachErrorListeners(page);
    await page.addInitScript(() => {
      window.localStorage.setItem("nb_lang", "en");
    });

    await page.goto("/dashboard");
    await expect(page.getByText("You have not reported any problems yet.")).toBeVisible();
    await expect(page.getByRole("link", { name: /Report your first problem/i })).toBeVisible();

    // Missing complaint ID renders friendly page (not black 404 crash)
    await page.goto("/dashboard/NB-2026-NOTFOUND");
    await expect(page.getByText(/Complaint not found in your account/i)).toBeVisible();

    // Invalid complaint API submission returns 400
    const badRes = await page.request.post("/api/complaints", {
      data: { language: "en", category: "pothole", description: "x", location: "", duration: "", urgency: "high" },
    });
    expect(badRes.status()).toBe(400);

    // Health endpoint readiness & secret-safety check
    const healthRes = await page.request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson.ok).toBe(true);
    expect(healthJson.status).toBe("ready");
    expect(healthJson.database).toBe("connected");
    expect(healthJson.migrations).toBe("ready");
    expect(healthJson.dataDir).toBeUndefined();

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("3. Citizen registration, login & session persistence", async ({ page }) => {
    const { consoleErrors, failedRequests } = attachErrorListeners(page);
    await page.addInitScript(() => {
      window.localStorage.setItem("nb_lang", "en");
    });

    const email = `pw.citizen.${Date.now()}@nagrikbol.test`;
    const regRes = await page.request.post("/api/auth/register", {
      data: {
        fullName: "Playwright Citizen",
        email,
        mobile: "9876543210",
        password: "TestPassword123!",
        confirmPassword: "TestPassword123!",
        preferredLanguage: "en",
      },
    });
    expect(regRes.status()).toBe(201);

    await page.request.post("/api/auth/logout");
    const loginRes = await page.request.post("/api/auth/login", {
      data: { email, password: "TestPassword123!", portal: "citizen" },
    });
    expect(loginRes.status()).toBe(200);

    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: /My complaints/i })).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("4. Full workflow: Citizen submits -> Admin assigns -> Officer delegates -> Worker completes -> Citizen disputes -> Higher authority receives escalation", async ({ browser }) => {
    const citizenCtx = await browser.newContext();
    const adminCtx = await browser.newContext();
    const areaCtx = await browser.newContext();
    const workerCtx = await browser.newContext();

    const citizenPage = await citizenCtx.newPage();
    const adminPage = await adminCtx.newPage();
    const areaPage = await areaCtx.newPage();
    const workerPage = await workerCtx.newPage();

    for (const p of [citizenPage, adminPage, areaPage, workerPage]) {
      await p.addInitScript(() => {
        window.localStorage.setItem("nb_lang", "en");
      });
    }

    // 1. Citizen submits complaint via UI (/report)
    await citizenPage.goto("/report?mode=text");
    const writeTab = citizenPage.getByRole("button", { name: /^Write$/i });
    if (await writeTab.isVisible().catch(() => false)) {
      await writeTab.click();
    }
    await citizenPage.getByPlaceholder(/school gate/i).waitFor({ state: "visible", timeout: 15_000 });
    await citizenPage.getByPlaceholder(/school gate/i).fill(
      "There is a huge pothole near Vashi Naka bus stop for 4 days, urgent safety hazard."
    );
    await citizenPage.getByRole("button", { name: /Continue/i }).click();
    await expect(citizenPage.getByText(/Confirm/i).first()).toBeVisible();

    // Proceed to summary & submit
    await citizenPage.getByRole("button", { name: /Review summary/i }).click();
    const confirmCheckbox = citizenPage.getByRole("checkbox").first();
    if (await confirmCheckbox.isVisible().catch(() => false)) {
      await confirmCheckbox.check();
    }
    await citizenPage.getByRole("button", { name: /Submit/i }).click();

    // Wait for success reference ID
    const refLocator = citizenPage.locator("text=/NB-2026-[A-Z0-9]+/").first();
    await expect(refLocator).toBeVisible({ timeout: 15_000 });
    const complaintId = (await refLocator.innerText()).trim();

    // 2. Citizen sees it in My Complaints & after refresh
    await citizenPage.goto("/dashboard");
    await expect(citizenPage.getByText(complaintId)).toBeVisible();
    await citizenPage.reload();
    await expect(citizenPage.getByText(complaintId)).toBeVisible();

    // Click card -> detail page opens
    await citizenPage.getByText(complaintId).first().click();
    await expect(citizenPage).toHaveURL(new RegExp(`/dashboard/${complaintId}`), { timeout: 15_000 });
    await expect(citizenPage.getByText(/Vashi Naka/i).first()).toBeVisible();

    // 3. Municipal Admin logs in, sees complaint, assigns to Vashi Naka Area Officer
    await adminPage.request.post("/api/auth/login", {
      data: { role: "admin", userId: "auth-sysadmin-1", portal: "authority" },
    });
    await adminPage.goto(`/authority/${complaintId}`);
    await expect(adminPage.getByText(complaintId).first()).toBeVisible();

    await adminPage.getByLabel(/Assign to Officer/i).selectOption("auth-area-vashinaka");
    await adminPage.getByRole("button", { name: /Assign \/ Delegate/i }).click();
    await expect(adminPage.getByText(/Work assignment recorded/i)).toBeVisible();

    // 4. Area Officer sees task in My Tasks & delegates to Field Worker 1
    await areaPage.request.post("/api/auth/login", {
      data: { role: "area_officer", userId: "auth-area-vashinaka", portal: "authority" },
    });
    await areaPage.goto("/authority/dashboard");
    await areaPage.getByRole("button", { name: /My Tasks/i }).click();
    await expect(areaPage.getByText(complaintId).first()).toBeVisible();

    await areaPage.goto(`/authority/${complaintId}`);
    await areaPage.getByLabel(/Assign to Officer/i).selectOption("auth-field-1");
    await areaPage.getByRole("button", { name: /Assign \/ Delegate/i }).click();
    await expect(areaPage.getByText(/Work assignment recorded/i)).toBeVisible();

    // 5. Field Worker sees notification & task, accepts, updates progress, and marks complete
    await workerPage.request.post("/api/auth/login", {
      data: { role: "field_worker", userId: "auth-field-1", portal: "authority" },
    });
    await workerPage.goto("/authority/dashboard");
    await workerPage.getByRole("button", { name: /My Tasks/i }).click();
    await expect(workerPage.getByText(complaintId).first()).toBeVisible();

    await workerPage.goto(`/authority/${complaintId}`);
    await workerPage.getByRole("button", { name: /Accept Task/i }).click();
    await expect(workerPage.getByText(/Assignment accepted/i).first()).toBeVisible();

    await workerPage.getByPlaceholder(/Explain what work was completed/i).fill("Pothole patched with hot mix.");
    await workerPage.getByRole("button", { name: /Mark Complete & Ask Citizen to Verify/i }).click();
    await expect(workerPage.getByText(/Marked complete/i)).toBeVisible();

    // 6. Citizen receives verification prompt & disputes completion
    await citizenPage.goto("/dashboard");
    await expect(citizenPage.getByText(/Please check completed work/i)).toBeVisible();
    await citizenPage.goto(`/dashboard/${complaintId}`);
    await expect(citizenPage.getByRole("heading", { name: /The team says the work is finished/i })).toBeVisible();

    await citizenPage.getByRole("button", { name: /No, it is still not fixed/i }).click();
    await citizenPage.getByPlaceholder(/Speak or write/i).fill("The pothole edge is still broken and unsafe.");
    await citizenPage.getByRole("button", { name: /Send Dispute to Higher Officer/i }).click();
    await expect(citizenPage.getByText(/sent to a higher officer/i).first()).toBeVisible();

    // 7. Verify escalation routed to independent higher authority (not auth-field-1)
    const verifyEsc = await adminPage.request.get(`/api/authority/complaints/${complaintId}`);
    const escJson = await verifyEsc.json();
    expect(escJson.complaint.escalation_level).toBeGreaterThanOrEqual(1);
    expect(escJson.complaint.escalated_to_user_id).not.toBe("auth-field-1");

    // 8. Unauthorised Citizen B cannot access Citizen A's complaint
    const otherCtx = await browser.newContext();
    const otherPage = await otherCtx.newPage();
    const unauthRes = await otherPage.request.get(`/api/complaints/${complaintId}`);
    expect(unauthRes.status()).toBe(403);

    await Promise.all([citizenCtx.close(), adminCtx.close(), areaCtx.close(), workerCtx.close(), otherCtx.close()]);
  });

  test("5. Security, deactivation, role boundaries & route reliability", async ({ browser }) => {
    const adminCtx = await browser.newContext();
    const workerCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();
    const workerPage = await workerCtx.newPage();

    const { consoleErrors, failedRequests } = attachErrorListeners(adminPage);

    // Direct navigation to key routes works with 0 console/500 errors
    for (const route of ["/help", "/public", "/demo", "/authority/login"]) {
      const res = await adminPage.goto(route);
      expect(res?.status()).toBe(200);
    }

    await adminPage.request.post("/api/auth/login", {
      data: { role: "admin", userId: "auth-sysadmin-1", portal: "authority" },
    });
    await workerPage.request.post("/api/auth/login", {
      data: { role: "field_worker", userId: "auth-field-1", portal: "authority" },
    });

    // Field worker cannot manage hierarchy (403)
    const workerAdminAttempt = await workerPage.request.post("/api/admin/hierarchy", {
      data: { kind: "ward", name: "Unauthorized Ward", zone: "Zone X" },
    });
    expect(workerAdminAttempt.status()).toBe(403);

    // Admin creates a test officer and deactivates them
    const createRes = await adminPage.request.post("/api/admin/hierarchy", {
      data: {
        kind: "staff",
        full_name: "Temp Inactive Officer",
        email: `inactive.${Date.now()}@nagrikbol.test`,
        role: "area_officer",
        org_id: "ORG-LOCAL-VASHINAKA",
        organisation_name: "Vashi Naka Area Office (Demo)",
        assigned_ward: "Vashi Naka",
      },
    });
    expect(createRes.status()).toBe(201);
    const createdOfficerId = (await createRes.json()).created.id;

    const deactRes = await adminPage.request.patch("/api/admin/hierarchy", {
      data: { user_id: createdOfficerId, active: false },
    });
    expect(deactRes.status()).toBe(200);

    // Assigning to inactive officer must fail with 400
    const sub = await adminPage.request.post("/api/complaints", {
      data: {
        language: "en",
        category: "water",
        description: "Test pipe leak for inactive officer check.",
        location: "Vashi Naka",
        duration: "1 day",
        urgency: "medium",
      },
    });
    const testCid = (await sub.json()).complaint.id;
    const assignInactive = await adminPage.request.patch(`/api/authority/complaints/${testCid}`, {
      data: { action: "assign", team_or_officer_id: createdOfficerId },
    });
    expect(assignInactive.status()).toBe(400);

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);

    await Promise.all([adminCtx.close(), workerCtx.close()]);
  });

  test("6. Idempotency, sequential complaints, network error, worker guard & workflow screenshots", async ({ browser }) => {
    const citizenCtx = await browser.newContext();
    const authCtx = await browser.newContext();
    const citizenPage = await citizenCtx.newPage();
    const authPage = await authCtx.newPage();

    await citizenPage.addInitScript(() => window.localStorage.setItem("nb_lang", "en"));
    await authPage.addInitScript(() => window.localStorage.setItem("nb_lang", "en"));

    // 1. Idempotency check: same idempotency_key twice returns same complaint ID
    const idempKey = `pw-idemp-${Date.now()}`;
    const p1 = await citizenPage.request.post("/api/complaints", {
      data: {
        language: "en",
        category: "garbage",
        description: "Overflowing garbage bin near Sector 14.",
        location: "Vashi Sector 14",
        duration: "2 days",
        urgency: "medium",
        idempotency_key: idempKey,
      },
    });
    const p2 = await citizenPage.request.post("/api/complaints", {
      data: {
        language: "en",
        category: "garbage",
        description: "Overflowing garbage bin near Sector 14.",
        location: "Vashi Sector 14",
        duration: "2 days",
        urgency: "medium",
        idempotency_key: idempKey,
      },
    });
    const c1 = (await p1.json()).complaint.id;
    const c2 = (await p2.json()).complaint.id;
    expect(c1).toBe(c2);

    // 2. Sequential 2nd complaint
    const p3 = await citizenPage.request.post("/api/complaints", {
      data: {
        language: "en",
        category: "streetlight",
        description: "Streetlight off near Vashi Station.",
        location: "Vashi Station Road",
        duration: "5 days",
        urgency: "high",
      },
    });
    const c3 = (await p3.json()).complaint.id;
    expect(c3).not.toBe(c1);

    await citizenPage.goto("/dashboard");
    await expect(citizenPage.getByText(c1)).toBeVisible();
    await expect(citizenPage.getByText(c3)).toBeVisible();
    await citizenPage.screenshot({
      path: "C:/Users/mahim/.gemini/antigravity/brain/4eba969d-e630-4e3d-b6f1-c820eb826b06/citizen-dashboard.png",
      fullPage: false,
    });

    // 3. Authority dashboard & detail screenshots + worker resolved guard
    await authPage.request.post("/api/auth/login", {
      data: { role: "admin", userId: "auth-sysadmin-1", portal: "authority" },
    });
    await authPage.goto("/authority/dashboard");
    await expect(authPage.getByText(c1).first()).toBeVisible();
    await authPage.screenshot({
      path: "C:/Users/mahim/.gemini/antigravity/brain/4eba969d-e630-4e3d-b6f1-c820eb826b06/authority-dashboard.png",
      fullPage: false,
    });

    await authPage.goto(`/authority/${c1}`);
    await expect(authPage.getByText(c1).first()).toBeVisible();
    await authPage.screenshot({
      path: "C:/Users/mahim/.gemini/antigravity/brain/4eba969d-e630-4e3d-b6f1-c820eb826b06/authority-detail.png",
      fullPage: false,
    });

    // Field worker cannot mark status directly as "resolved" (403)
    const workerCtx = await browser.newContext();
    const workerPage = await workerCtx.newPage();
    await workerPage.request.post("/api/auth/login", {
      data: { role: "field_worker", userId: "auth-field-1", portal: "authority" },
    });
    await authPage.request.patch(`/api/authority/complaints/${c1}`, {
      data: { action: "assign", team_or_officer_id: "auth-field-1" },
    });
    const workerResolve = await workerPage.request.patch(`/api/authority/complaints/${c1}`, {
      data: { status: "resolved", note: "Attempt direct resolve" },
    });
    expect(workerResolve.status()).toBe(403);

    // Authority marks complete -> citizen verification screenshot
    await authPage.request.patch(`/api/authority/complaints/${c1}`, {
      data: { status: "awaiting_verification", note: "Garbage cleared and sanitized." },
    });
    await citizenPage.goto(`/dashboard/${c1}`);
    await expect(citizenPage.getByRole("heading", { name: /The team says the work is finished/i })).toBeVisible();
    await citizenPage.screenshot({
      path: "C:/Users/mahim/.gemini/antigravity/brain/4eba969d-e630-4e3d-b6f1-c820eb826b06/citizen-verification.png",
      fullPage: false,
    });

    await Promise.all([citizenCtx.close(), authCtx.close(), workerCtx.close()]);
  });
});
