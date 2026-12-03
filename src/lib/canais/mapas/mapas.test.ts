import { describe, expect, it } from "vitest";
import { mapearPedidoAmazon, amazonImportavel, statusAmazon } from "./amazon";
import { mapearPedidoEbay } from "./ebay";
import { mapearReciboEtsy, dinheiroEtsy } from "./etsy";
import { mapearPedidoWalmart } from "./walmart";
import { mapearPedidoTikTok } from "./tiktok";
import { dataIso, emailLimpo, endereco, paisLimpo } from "./comum";

describe("comum", () => {
  it("normaliza datas em segundos, ms e ISO", () => {
    expect(dataIso(1764763200)).toBe("2025-12-03T12:00:00.000Z");
    expect(dataIso(1764763200000)).toBe("2025-12-03T12:00:00.000Z");
    expect(dataIso("2025-12-03T12:00:00Z")).toBe("2025-12-03T12:00:00.000Z");
    expect(dataIso("1764763200")).toBe("2025-12-03T12:00:00.000Z");
  });
  it("limpa e-mail, país e endereço", () => {
    expect(emailLimpo(" Ana@Example.com ")).toBe("ana@example.com");
    expect(emailLimpo("sem-arroba")).toBeNull();
    expect(paisLimpo("usa")).toBe("US");
    expect(endereco({ line1: " ", city: "Miami" })).toEqual({ city: "Miami" });
    expect(endereco({ line1: "" })).toBeNull();
  });
});

describe("Amazon", () => {
  const pedido = {
    AmazonOrderId: "111-0000000-0000001",
    PurchaseDate: "2026-12-01T15:00:00Z",
    OrderStatus: "Unshipped",
    OrderTotal: { CurrencyCode: "USD", Amount: "27.97" },
    MarketplaceId: "ATVPDKIKX0DER",
    ShippingAddress: { City: "Orlando", StateOrRegion: "FL", PostalCode: "32801", CountryCode: "US" },
  };
  const itens = [
    { ASIN: "B000TEST01", SellerSKU: "P3D-VASO", Title: "Vaso geométrico", QuantityOrdered: 2, ItemPrice: { Amount: "23.98" }, ItemTax: { Amount: "1.99" }, ShippingPrice: { Amount: "2.00" } },
  ];
  it("mapeia pedido, itens e totais", () => {
    const r = mapearPedidoAmazon(pedido, itens);
    expect(r.pedido).toMatchObject({ channel: "Amazon", channel_order_id: "111-0000000-0000001", status: "novo", payment_status: "pago", subtotal: 23.98, shipping: 2, tax: 1.99, total: 27.97, country: "US" });
    expect(r.pedido.shipping_address).toEqual({ city: "Orlando", state: "FL", zip: "32801", country: "US" });
    expect(r.itens).toEqual([{ name: "Vaso geométrico", sku: "P3D-VASO", listing_id: "B000TEST01", options: null, quantity: 2, unit_price: 11.99 }]);
    expect(r.cliente).toBeNull(); // no buyer name without a Restricted Data Token
  });
  it("só importa pedidos pagos e não cancelados", () => {
    expect(amazonImportavel(pedido)).toBe(true);
    expect(amazonImportavel({ ...pedido, OrderStatus: "Pending", OrderTotal: undefined })).toBe(false);
    expect(amazonImportavel({ ...pedido, OrderStatus: "Canceled" })).toBe(false);
    expect(statusAmazon("Shipped").status).toBe("enviado");
  });
});

