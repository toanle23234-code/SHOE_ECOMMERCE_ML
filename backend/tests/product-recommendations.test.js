const test = require("node:test");
const assert = require("node:assert/strict");
const { recommendProducts } = require("../services/productRecommendations");

const product = ({
    id,
    category,
    audience = "men",
    brand = "Bước",
    price = 100,
    ratingAverage = 0,
    ratingCount = 0,
    stock = 2,
    createdAt = "2026-01-01T00:00:00.000Z"
}) => ({
    ProductId: id,
    _id: String(id),
    category,
    audience,
    brand,
    price,
    salePrice: null,
    ratingAverage,
    ratingCount,
    createdAt,
    isActive: true,
    variants: [{ size: "42", stock }]
});

test("session recommendations prioritize similar in-stock products and omit interacted items", () => {
    const products = [
        product({ id: 1, category: "Giày chạy bộ" }),
        product({ id: 2, category: "Giày chạy bộ", price: 105 }),
        product({ id: 3, category: "Giày thời trang", price: 101 }),
        product({ id: 4, category: "Giày chạy bộ", stock: 0 })
    ];

    const result = recommendProducts(
        products,
        [{ productId: 1, eventType: "view_product" }],
        4
    );

    assert.equal(result.algorithm, "session_content_similarity");
    assert.equal(result.personalized, true);
    assert.deepEqual(result.products.map(({ ProductId }) => ProductId), [2, 3]);
});

test("purchase and favorite signals expose a compact customer preference profile", () => {
    const products = [
        product({ id: 1, category: "Giày chạy bộ", brand: "Bước", price: 120 }),
        product({ id: 2, category: "Giày chạy bộ", brand: "Bước", price: 125 }),
        product({ id: 3, category: "Sneaker", brand: "Khác", price: 90 })
    ];

    const result = recommendProducts(
        products,
        [
            { productId: 1, eventType: "purchase", quantity: 2 },
            { productId: 1, eventType: "add_to_favorite" }
        ],
        4
    );

    assert.deepEqual(result.preferenceProfile.categories, ["Giày chạy bộ"]);
    assert.deepEqual(result.preferenceProfile.brands, ["Bước"]);
    assert.deepEqual(result.preferenceProfile.audiences, ["men"]);
    assert.equal(result.preferenceProfile.averagePrice, 120);
    assert.equal(result.preferenceProfile.interactionCount, 2);
    assert.deepEqual(result.products.map(({ ProductId }) => ProductId), [2, 3]);
});

test("removing a favorite steers recommendations away from similar products", () => {
    const products = [
        product({ id: 1, category: "Giày chạy bộ" }),
        product({ id: 2, category: "Giày chạy bộ" }),
        product({ id: 3, category: "Giày thời trang" })
    ];

    const result = recommendProducts(
        products,
        [{ productId: 1, eventType: "remove_from_favorite" }],
        4
    );

    assert.equal(result.personalized, true);
    assert.deepEqual(result.preferenceProfile.categories, []);
    assert.deepEqual(result.products.map(({ ProductId }) => ProductId), [3, 2]);
});

test("session recommendations resolve product IDs from the API mapper's _id field", () => {
    const mappedProducts = [
        product({ id: 1, category: "Giày chạy bộ" }),
        product({ id: 2, category: "Giày chạy bộ", price: 105 }),
        product({ id: 3, category: "Sneaker", price: 100 })
    ].map(({ ProductId, ...mappedProduct }) => mappedProduct);

    const result = recommendProducts(
        mappedProducts,
        [{ productId: 1, eventType: "view_product" }],
        4
    );

    assert.equal(result.personalized, true);
    assert.deepEqual(result.products.map(({ _id }) => _id), ["2", "3"]);
});

test("catalog fallback uses ratings when the session has no product signals", () => {
    const products = [
        product({ id: 1, category: "Sneaker", ratingAverage: 3, ratingCount: 2 }),
        product({ id: 2, category: "Sneaker", ratingAverage: 5, ratingCount: 40 }),
        product({ id: 3, category: "Sneaker", ratingAverage: 5, ratingCount: 0, stock: 0 })
    ];

    const result = recommendProducts(products, [], 4);

    assert.equal(result.algorithm, "catalog_quality_fallback");
    assert.equal(result.personalized, false);
    assert.deepEqual(result.products.map(({ ProductId }) => ProductId), [2, 1]);
});

test("session ranking uses audience and brand similarity in addition to shoe category", () => {
      const products = [
          product({ id: 1, category: "Sneaker", audience: "men", brand: "Bước" }),
          product({ id: 2, category: "Sneaker", audience: "women", brand: "Bước" }),
          product({ id: 3, category: "Sneaker", audience: "men", brand: "Khác" })
      ];

      const result = recommendProducts(
          products,
          [{ productId: 1, eventType: "view_product" }],
          2
      );

      assert.deepEqual(result.products.map(({ ProductId }) => ProductId), [3, 2]);
});

test("recommendation count is capped and unsupported event types do not personalize", () => {
    const products = Array.from({ length: 25 }, (_, index) =>
        product({ id: index + 1, category: "Sneaker", ratingAverage: 4 })
    );

    const result = recommendProducts(
        products,
        [{ productId: 1, eventType: "search" }],
        100
    );

    assert.equal(result.products.length, 20);
    assert.equal(result.personalized, false);
});
