const interactionSignals = {
    view_product: { weight: 1, sentiment: 1 },
    add_to_favorite: { weight: 3, sentiment: 1 },
    add_to_cart: { weight: 4, sentiment: 1 },
    checkout: { weight: 5, sentiment: 1 },
    purchase: { weight: 6, sentiment: 1 },
    remove_from_cart: { weight: 2, sentiment: -1 },
    remove_from_favorite: { weight: 3, sentiment: -1 }
};

const getProductId = (value) => {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
};

const getProductKey = (product) =>
    getProductId(product.ProductId ?? product.id ?? product._id);

const getPrice = (product) => {
    const price = Number(product.salePrice ?? product.price);
    return Number.isFinite(price) && price >= 0 ? price : 0;
};

const getQualityScore = (product) => {
    const rating = Math.min(5, Math.max(0, Number(product.ratingAverage) || 0)) / 5;
    const ratingCount = Math.max(0, Number(product.ratingCount) || 0);
    const reviewSignal = Math.min(1, Math.log1p(ratingCount) / Math.log(101));
    return rating * 0.7 + reviewSignal * 0.3;
};

const getContentSimilarity = (source, candidate) => {
    let score = 0;
    let weight = 0;

    if (source.category && candidate.category) {
        score += source.category === candidate.category ? 0.45 : 0;
        weight += 0.45;
    }

    if (
        source.audience &&
        candidate.audience &&
        source.audience !== "unspecified" &&
        candidate.audience !== "unspecified"
    ) {
        score += source.audience === candidate.audience ? 0.25 : 0;
        weight += 0.25;
    }

    if (source.brand && candidate.brand) {
        score += source.brand === candidate.brand ? 0.15 : 0;
        weight += 0.15;
    }

    const sourcePrice = getPrice(source);
    const candidatePrice = getPrice(candidate);
    if (sourcePrice > 0 && candidatePrice > 0) {
        const priceSimilarity =
            1 - Math.abs(sourcePrice - candidatePrice) / Math.max(sourcePrice, candidatePrice);
        score += Math.max(0, priceSimilarity) * 0.15;
        weight += 0.15;
    }

    return weight === 0 ? 0 : score / weight;
};

const hasStock = (product) =>
    Array.isArray(product.variants) &&
    product.variants.some((variant) => Number(variant.stock) > 0);

const compareProductIds = (left, right) =>
    getProductKey(left) - getProductKey(right);

const getTopPreferences = (preferences) =>
    [...preferences.entries()]
        .filter(([, score]) => score > 0)
        .sort(
            (left, right) =>
                right[1] - left[1] || left[0].localeCompare(right[0])
        )
        .slice(0, 3)
        .map(([value]) => value);

const buildPreferenceProfile = (signals) => {
    const categories = new Map();
    const brands = new Map();
    const audiences = new Map();
    let priceTotal = 0;
    let priceWeight = 0;
    let positiveInteractionCount = 0;
    let negativeInteractionCount = 0;

    for (const signal of signals) {
        if (signal.sentiment > 0) {
            positiveInteractionCount += 1;
        } else {
            negativeInteractionCount += 1;
        }
        const signedWeight = signal.weight * signal.sentiment;
        const { sourceProduct } = signal;
        for (const [value, preferences] of [
            [sourceProduct.category, categories],
            [sourceProduct.brand, brands],
            [
                sourceProduct.audience === "unspecified"
                    ? ""
                    : sourceProduct.audience,
                audiences
            ]
        ]) {
            if (typeof value !== "string" || !value.trim()) {
                continue;
            }
            preferences.set(
                value,
                (preferences.get(value) || 0) + signedWeight
            );
        }

        const price = getPrice(sourceProduct);
        if (signal.sentiment > 0 && price > 0) {
            priceTotal += price * signal.weight;
            priceWeight += signal.weight;
        }
    }

    return {
        categories: getTopPreferences(categories),
        brands: getTopPreferences(brands),
        audiences: getTopPreferences(audiences),
        averagePrice: priceWeight
            ? Math.round(priceTotal / priceWeight)
            : null,
        interactionCount: signals.length,
        positiveInteractionCount,
        negativeInteractionCount
    };
};

const recommendProducts = (products, events = [], requestedLimit = 4) => {
    const limit = Math.min(20, Math.max(1, Number.parseInt(requestedLimit, 10) || 4));
    const activeProducts = products.filter(
        (product) => product.isActive !== false && hasStock(product)
    );
    const productsById = new Map(
        products
            .map((product) => [getProductKey(product), product])
            .filter(([id]) => id !== null)
    );
    const signals = events
        .map((event, index) => {
            const productId = getProductId(event.productId ?? event.ProductId);
            const eventType = event.eventType ?? event.EventType;
            const sourceProduct = productsById.get(productId);
            const signal = interactionSignals[eventType];
            const quantity = Number(event.quantity ?? event.Quantity ?? 1);
            const normalizedQuantity =
                Number.isSafeInteger(quantity) && quantity > 0
                    ? Math.min(quantity, 5)
                    : 1;

            return productId && sourceProduct && signal
                ? {
                    productId,
                    sourceProduct,
                    weight:
                        signal.weight *
                        normalizedQuantity *
                        Math.pow(0.98, index),
                    sentiment: signal.sentiment
                }
                : null;
        })
        .filter(Boolean);
    const seenProductIds = new Set(signals.map((signal) => signal.productId));
    const preferenceProfile = buildPreferenceProfile(signals);

    const ranked = activeProducts
        .filter((product) => !seenProductIds.has(getProductKey(product)))
        .map((product) => {
            const affinityWeight = signals.reduce((total, signal) => total + signal.weight, 0);
            const affinity = affinityWeight
                ? signals.reduce(
                    (total, signal) => {
                        const similarity = getContentSimilarity(
                            signal.sourceProduct,
                            product
                        );
                        const preference =
                            signal.sentiment > 0
                                ? similarity
                                : 1 - similarity;
                        return total + signal.weight * preference;
                    },
                    0
                ) / affinityWeight
                : 0;
            const quality = getQualityScore(product);

            return {
                product,
                score: signals.length ? affinity * 0.98 + quality * 0.02 : quality
            };
        })
        .sort(
            (left, right) =>
                right.score - left.score ||
                new Date(right.product.createdAt || 0) - new Date(left.product.createdAt || 0) ||
                compareProductIds(left.product, right.product)
        )
        .slice(0, limit)
        .map(({ product }) => product);

    return {
        algorithm: signals.length
            ? "session_content_similarity"
            : "catalog_quality_fallback",
        personalized: signals.length > 0,
        preferenceProfile,
        products: ranked
    };
};

module.exports = {
    buildPreferenceProfile,
    recommendProducts
};