describe("eBay", () => {
  const pedido = {
    orderId: "12-34567-89012",
    creationDate: "2026-12-02T10:00:00.000Z",
    orderFulfillmentStatus: "NOT_STARTED",
    orderPaymentStatus: "PAID",
    pricingSummary: { priceSubtotal: { value: "19.99", currency: "USD" }, deliveryCost: { value: "4.99" }, total: { value: "24.98", currency: "USD" } },
    totalMarketplaceFee: { value: "3.31" },
    buyer: { username: "comprador1" },
    fulfillmentStartInstructions: [
      { shippingStep: { shipTo: { fullName: "Jane Doe", email: "JANE@test.com", primaryPhone: { phoneNumber: "555-0100" }, contactAddress: { addressLine1: "1 Main St", city: "Austin", stateOrProvince: "TX", postalCode: "73301", countryCode: "US" } } } },
    ],
    lineItems: [{ legacyItemId: "3960000001", sku: "P3D-LUMI", title: "Luminária lua", quantity: 1, lineItemCost: { value: "19.99" }, variationAspects: [{ name: "Color", value: "White" }], ebayCollectAndRemitTaxes: [{ amount: { value: "1.65" } }] }],
  };
  it("mapeia pedido pago com endereço, taxa e item", () => {
    const r = mapearPedidoEbay(pedido);
    expect(r.pedido).toMatchObject({ channel: "eBay", status: "novo", payment_status: "pago", subtotal: 19.99, shipping: 4.99, tax: 1.65, fees: 3.31, total: 24.98, customer_name: "Jane Doe", customer_email: "jane@test.com" });
    expect(r.itens[0]).toMatchObject({ sku: "P3D-LUMI", listing_id: "3960000001", options: { Color: "White" }, quantity: 1, unit_price: 19.99 });
    expect(r.cliente).toMatchObject({ name: "Jane Doe", email: "jane@test.com", city: "Austin", state: "TX", zip: "73301", country: "US" });
  });
  it("cancelado e reembolsado", () => {
    expect(mapearPedidoEbay({ ...pedido, cancelStatus: { cancelState: "CANCELED" } }).pedido.status).toBe("cancelado");
    expect(mapearPedidoEbay({ ...pedido, orderPaymentStatus: "FULLY_REFUNDED" }).pedido).toMatchObject({ status: "reembolsado", payment_status: "reembolsado" });
    expect(mapearPedidoEbay({ ...pedido, orderFulfillmentStatus: "FULFILLED" }).pedido.status).toBe("enviado");
  });
});

describe("Etsy", () => {
  const usd = (centavos: number) => ({ amount: centavos, divisor: 100, currency_code: "USD" });
  const recibo = {
    receipt_id: 3456789012,
    name: "Mary Smith",
    first_line: "22 Oak Ave",
    city: "Tampa",
    state: "FL",
    zip: "33602",
    country_iso: "US",
    buyer_email: "mary@example.com",
    status: "Paid",
    is_paid: true,
    is_shipped: false,
    created_timestamp: 1764763200,
    grandtotal: usd(3297),
    subtotal: usd(2998),
    total_shipping_cost: usd(0),
    total_tax_cost: usd(299),
    discount_amt: usd(0),
    transactions: [{ listing_id: 1500000001, title: "Chaveiro personalizado", sku: "P3D-CHAV", quantity: 2, price: usd(1499), variations: [{ formatted_name: "Cor", formatted_value: "Preto" }] }],
  };
  it("converte dinheiro com divisor", () => {
    expect(dinheiroEtsy(usd(1499))).toBe(14.99);
    expect(dinheiroEtsy(null)).toBe(0);
  });
  it("mapeia recibo pago", () => {
    const r = mapearReciboEtsy(recibo);
    expect(r.pedido).toMatchObject({ channel: "Etsy", channel_order_id: "3456789012", status: "novo", payment_status: "pago", subtotal: 29.98, tax: 2.99, total: 32.97, placed_at: "2025-12-03T12:00:00.000Z" });
    expect(r.itens).toEqual([{ name: "Chaveiro personalizado", sku: "P3D-CHAV", listing_id: "1500000001", options: { Cor: "Preto" }, quantity: 2, unit_price: 14.99 }]);
    expect(r.cliente).toMatchObject({ name: "Mary Smith", email: "mary@example.com", address_line1: "22 Oak Ave", zip: "33602" });
  });
  it("enviado com rastreio e cancelado", () => {
    const enviado = mapearReciboEtsy({ ...recibo, is_shipped: true, status: "Completed", shipments: [{ carrier_name: "USPS", tracking_code: "9400TEST", shipment_notification_timestamp: 1764849600 }] });
    expect(enviado.pedido).toMatchObject({ status: "enviado", carrier: "USPS", tracking_number: "9400TEST", shipped_at: "2025-12-04T12:00:00.000Z" });
    expect(mapearReciboEtsy({ ...recibo, status: "Canceled" }).pedido.status).toBe("cancelado");
  });
});

