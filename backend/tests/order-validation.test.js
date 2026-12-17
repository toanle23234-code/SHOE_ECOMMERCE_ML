const test = require("node:test");
const assert = require("node:assert/strict");
const { validateOrder, RequestError } = require("../controllers/OrderController");

const validPayload = () => ({
    sessionId: "storefront-session",
    recipientName: "Test Buyer",
    phone: "0900000000",
    province: "Province",
    district: "District",
    ward: "Ward",
    addressDetail: "1 Example Street",
    note: "Please call",
    items: [
        { productId: 12, quantity: 2, size: "42", color: "Black" },
        { productId: 2, quantity: 1, size: "40", color: "White" }
    ]
});

test("order payload validates and sorts items consistently", () => {
    const order = validateOrder(validPayload());

    assert.equal(order.sessionId, "storefront-session");
    assert.equal(order.items.length, 2);
    assert.deepEqual(order.items.map((item) => item.productId), [2, 12]);
    assert.equal(order.note, "Please call");
});

test("order payload accepts a variant with no color label", () => {
    const payload = validPayload();
    payload.items[0].color = "";

    const order = validateOrder(payload);

    assert.equal(order.items.find((item) => item.productId === 12).color, "");
});

test("order validation rejects invalid quantities, duplicates, and oversized addresses", () => {
    const invalidQuantity = validPayload();
    invalidQuantity.items[0].quantity = 0;
    assert.throws(() => validateOrder(invalidQuantity), RequestError);

    const duplicate = validPayload();
    duplicate.items.push({ ...duplicate.items[0], color: "black" });
    assert.throws(() => validateOrder(duplicate), /Duplicate product variants/);

    const oversizedAddress = validPayload();
    oversizedAddress.addressDetail = "x".repeat(301);
    assert.throws(() => validateOrder(oversizedAddress), /addressDetail/);

    const unsupportedPayment = validPayload();
    unsupportedPayment.paymentMethod = "BANK_TRANSFER";
    assert.throws(() => validateOrder(unsupportedPayment), /Only COD/);
});
