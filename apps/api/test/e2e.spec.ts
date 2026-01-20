import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request = require("supertest");
import { Pool } from "pg";
import Redis from "ioredis";
import { AppModule } from "../src/app.module";

const CASHIER_PHONE = "+70000000002";
const CASHIER_PIN = "3333";
const MANAGER_PHONE = "+70000000001";
const MANAGER_PIN = "2222";

const POS_ID = "pos_1";
const STORE_ID = "store_1";

describe("LamPOS E2E", () => {
  let app: INestApplication;
  let pool: Pool;
  let redis: Redis;

  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.DATABASE_URL || "postgres://lampos:lampos@localhost:5432/lampos";
    process.env.REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";
    process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || "dev_access";
    process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "dev_refresh";

    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    redis = new Redis(process.env.REDIS_URL);

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
    await redis.quit();
  });

  beforeEach(async () => {
    await resetDb(pool);
    await seedMenu(pool);
    await redis.flushdb();
  });

  it("happy path lifecycle", async () => {
    const cashierToken = await login(CASHIER_PHONE, CASHIER_PIN);
    const managerToken = await login(MANAGER_PHONE, MANAGER_PIN);

    const shift = await request(app.getHttpServer())
      .post("/shifts/open")
      .set("Authorization", `Bearer ${cashierToken}`)
      .send({ posId: POS_ID, storeId: STORE_ID, openingCash: 1000 })
      .expect(201);

    const menu = await request(app.getHttpServer())
      .get("/menu")
      .set("Authorization", `Bearer ${cashierToken}`)
      .expect(200);

    const menuBody = menu.body;
    const product = menuBody.products.find((item: any) => item.type === "ITEM" && item.modifierGroupIds.length > 0);
    expect(product).toBeTruthy();

    const modifierIds = product.modifierGroupIds
      .map((groupId: string) => menuBody.modifiers.find((mod: any) => mod.groupId === groupId))
      .filter(Boolean)
      .map((mod: any) => mod.id);

    const order = await request(app.getHttpServer())
      .post("/orders")
      .set("Authorization", `Bearer ${cashierToken}`)
      .send({
        posId: POS_ID,
        storeId: STORE_ID,
        orderType: "TAKEAWAY",
        orderSource: "POS",
        items: [{ productId: product.id, qty: 1, modifiers: modifierIds }],
      })
      .expect(201);

    expect(order.body.status).toBe("DRAFT");

    const submitted = await request(app.getHttpServer())
      .post(`/orders/${order.body.id}/submit`)
      .set("Authorization", `Bearer ${cashierToken}`)
      .expect(201);
    expect(submitted.body.status).toBe("SUBMITTED");

    const kdsQueue = await request(app.getHttpServer())
      .get("/kds/queue")
      .set("Authorization", `Bearer ${managerToken}`)
      .expect(200);

    const kdsItem = kdsQueue.body.items.find((item: any) => item.orderId === order.body.id);
    expect(kdsItem).toBeTruthy();

    await request(app.getHttpServer())
      .patch(`/kds/items/${kdsItem.id}/status`)
      .set("Authorization", `Bearer ${managerToken}`)
      .send({ status: "DONE" })
      .expect(200);

    const readyOrder = await request(app.getHttpServer())
      .get(`/orders/${order.body.id}`)
      .set("Authorization", `Bearer ${cashierToken}`)
      .expect(200);
    expect(readyOrder.body.status).toBe("READY");

    const served = await request(app.getHttpServer())
      .post(`/orders/${order.body.id}/serve`)
      .set("Authorization", `Bearer ${cashierToken}`)
      .expect(201);
    expect(served.body.status).toBe("SERVED");

    const payment = await request(app.getHttpServer())
      .post("/payments")
      .set("Authorization", `Bearer ${cashierToken}`)
      .set("Idempotency-Key", "happy-pay")
      .send({ orderId: order.body.id, amount: served.body.totalAmount, method: "CASH" })
      .expect(201);
    expect(payment.body.payment.id).toBeTruthy();

    const closed = await request(app.getHttpServer())
      .get(`/orders/${order.body.id}`)
      .set("Authorization", `Bearer ${cashierToken}`)
      .expect(200);
    expect(closed.body.status).toBe("CLOSED");

    const receiptJobs = await request(app.getHttpServer())
      .get(`/print/jobs?status=QUEUED&posId=${POS_ID}&limit=10`)
      .set("Authorization", `Bearer ${managerToken}`)
      .set("x-agent-id", "agent-1")
      .expect(200);
    const receipt = receiptJobs.body.items.find((item: any) => item.type === "RECEIPT");
    expect(receipt).toBeTruthy();

    await request(app.getHttpServer())
      .post(`/print/jobs/${receipt.id}/ack`)
      .set("Authorization", `Bearer ${managerToken}`)
      .send({ status: "PRINTED" })
      .expect(201);

    const closeShift = await request(app.getHttpServer())
      .post(`/shifts/${shift.body.id}/close`)
      .set("Authorization", `Bearer ${cashierToken}`)
      .send({ closingCashDeclared: 1000 + served.body.totalAmount })
      .expect(201);
    expect(closeShift.body.status).toBe("CLOSED");

    const report = await request(app.getHttpServer())
      .get(`/reports/shift/${shift.body.id}`)
      .set("Authorization", `Bearer ${managerToken}`)
      .expect(200);
    expect(report.body.cash.diff).toBe(0);
  });

  it("idempotency: payment/refund/print", async () => {
    const cashierToken = await login(CASHIER_PHONE, CASHIER_PIN);
    const managerToken = await login(MANAGER_PHONE, MANAGER_PIN);

    await request(app.getHttpServer())
      .post("/shifts/open")
      .set("Authorization", `Bearer ${cashierToken}`)
      .send({ posId: POS_ID, storeId: STORE_ID, openingCash: 0 })
      .expect(201);

    const menu = await request(app.getHttpServer())
      .get("/menu")
      .set("Authorization", `Bearer ${cashierToken}`)
      .expect(200);

    const product = menu.body.products.find((item: any) => item.type === "ITEM" && item.modifierGroupIds.length > 0);
    const modifierIds = product.modifierGroupIds
      .map((groupId: string) => menu.body.modifiers.find((mod: any) => mod.groupId === groupId))
      .filter(Boolean)
      .map((mod: any) => mod.id);
    const order = await request(app.getHttpServer())
      .post("/orders")
      .set("Authorization", `Bearer ${cashierToken}`)
      .send({
        posId: POS_ID,
        storeId: STORE_ID,
        orderType: "TAKEAWAY",
        orderSource: "POS",
        items: [{ productId: product.id, qty: 1, modifiers: modifierIds }],
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/orders/${order.body.id}/submit`)
      .set("Authorization", `Bearer ${cashierToken}`)
      .expect(201);
    await request(app.getHttpServer())
      .post(`/orders/${order.body.id}/serve`)
      .set("Authorization", `Bearer ${cashierToken}`)
      .expect(201);

    const paymentBody = { orderId: order.body.id, amount: order.body.totalAmount, method: "CASH" };
    const pay1 = await request(app.getHttpServer())
      .post("/payments")
      .set("Authorization", `Bearer ${cashierToken}`)
      .set("Idempotency-Key", "idem-pay")
      .send(paymentBody)
      .expect(201);
    const pay2 = await request(app.getHttpServer())
      .post("/payments")
      .set("Authorization", `Bearer ${cashierToken}`)
      .set("Idempotency-Key", "idem-pay")
      .send(paymentBody)
      .expect(201);
    expect(pay1.body.payment.id).toBe(pay2.body.payment.id);

    const refundBody = { reason: "test", pin: MANAGER_PIN };
    const refund1 = await request(app.getHttpServer())
      .post(`/orders/${order.body.id}/refund`)
      .set("Authorization", `Bearer ${managerToken}`)
      .set("Idempotency-Key", "idem-refund")
      .send(refundBody)
      .expect(201);
    const refund2 = await request(app.getHttpServer())
      .post(`/orders/${order.body.id}/refund`)
      .set("Authorization", `Bearer ${managerToken}`)
      .set("Idempotency-Key", "idem-refund")
      .send(refundBody)
      .expect(201);
    expect(refund1.body).toEqual(refund2.body);

    const refundCount = await pool.query("SELECT COUNT(*)::int AS count FROM refunds WHERE order_id = $1", [order.body.id]);
    expect(refundCount.rows[0].count).toBe(1);

    const printBody = { storeId: STORE_ID, posId: POS_ID, type: "RECEIPT", payload: { test: "ok" } };
    const print1 = await request(app.getHttpServer())
      .post("/print/jobs")
      .set("Authorization", `Bearer ${managerToken}`)
      .set("Idempotency-Key", "idem-print")
      .send(printBody)
      .expect(201);
    const print2 = await request(app.getHttpServer())
      .post("/print/jobs")
      .set("Authorization", `Bearer ${managerToken}`)
      .set("Idempotency-Key", "idem-print")
      .send(printBody)
      .expect(201);
    expect(print1.body.id).toBe(print2.body.id);
  });

  async function login(phone: string, pin: string) {
    const response = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ phone, pin })
      .expect(201);
    return response.body.accessToken;
  }
});

async function resetDb(pool: Pool) {
  await pool.query(`
    TRUNCATE
      refunds,
      payments,
      print_jobs,
      cash_moves,
      shifts,
      order_item_modifiers,
      order_items,
      orders,
      product_modifier_groups,
      modifiers,
      modifier_groups,
      items,
      categories,
      registers,
      locations,
      tenants,
      menu_meta
    RESTART IDENTITY CASCADE
  `);
}

async function seedMenu(pool: Pool) {
  const tenant = await pool.query("INSERT INTO tenants (name) VALUES ('Test') RETURNING id");
  const tenantId = tenant.rows[0].id;
  const location = await pool.query(
    "INSERT INTO locations (tenant_id, name, address, timezone) VALUES ($1, 'Main', 'Grozny', 'Europe/Moscow') RETURNING id",
    [tenantId]
  );
  const locationId = location.rows[0].id;
  await pool.query("INSERT INTO registers (location_id, name) VALUES ($1, 'POS-1')", [locationId]);

  const coffeeCategory = await pool.query(
    "INSERT INTO categories (location_id, name, sort_order, is_hidden) VALUES ($1, 'Coffee', 1, false) RETURNING id",
    [locationId]
  );
  const comboCategory = await pool.query(
    "INSERT INTO categories (location_id, name, sort_order, is_hidden) VALUES ($1, 'Combos', 2, false) RETURNING id",
    [locationId]
  );

  const latte = await pool.query(
    "INSERT INTO items (category_id, sku, name, price, active, type, vat, is_hidden, station, print_group) VALUES ($1, 'LATTE-250', 'Latte 250 ml', 250, true, 'ITEM', null, false, 'bar', 'bar') RETURNING id",
    [coffeeCategory.rows[0].id]
  );
  await pool.query(
    "INSERT INTO items (category_id, sku, name, price, active, type, vat, is_hidden, station, print_group) VALUES ($1, 'COMBO', 'Coffee + Dessert', 390, true, 'COMBO', null, false, 'bar', 'bar')",
    [comboCategory.rows[0].id]
  );

  const milkGroup = await pool.query(
    "INSERT INTO modifier_groups (location_id, name, required, min_select, max_select, multi_select) VALUES ($1, 'Milk', true, 1, 1, false) RETURNING id",
    [locationId]
  );
  const sizeGroup = await pool.query(
    "INSERT INTO modifier_groups (location_id, name, required, min_select, max_select, multi_select) VALUES ($1, 'Size', true, 1, 1, false) RETURNING id",
    [locationId]
  );
  const syrupGroup = await pool.query(
    "INSERT INTO modifier_groups (location_id, name, required, min_select, max_select, multi_select) VALUES ($1, 'Syrup', false, 0, 2, true) RETURNING id",
    [locationId]
  );

  await pool.query(
    "INSERT INTO modifiers (group_id, name, price_delta, is_default) VALUES ($1, 'Whole milk', 0, true)",
    [milkGroup.rows[0].id]
  );
  await pool.query(
    "INSERT INTO modifiers (group_id, name, price_delta, is_default) VALUES ($1, 'Oat milk', 40, false)",
    [milkGroup.rows[0].id]
  );
  await pool.query(
    "INSERT INTO modifiers (group_id, name, price_delta, is_default) VALUES ($1, '250 ml', 0, true)",
    [sizeGroup.rows[0].id]
  );
  await pool.query(
    "INSERT INTO modifiers (group_id, name, price_delta, is_default) VALUES ($1, '350 ml', 30, false)",
    [sizeGroup.rows[0].id]
  );
  await pool.query(
    "INSERT INTO modifiers (group_id, name, price_delta, is_default) VALUES ($1, 'Vanilla', 20, false)",
    [syrupGroup.rows[0].id]
  );

  await pool.query(
    "INSERT INTO product_modifier_groups (product_id, group_id) VALUES ($1, $2)",
    [latte.rows[0].id, milkGroup.rows[0].id]
  );
  await pool.query(
    "INSERT INTO product_modifier_groups (product_id, group_id) VALUES ($1, $2)",
    [latte.rows[0].id, sizeGroup.rows[0].id]
  );
  await pool.query(
    "INSERT INTO product_modifier_groups (product_id, group_id) VALUES ($1, $2)",
    [latte.rows[0].id, syrupGroup.rows[0].id]
  );

  await pool.query("INSERT INTO menu_meta (key, version) VALUES ('global', 1)");
}