describe("Walmart", () => {
  const pedido = {
    purchaseOrderId: "1800000000001",
    customerOrderId: "200000000001",
    customerEmailId: "buyer@relay.walmart.com",
    orderDate: 1764763200000,
    shippingInfo: { phone: "5550101", postalAddress: { name: "John Roe", address1: "9 Pine Rd", city: "Dallas", state: "TX", postalCode: "75201", country: "USA" } },
    orderLines: {
      orderLine: [
        {
          lineNumber: "1",
          item: { productName: "Organizador de mesa", sku: "P3D-ORG" },
          charges: { charge: [
            { chargeType: "PRODUCT", chargeAmount: { currency: "USD", amount: 39.98 }, tax: { taxAmount: { currency: "USD", amount: 2.8 } } },
            { chargeType: "SHIPPING", chargeAmount: { currency: "USD", amount: 5 }, tax: null },
          ] },
          orderLineQuantity: { amount: "2" },
          orderLineStatuses: { orderLineStatus: [{ status: "Acknowledged", trackingInfo: null }] },
        },
      ],
    },
  };
  it("mapeia linhas, frete, imposto e cliente", () => {
    const r = mapearPedidoWalmart(pedido);
    expect(r.pedido).toMatchObject({ channel: "Walmart", channel_order_id: "1800000000001", status: "novo", subtotal: 39.98, shipping: 5, tax: 2.8, total: 47.78, country: "US", customer_name: "John Roe" });
    expect(r.itens[0]).toMatchObject({ sku: "P3D-ORG", quantity: 2, unit_price: 19.99 });
    expect(r.cliente).toMatchObject({ name: "John Roe", email: "buyer@relay.walmart.com", city: "Dallas" });
  });
  it("enviado com rastreio", () => {
    const linha = pedido.orderLines.orderLine[0];
    const enviado = { ...pedido, orderLines: { orderLine: [{ ...linha, orderLineStatuses: { orderLineStatus: [{ status: "Shipped", trackingInfo: { shipDateTime: 1764849600000, carrierName: { carrier: "UPS" }, trackingNumber: "1ZTEST" } }] } }] } };
    expect(mapearPedidoWalmart(enviado).pedido).toMatchObject({ status: "enviado", carrier: "UPS", tracking_number: "1ZTEST" });
  });
});

describe("TikTok Shop", () => {
  const pedido = {
    id: "576000000000000001",
    status: "AWAITING_SHIPMENT",
    create_time: 1764763200,
    buyer_email: "x1y2@scs.tiktokw.us",
    payment: { currency: "USD", sub_total: "25.98", shipping_fee: "0", tax: "1.82", total_amount: "27.80", seller_discount: "0" },
    recipient_address: {
      name: "Lee Park",
      phone_number: "(+1)555***01",
      address_line1: "5 Elm St",
      postal_code: "10001",
      region_code: "US",
      district_info: [{ address_level_name: "country", address_name: "United States" }, { address_level_name: "State", address_name: "New York" }, { address_level_name: "City", address_name: "New York" }],
    },
    line_items: [
      { id: "1", product_id: "1729000000001", product_name: "Suporte de celular", sku_id: "S1", sku_name: "Preto", seller_sku: "P3D-SUP", sale_price: "12.99" },
      { id: "2", product_id: "1729000000001", product_name: "Suporte de celular", sku_id: "S1", sku_name: "Preto", seller_sku: "P3D-SUP", sale_price: "12.99" },
    ],
  };
  it("agrupa unidades iguais e mapeia endereço", () => {
    const r = mapearPedidoTikTok(pedido);
    expect(r.pedido).toMatchObject({ channel: "TikTok Shop", status: "novo", payment_status: "pago", subtotal: 25.98, tax: 1.82, total: 27.8 });
    expect(r.pedido.shipping_address).toMatchObject({ city: "New York", state: "New York", zip: "10001", country: "US" });
    expect(r.itens).toEqual([{ name: "Suporte de celular", sku: "P3D-SUP", listing_id: "1729000000001", options: { Variant: "Preto" }, quantity: 2, unit_price: 12.99 }]);
  });
  it("status", () => {
    expect(mapearPedidoTikTok({ ...pedido, status: "UNPAID" }).pedido.payment_status).toBe("pendente");
    expect(mapearPedidoTikTok({ ...pedido, status: "IN_TRANSIT" }).pedido.status).toBe("enviado");
    expect(mapearPedidoTikTok({ ...pedido, status: "CANCELLED" }).pedido.status).toBe("cancelado");
  });
});
