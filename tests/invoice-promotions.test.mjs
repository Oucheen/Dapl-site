import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const code = ts.transpileModule(fs.readFileSync("src/lib/supabase-invoices.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const invoiceId = "11111111-1111-4111-8111-111111111111";

function loadApi(fetchMock = () => { throw new Error("Unexpected network request"); }) {
  const api = {};
  new Function("exports", "require", "fetch", "process", code)(
    api,
    () => ({}),
    fetchMock,
    { env: { SUPABASE_URL: "https://example.invalid", SUPABASE_SERVICE_ROLE_KEY: "test-only" } },
  );
  return api;
}

test("NEW15 is normalized and recognized without changing earlier promo values", () => {
  const api = loadApi();
  assert.equal(api.getPromoDiscountAmount(" new15 "), 15);
  assert.equal(api.getPromoDiscountAmount("RETURN15"), 15);
  assert.equal(api.getPromoDiscountAmount("WEB30"), 30);
  assert.equal(api.getPromoDiscountAmount("WEB25"), 30);
  assert.equal(api.getPromoDiscountAmount("unknown"), 0);
  assert.equal(api.getPromoDiscountAmount(null), 0);
});

async function applyAdjustment(key, existingAmount) {
  let discountItem = existingAmount ? { id: "existing", line_total: -existingAmount } : null;
  const writes = [];
  const api = loadApi(async (input, options = {}) => {
    const url = new URL(input);
    assert.equal(url.hostname, "example.invalid");
    const method = options.method || "GET";
    if (method === "POST") {
      assert.equal(url.pathname, "/rest/v1/invoice_items");
      discountItem = { id: "new", ...JSON.parse(options.body) };
      writes.push(discountItem);
      return new Response(null, { status: 201 });
    }
    if (method === "PATCH") {
      writes.push(JSON.parse(options.body));
      return new Response(null, { status: 204 });
    }
    if (url.pathname.endsWith("/invoice_items")) {
      return Response.json(url.searchParams.has("description")
        ? (discountItem ? [{ id: discountItem.id }] : [])
        : [{ line_total: 200 }, ...(discountItem ? [discountItem] : [])]);
    }
    if (url.pathname.endsWith("/invoice_payments")) return Response.json([]);
    assert.equal(url.pathname, "/rest/v1/invoices");
    return Response.json([{ id: invoiceId, status: "draft", discount_amount: 0, total: 200 }]);
  });
  await api.addInvoiceDiscountAdjustment(invoiceId, key);
  return writes;
}

for (const key of ["retirement", "military"]) {
  test(`${key}: new adjustment subtracts $15 and recalculates the total`, async () => {
    const writes = await applyAdjustment(key);
    assert.equal(writes[0].unit_price, -15);
    assert.equal(writes[0].line_total, -15);
    assert.deepEqual(writes[1], { subtotal: 185, tax: 0, total: 185 });
  });

  test(`${key}: an existing $30 line is preserved, not replaced or duplicated`, async () => {
    assert.deepEqual(await applyAdjustment(key, 30), [{ subtotal: 170, tax: 0, total: 170 }]);
  });
}
