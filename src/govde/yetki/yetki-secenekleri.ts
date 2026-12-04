// Sunucu yetki kataloğunun işlem seçenekleri; kayıtlı eski geniş kodlar hak vermez.
export const YETKI_SECENEKLERI: Record<string, readonly string[]> = {
  "partner.read": [
    "customer.list",
    "supplier.list",
    "personnel.list",
    "dealer.list",
    "marketplace.list"
  ],
  "partner.write": [
    "customer.create",
    "customer.update",
    "customer.risk_override",
    "supplier.create",
    "supplier.update",
    "supplier.risk_override",
    "personnel.create",
    "personnel.update",
    "personnel.risk_override",
    "dealer.create",
    "dealer.update",
    "dealer.risk_override",
    "marketplace.create",
    "marketplace.update",
    "marketplace.risk_override"
  ],
  "partner.balance": [
    "customer.balance",
    "customer.statement",
    "supplier.balance",
    "supplier.statement",
    "personnel.balance",
    "personnel.statement",
    "dealer.balance",
    "dealer.statement",
    "marketplace.balance",
    "marketplace.statement"
  ],
  "product.read": [
    "product.list",
    "service.list",
    "expense.list"
  ],
  "product.write": [
    "product.create",
    "product.update",
    "service.create",
    "service.update",
    "expense.create",
    "expense.update"
  ],
  "stock.read": [
    "stock.movement",
    "stock.voucher.list",
    "consumption.list"
  ],
  "payment.read": [
    "cash.list",
    "cash.balance",
    "cash.statement",
    "bank.list",
    "bank.balance",
    "bank.statement"
  ],
  "account.write": [
    "cash.create",
    "cash.update",
    "bank.create",
    "bank.update"
  ],
  "invoice.read": [
    "invoice.list"
  ],
  "invoice.delete": [
    "invoice.void"
  ],
  "invoice.write": [
    "invoice.purchase",
    "invoice.purchase_return",
    "invoice.sales",
    "invoice.sales_return",
    "invoice.service",
    "invoice.service_return",
    "invoice.expense",
    "invoice.expense_return",
    "invoice.proforma_purchase",
    "invoice.proforma_sales",
    "pos.return",
    "pos.discount"
  ],
  "despatch.read": [
    "despatch.list"
  ],
  "despatch.write": [
    "despatch.purchase",
    "despatch.sales"
  ],
  "order.read": [
    "order.list"
  ],
  "order.write": [
    "order.received",
    "order.issued",
    "order.despatch",
    "order.invoice",
    "order.line_void"
  ],
  "offer.read": [
    "offer.list"
  ],
  "offer.write": [
    "offer.received",
    "offer.issued"
  ],
  "stock.write": [
    "stock.voucher.entry",
    "stock.voucher.exit",
    "consumption.create"
  ],
  "stock.count": [
    "count.open",
    "count.scan",
    "count.approve"
  ],
  "payment.write": [
    "cash.operation.entry",
    "cash.operation.exit",
    "cash.operation.advance",
    "cash.operation.collection",
    "cash.operation.payment",
    "bank.operation.entry",
    "bank.operation.exit",
    "bank.operation.advance",
    "bank.operation.card_collection",
    "bank.operation.card_payment",
    "bank.operation.wire_receive",
    "bank.operation.wire_send"
  ],
  "payment.transfer": [
    "transfer.partner",
    "transfer.account"
  ],
  "check.read": [
    "check.list"
  ],
  "check.write": [
    "check.received_check",
    "check.received_bill",
    "check.issued_check",
    "check.issued_bill",
    "check.close"
  ],
  "draft.write": [
    "pos.park"
  ],
  "report.read": [
    "pos.daily_report"
  ],
  "product.price": [
    "price_list.create",
    "price_list.update",
    "price_list.bulk"
  ],
  "channel.write": [
    "channel.create",
    "channel.update",
    "channel.bulk"
  ],
  "catalog.write": [
    "definition.category",
    "definition.vat",
    "definition.unit",
    "definition.counter",
    "definition.currency",
    "definition.template",
    "definition.other"
  ],
  "partner.delete": [
    "customer.list",
    "supplier.list",
    "personnel.list",
    "dealer.list",
    "marketplace.list"
  ],
  "product.delete": [
    "product.list",
    "service.list",
    "expense.list"
  ],
  "stock.delete": [
    "stock.movement",
    "stock.voucher.list",
    "consumption.list"
  ],
  "despatch.delete": [
    "despatch.list"
  ],
  "order.delete": [
    "order.list"
  ],
  "offer.delete": [
    "offer.list"
  ],
  "payment.delete": [
    "cash.list",
    "cash.balance",
    "cash.statement",
    "bank.list",
    "bank.balance",
    "bank.statement"
  ],
  "channel.read": [
    "channel.create",
    "channel.update",
    "channel.bulk"
  ],
  "check.void": [
    "check.close"
  ],
  "report.save": [
    "pos.daily_report"
  ]
}
export const YETKI_MOD_TABANI: Record<string, string> = {
  "customer.list": "partner.read",
  "customer.create": "partner.write",
  "customer.update": "partner.write",
  "customer.balance": "partner.balance",
  "customer.statement": "partner.balance",
  "customer.risk_override": "partner.write",
  "supplier.list": "partner.read",
  "supplier.create": "partner.write",
  "supplier.update": "partner.write",
  "supplier.balance": "partner.balance",
  "supplier.statement": "partner.balance",
  "supplier.risk_override": "partner.write",
  "personnel.list": "partner.read",
  "personnel.create": "partner.write",
  "personnel.update": "partner.write",
  "personnel.balance": "partner.balance",
  "personnel.statement": "partner.balance",
  "personnel.risk_override": "partner.write",
  "dealer.list": "partner.read",
  "dealer.create": "partner.write",
  "dealer.update": "partner.write",
  "dealer.balance": "partner.balance",
  "dealer.statement": "partner.balance",
  "dealer.risk_override": "partner.write",
  "marketplace.list": "partner.read",
  "marketplace.create": "partner.write",
  "marketplace.update": "partner.write",
  "marketplace.balance": "partner.balance",
  "marketplace.statement": "partner.balance",
  "marketplace.risk_override": "partner.write",
  "product.list": "product.read",
  "product.create": "product.write",
  "product.update": "product.write",
  "service.list": "product.read",
  "service.create": "product.write",
  "service.update": "product.write",
  "expense.list": "product.read",
  "expense.create": "product.write",
  "expense.update": "product.write",
  "product.cost": "product.cost",
  "product.price": "product.price",
  "stock.movement": "stock.read",
  "cash.list": "payment.read",
  "cash.create": "account.write",
  "cash.update": "account.write",
  "cash.balance": "payment.read",
  "cash.statement": "payment.read",
  "bank.list": "payment.read",
  "bank.create": "account.write",
  "bank.update": "account.write",
  "bank.balance": "payment.read",
  "bank.statement": "payment.read",
  "invoice.list": "invoice.read",
  "invoice.void": "invoice.delete",
  "invoice.purchase": "invoice.write",
  "invoice.purchase_return": "invoice.write",
  "invoice.sales": "invoice.write",
  "invoice.sales_return": "invoice.write",
  "invoice.service": "invoice.write",
  "invoice.service_return": "invoice.write",
  "invoice.expense": "invoice.write",
  "invoice.expense_return": "invoice.write",
  "invoice.proforma_purchase": "invoice.write",
  "invoice.proforma_sales": "invoice.write",
  "despatch.list": "despatch.read",
  "despatch.purchase": "despatch.write",
  "despatch.sales": "despatch.write",
  "order.list": "order.read",
  "order.received": "order.write",
  "order.issued": "order.write",
  "order.despatch": "order.write",
  "order.invoice": "order.write",
  "order.line_void": "order.write",
  "offer.list": "offer.read",
  "offer.received": "offer.write",
  "offer.issued": "offer.write",
  "stock.voucher.list": "stock.read",
  "stock.voucher.entry": "stock.write",
  "stock.voucher.exit": "stock.write",
  "count.open": "stock.count",
  "count.scan": "stock.count",
  "count.approve": "stock.count",
  "consumption.list": "stock.read",
  "consumption.create": "stock.write",
  "cash.operation.entry": "payment.write",
  "cash.operation.exit": "payment.write",
  "cash.operation.advance": "payment.write",
  "cash.operation.collection": "payment.write",
  "cash.operation.payment": "payment.write",
  "bank.operation.entry": "payment.write",
  "bank.operation.exit": "payment.write",
  "bank.operation.advance": "payment.write",
  "bank.operation.card_collection": "payment.write",
  "bank.operation.card_payment": "payment.write",
  "bank.operation.wire_receive": "payment.write",
  "bank.operation.wire_send": "payment.write",
  "transfer.partner": "payment.transfer",
  "transfer.account": "payment.transfer",
  "check.list": "check.read",
  "check.received_check": "check.write",
  "check.received_bill": "check.write",
  "check.issued_check": "check.write",
  "check.issued_bill": "check.write",
  "check.close": "check.write",
  "pos.return": "invoice.write",
  "pos.delete": "pos.delete",
  "pos.void": "pos.void",
  "pos.discount": "invoice.write",
  "pos.park": "draft.write",
  "pos.setup": "pos.setup",
  "pos.price_list.select": "pos.price_list.select",
  "pos.daily_report": "report.read",
  "pos.session": "pos.session",
  "price_list.create": "product.price",
  "price_list.update": "product.price",
  "price_list.bulk": "product.price",
  "channel.create": "channel.write",
  "channel.update": "channel.write",
  "channel.bulk": "channel.write",
  "ledger.read": "ledger.read",
  "ledger.write": "ledger.write",
  "report.read": "report.read",
  "einvoice.read": "einvoice.read",
  "einvoice.portal.read": "einvoice.portal.read",
  "einvoice.portal.write": "einvoice.portal.write",
  "einvoice.answer": "einvoice.answer",
  "einvoice.cancel": "einvoice.cancel",
  "einvoice.send": "einvoice.send",
  "draft.write": "draft.write",
  "import.write": "import.write",
  "change.read": "change.read",
  "integration.catalog.read": "integration.catalog.read",
  "integration.catalog.sync": "integration.catalog.sync",
  "integration.dealer.read": "integration.dealer.read",
  "integration.dealer.payment": "integration.dealer.payment",
  "webhook.write": "webhook.write",
  "ai.use": "ai.use",
  "file.write": "file.write",
  "drive.read": "drive.read",
  "drive.write": "drive.write",
  "drive.delete": "drive.delete",
  "drive.share": "drive.share",
  "definition.category": "catalog.write",
  "definition.vat": "catalog.write",
  "definition.unit": "catalog.write",
  "definition.counter": "catalog.write",
  "definition.currency": "catalog.write",
  "definition.template": "catalog.write",
  "definition.other": "catalog.write"
}
export const YENI_YETKI_KODLARI = new Set(["customer.list", "customer.create", "customer.update", "customer.balance", "customer.statement", "customer.risk_override", "supplier.list", "supplier.create", "supplier.update", "supplier.balance", "supplier.statement", "supplier.risk_override", "personnel.list", "personnel.create", "personnel.update", "personnel.balance", "personnel.statement", "personnel.risk_override", "dealer.list", "dealer.create", "dealer.update", "dealer.balance", "dealer.statement", "dealer.risk_override", "marketplace.list", "marketplace.create", "marketplace.update", "marketplace.balance", "marketplace.statement", "marketplace.risk_override", "product.list", "product.create", "product.update", "service.list", "service.create", "service.update", "expense.list", "expense.create", "expense.update", "product.cost", "product.price", "stock.movement", "cash.list", "cash.create", "cash.update", "cash.balance", "cash.statement", "bank.list", "bank.create", "bank.update", "bank.balance", "bank.statement", "invoice.list", "invoice.void", "invoice.purchase", "invoice.purchase_return", "invoice.sales", "invoice.sales_return", "invoice.service", "invoice.service_return", "invoice.expense", "invoice.expense_return", "invoice.proforma_purchase", "invoice.proforma_sales", "despatch.list", "despatch.purchase", "despatch.sales", "order.list", "order.received", "order.issued", "order.despatch", "order.invoice", "order.line_void", "offer.list", "offer.received", "offer.issued", "stock.voucher.list", "stock.voucher.entry", "stock.voucher.exit", "count.open", "count.scan", "count.approve", "consumption.list", "consumption.create", "cash.operation.entry", "cash.operation.exit", "cash.operation.advance", "cash.operation.collection", "cash.operation.payment", "bank.operation.entry", "bank.operation.exit", "bank.operation.advance", "bank.operation.card_collection", "bank.operation.card_payment", "bank.operation.wire_receive", "bank.operation.wire_send", "transfer.partner", "transfer.account", "check.list", "check.received_check", "check.received_bill", "check.issued_check", "check.issued_bill", "check.close", "pos.return", "pos.delete", "pos.void", "pos.discount", "pos.park", "pos.setup", "pos.price_list.select", "pos.daily_report", "pos.session", "price_list.create", "price_list.update", "price_list.bulk", "channel.create", "channel.update", "channel.bulk", "ledger.read", "ledger.write", "report.read", "einvoice.read", "einvoice.portal.read", "einvoice.portal.write", "einvoice.answer", "einvoice.cancel", "einvoice.send", "draft.write", "import.write", "change.read", "integration.catalog.read", "integration.catalog.sync", "integration.dealer.read", "integration.dealer.payment", "webhook.write", "ai.use", "file.write", "drive.read", "drive.write", "drive.delete", "drive.share", "definition.category", "definition.vat", "definition.unit", "definition.counter", "definition.currency", "definition.template", "definition.other", "document.other_store"])
