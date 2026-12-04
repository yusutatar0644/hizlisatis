/**
 * İşlem tipi (TransType) sabitleri ve etki kataloğu (cari / stok / ödeme etkileri).
 * Port of shared/Constants/TransTypeConstants.cs.
 */

/** Cari (partner) etkisi. Negatif değerler iade/ters kayıt. */
export const PartnerEffect = {
  None: 0,
  Credit: 1, // Alacak — alış, tahsilat, alınan çek/senet, masraf
  Debit: 2, // Borç — satış, ödeme, verilen çek/senet, avans
  CreditReturn: -1, // Credit işleminin iadesi/ters kaydı
  DebitReturn: -2, // Debit işleminin iadesi/ters kaydı
} as const
export type PartnerEffect = (typeof PartnerEffect)[keyof typeof PartnerEffect]

/** Stok etkisi. Negatif değerler iade. */
export const StockEffect = {
  None: 0,
  In: 1, // Giriş — alış, stok giriş, sayım/devir girişi
  Out: 2, // Çıkış — satış, stok çıkış, sarf
  InReturn: -1, // Girişin iadesi (alış iadesi → fiilen çıkış)
  OutReturn: -2, // Çıkışın iadesi (satış iadesi → fiilen giriş)
} as const
export type StockEffect = (typeof StockEffect)[keyof typeof StockEffect]

/** Ödeme etkisi (veride negatif değer yok). */
export const PaymentEffect = {
  None: 0,
  In: 1, // Tahsilat (kasa/banka girişi)
  Out: 2, // Ödeme (kasa/banka çıkışı)
} as const
export type PaymentEffect = (typeof PaymentEffect)[keyof typeof PaymentEffect]

export const TransType = {
  // REZERVE NUMARALAR — yeniden KULLANILMAZ: 1005-1010, 1014-1015, 1022-1025,
  // 1036-1039. Kanal-başına-tür kopyaları omnichannel kararıyla kaldırıldı:
  // kanal trans_type'ta değil belgenin kanal damgasında (salesChannelUid) yaşar.
  // Siparis
  Order_Sales: 1001,
  Order_CancelSales: 1002,
  Order_Purchase: 1003,
  Order_CancelPurchase: 1004,

  // Irsaliye
  Dispatch_PurchaseNote: 1011,
  Dispatch_PurchaseReturnNote: 1012,
  Dispatch_SalesNote: 1013,
  Dispatch_SalesReturnNote: 1016,

  // Fatura
  Invoice_Purchase: 1017,
  Invoice_PurchaseReturn: 1018,
  Invoice_Sales: 1019,
  Invoice_SalesReturn: 1020,
  /** POS satışı — nakit, kredi kartı ya da havaleyle kapanır. */
  Invoice_PosSales: 1021,
  Invoice_PosReturn: 1117,
  /** POS Satış API — müşterinin kendi Hızlı Satış yazılımının API anahtarıyla kestiği satış/iade (e-Belge dışı; faturaya dönüştürülebilir). */
  Invoice_PosApiSales: 1126,
  Invoice_PosApiReturn: 1127,
  Invoice_Service: 1026,
  Invoice_ServiceReturn: 1027,
  Invoice_Expense: 1028,
  Invoice_ExpenseReturn: 1029,
  Invoice_ProformaPurchase: 1030,
  Invoice_ProformaSales: 1031,

  // Makbuz
  NonInvoice_Purchase: 1032,
  NonInvoice_PurchaseReturn: 1033,
  NonInvoice_Sales: 1034,
  NonInvoice_SalesReturn: 1035,
  NonInvoice_Service: 1040,
  NonInvoice_ServiceReturn: 1041,
  NonInvoice_Expense: 1042,
  NonInvoice_ExpenseReturn: 1043,
  /** POS satışının FATURASIZ karşılığı (makbuz/fiş). */
  NonInvoice_PosSales: 1044,
  NonInvoice_PosReturn: 1045,
  NonInvoice_Producer: 1046,

  // Odeme
  Payment_CashCollection: 1047,
  Payment_CreditCardCollection: 1048,
  Payment_CashPayment: 1049,
  Payment_CreditCardPayment: 1050,
  Payment_WireTransferSend: 1051,
  Payment_WireTransferReceive: 1052,
  Payment_ReceivableVoucher: 1053,
  Payment_DebtVoucher: 1054,
  Payment_CashAdvance: 1055,
  Payment_BankAdvance: 1056,
  Payment_ProgressPayment: 1057,
  Payment_CashOnDelivery: 1058,
  Payment_CashOnDeliveryReturn: 1059,

  // Carisiz Dekont
  Receipt_CashEntry: 1060,
  Receipt_CashExit: 1061,
  Receipt_BankEntry: 1062,
  Receipt_BankExit: 1063,
  Receipt_Transfer: 1064,

  // Cek Senet
  CheckBill_IssuedCheck: 1065,
  CheckBill_IssuedPromissory: 1066,
  CheckBill_ReceivedCheck: 1067,
  CheckBill_ReceivedPromissory: 1068,
  CheckBill_RolloverIssuedCheck: 1069,
  CheckBill_RolloverIssuedPromissory: 1070,
  CheckBill_RolloverReceivedCheck: 1071,
  CheckBill_RolloverReceivedPromissory: 1072,
  CheckBill_ReturnIssuedCheck: 1073,
  CheckBill_ReturnIssuedPromissory: 1074,
  CheckBill_ReturnReceivedCheck: 1075,
  CheckBill_ReturnReceivedPromissory: 1076,

  CheckBillStatus_PortfolioList: 1077,
  CheckBillStatus_InBankList: 1078,
  CheckBillStatus_UnpaidList: 1079,
  CheckBillStatus_Endorsement: 1080,
  CheckBillStatus_EndorsementCancellation: 1081,
  CheckBillStatus_CashCheckPayment: 1082,
  CheckBillStatus_CashPromissoryPayment: 1083,
  CheckBillStatus_CashCheckCollection: 1084,
  CheckBillStatus_CashPromissoryCollection: 1085,
  CheckBillStatus_BankCheckPayment: 1086,
  CheckBillStatus_BankPromissoryPayment: 1087,
  CheckBillStatus_BankCheckCollection: 1088,
  CheckBillStatus_BankPromissoryCollection: 1089,

  // Stok
  Stock_EntryVoucher: 1090,
  Stock_ExitVoucher: 1091,
  Stock_Entry: 1092,
  Stock_TransferIn: 1093,
  Stock_Exit: 1094,
  Stock_Transfer: 1095,
  Stock_BuildingDispatch: 1096,

  // Sayim
  Inventory_Counting: 1097,
  Inventory_CountingEntry: 1098,
  Inventory_CountingExit: 1099,
  Inventory_ResetEntry: 1100,
  Inventory_ResetExit: 1101,
  Inventory_ConsumptionSlip: 1102,

  // Donusum
  Stock_ConversionVoucher: 1103,
  Stock_ConversionExit: 1104,
  Stock_ConversionEntry: 1105,

  // Teklif
  Offer_Received: 1106,
  Offer_Given: 1107,

  // Diger
  Other_CarryForward: 1114,
  Other_CommonFile: 1115,
  Other_Suspend: 1116,
} as const

export type TransType = (typeof TransType)[keyof typeof TransType]

export interface TransTypeItem {
  id: TransType
  transTypeName: string
  partnerEffect: PartnerEffect
  stockEffect: StockEffect
  paymentEffect: PaymentEffect
  transSort: number
}

const all: readonly TransTypeItem[] = [
  { id: TransType.Order_Sales, transTypeName: 'Verilen Sipariş', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 1 },
  { id: TransType.Order_CancelSales, transTypeName: 'İptal Verilen Sipariş', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 2 },
  { id: TransType.Order_Purchase, transTypeName: 'Alınan Sipariş', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 3 },
  { id: TransType.Order_CancelPurchase, transTypeName: 'İptal Alınan Sipariş', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 4 },

  { id: TransType.Dispatch_PurchaseNote, transTypeName: 'Alış İrsaliyesi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.In, paymentEffect: PaymentEffect.None, transSort: 11 },
  { id: TransType.Dispatch_PurchaseReturnNote, transTypeName: 'Alış İade İrsaliyesi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.InReturn, paymentEffect: PaymentEffect.None, transSort: 12 },
  { id: TransType.Dispatch_SalesNote, transTypeName: 'Satış İrsaliyesi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.Out, paymentEffect: PaymentEffect.None, transSort: 13 },
  { id: TransType.Dispatch_SalesReturnNote, transTypeName: 'Satış İade İrsaliyesi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.OutReturn, paymentEffect: PaymentEffect.None, transSort: 16 },

  { id: TransType.Invoice_Purchase, transTypeName: 'Alış Faturası', partnerEffect: PartnerEffect.Credit, stockEffect: StockEffect.In, paymentEffect: PaymentEffect.None, transSort: 17 },
  { id: TransType.Invoice_PurchaseReturn, transTypeName: 'Alış İade Faturası', partnerEffect: PartnerEffect.CreditReturn, stockEffect: StockEffect.InReturn, paymentEffect: PaymentEffect.None, transSort: 18 },
  { id: TransType.Invoice_Sales, transTypeName: 'Satış Faturası', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.Out, paymentEffect: PaymentEffect.None, transSort: 19 },
  { id: TransType.Invoice_SalesReturn, transTypeName: 'Satış İade Faturası', partnerEffect: PartnerEffect.DebitReturn, stockEffect: StockEffect.OutReturn, paymentEffect: PaymentEffect.None, transSort: 20 },
  { id: TransType.Invoice_PosSales, transTypeName: 'POS Satış Faturası', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.Out, paymentEffect: PaymentEffect.None, transSort: 21 },
  { id: TransType.Invoice_PosReturn, transTypeName: 'POS Satış İade Faturası', partnerEffect: PartnerEffect.DebitReturn, stockEffect: StockEffect.OutReturn, paymentEffect: PaymentEffect.None, transSort: 22 },
  { id: TransType.Invoice_PosApiSales, transTypeName: 'POS Satış API', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.Out, paymentEffect: PaymentEffect.None, transSort: 23 },
  { id: TransType.Invoice_PosApiReturn, transTypeName: 'POS Satış İade API', partnerEffect: PartnerEffect.DebitReturn, stockEffect: StockEffect.OutReturn, paymentEffect: PaymentEffect.None, transSort: 24 },
  { id: TransType.Invoice_Service, transTypeName: 'Hizmet Faturası', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 26 },
  { id: TransType.Invoice_ServiceReturn, transTypeName: 'Hizmet İade Faturası', partnerEffect: PartnerEffect.DebitReturn, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 27 },
  { id: TransType.Invoice_Expense, transTypeName: 'Masraf Faturası', partnerEffect: PartnerEffect.Credit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 28 },
  { id: TransType.Invoice_ExpenseReturn, transTypeName: 'Masraf İade Faturası', partnerEffect: PartnerEffect.CreditReturn, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 29 },
  { id: TransType.Invoice_ProformaPurchase, transTypeName: 'Proforma Alış Faturası', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 33 },
  { id: TransType.Invoice_ProformaSales, transTypeName: 'Proforma Satış Faturası', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 34 },

  { id: TransType.NonInvoice_Purchase, transTypeName: 'Alış Makbuzu', partnerEffect: PartnerEffect.Credit, stockEffect: StockEffect.In, paymentEffect: PaymentEffect.None, transSort: 35 },
  { id: TransType.NonInvoice_PurchaseReturn, transTypeName: 'Alış İade Makbuzu', partnerEffect: PartnerEffect.CreditReturn, stockEffect: StockEffect.InReturn, paymentEffect: PaymentEffect.None, transSort: 36 },
  { id: TransType.NonInvoice_Sales, transTypeName: 'Satış Makbuzu', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.Out, paymentEffect: PaymentEffect.None, transSort: 37 },
  { id: TransType.NonInvoice_SalesReturn, transTypeName: 'Satış İade Makbuzu', partnerEffect: PartnerEffect.DebitReturn, stockEffect: StockEffect.OutReturn, paymentEffect: PaymentEffect.None, transSort: 38 },
  { id: TransType.NonInvoice_Service, transTypeName: 'Hizmet Makbuzu', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 43 },
  { id: TransType.NonInvoice_ServiceReturn, transTypeName: 'Hizmet İade Makbuzu', partnerEffect: PartnerEffect.DebitReturn, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 44 },
  { id: TransType.NonInvoice_Expense, transTypeName: 'Masraf Makbuzu', partnerEffect: PartnerEffect.Credit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 45 },
  { id: TransType.NonInvoice_ExpenseReturn, transTypeName: 'Masraf İade Makbuzu', partnerEffect: PartnerEffect.CreditReturn, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 46 },
  { id: TransType.NonInvoice_PosSales, transTypeName: 'POS Satış Makbuzu', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.Out, paymentEffect: PaymentEffect.None, transSort: 47 },
  { id: TransType.NonInvoice_PosReturn, transTypeName: 'POS Satış İade Makbuzu', partnerEffect: PartnerEffect.DebitReturn, stockEffect: StockEffect.OutReturn, paymentEffect: PaymentEffect.None, transSort: 48 },
  { id: TransType.NonInvoice_Producer, transTypeName: 'Müstahsil Makbuzu', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.Out, paymentEffect: PaymentEffect.None, transSort: 49 },

  { id: TransType.Payment_CashCollection, transTypeName: 'Nakit Tahsilat', partnerEffect: PartnerEffect.Credit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.In, transSort: 50 },
  { id: TransType.Payment_CreditCardCollection, transTypeName: 'Kredi K.Tahsilat', partnerEffect: PartnerEffect.Credit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.In, transSort: 51 },
  { id: TransType.Payment_CashPayment, transTypeName: 'Nakit Ödeme', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.Out, transSort: 52 },
  { id: TransType.Payment_CreditCardPayment, transTypeName: 'Kredi K.Ödeme', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.Out, transSort: 53 },
  { id: TransType.Payment_WireTransferSend, transTypeName: 'Havale Gönder', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.Out, transSort: 54 },
  { id: TransType.Payment_WireTransferReceive, transTypeName: 'Havale Al', partnerEffect: PartnerEffect.Credit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.In, transSort: 55 },
  { id: TransType.Payment_ReceivableVoucher, transTypeName: 'Alacak Dekontu', partnerEffect: PartnerEffect.Credit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 56 },
  { id: TransType.Payment_DebtVoucher, transTypeName: 'Borç Dekontu', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 57 },
  { id: TransType.Payment_CashAdvance, transTypeName: 'Nakit Avans', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.Out, transSort: 58 },
  { id: TransType.Payment_BankAdvance, transTypeName: 'Banka Avans', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.Out, transSort: 59 },
  // Hakediş personel TAHAKKUKUDUR: işletme personele borçlanır → cari ALACAK
  // (sunucu kataloğu constant/trans_type.go ile aynı; kasa bacağı yok).
  { id: TransType.Payment_ProgressPayment, transTypeName: 'Hakediş', partnerEffect: PartnerEffect.Credit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 60 },
  { id: TransType.Payment_CashOnDelivery, transTypeName: 'Kapıda Ödeme', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 61 },
  { id: TransType.Payment_CashOnDeliveryReturn, transTypeName: 'Kapıda Ödeme [İade]', partnerEffect: PartnerEffect.DebitReturn, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 62 },

  { id: TransType.Receipt_CashEntry, transTypeName: 'Nakit Giriş Dekontu', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.In, transSort: 63 },
  { id: TransType.Receipt_CashExit, transTypeName: 'Nakit Çıkış Dekontu', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.Out, transSort: 64 },
  { id: TransType.Receipt_BankEntry, transTypeName: 'Banka Giriş Dekontu', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.In, transSort: 65 },
  { id: TransType.Receipt_BankExit, transTypeName: 'Banka Çıkış Dekontu', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.Out, transSort: 66 },
  { id: TransType.Receipt_Transfer, transTypeName: 'Virman', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 67 },

  { id: TransType.CheckBill_IssuedCheck, transTypeName: 'Verilen Çek', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 68 },
  { id: TransType.CheckBill_IssuedPromissory, transTypeName: 'Verilen Senet', partnerEffect: PartnerEffect.Debit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 69 },
  { id: TransType.CheckBill_ReceivedCheck, transTypeName: 'Alınan Çek', partnerEffect: PartnerEffect.Credit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 70 },
  { id: TransType.CheckBill_ReceivedPromissory, transTypeName: 'Alınan Senet', partnerEffect: PartnerEffect.Credit, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 71 },
  { id: TransType.CheckBill_RolloverIssuedCheck, transTypeName: 'Verilen Çek', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 72 },
  { id: TransType.CheckBill_RolloverIssuedPromissory, transTypeName: 'Verilen Senet', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 73 },
  { id: TransType.CheckBill_RolloverReceivedCheck, transTypeName: 'Alınan Çek', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 74 },
  { id: TransType.CheckBill_RolloverReceivedPromissory, transTypeName: 'Alınan Senet', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 75 },
  { id: TransType.CheckBill_ReturnIssuedCheck, transTypeName: 'Verilen Çek İadesi', partnerEffect: PartnerEffect.DebitReturn, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 76 },
  { id: TransType.CheckBill_ReturnIssuedPromissory, transTypeName: 'Verilen Senet İadesi', partnerEffect: PartnerEffect.DebitReturn, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 77 },
  { id: TransType.CheckBill_ReturnReceivedCheck, transTypeName: 'Alınan Çek İadesi', partnerEffect: PartnerEffect.CreditReturn, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 78 },
  { id: TransType.CheckBill_ReturnReceivedPromissory, transTypeName: 'Alınan Senet İadesi', partnerEffect: PartnerEffect.CreditReturn, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 79 },

  { id: TransType.CheckBillStatus_PortfolioList, transTypeName: 'Pörtföy Listesi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 80 },
  { id: TransType.CheckBillStatus_InBankList, transTypeName: 'Bankada', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 81 },
  { id: TransType.CheckBillStatus_UnpaidList, transTypeName: 'Karşılıksız Listesi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 82 },
  { id: TransType.CheckBillStatus_Endorsement, transTypeName: 'Cirolama', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 83 },
  { id: TransType.CheckBillStatus_EndorsementCancellation, transTypeName: 'Cirolama İptali', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 84 },
  { id: TransType.CheckBillStatus_CashCheckPayment, transTypeName: 'Nakit Çek Ödemesi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.Out, transSort: 85 },
  { id: TransType.CheckBillStatus_CashPromissoryPayment, transTypeName: 'Nakit Senet Ödemesi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.Out, transSort: 86 },
  { id: TransType.CheckBillStatus_CashCheckCollection, transTypeName: 'Nakit Çek Tahsilatı', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.In, transSort: 87 },
  { id: TransType.CheckBillStatus_CashPromissoryCollection, transTypeName: 'Nakit Senet Tahsilatı', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.In, transSort: 88 },
  { id: TransType.CheckBillStatus_BankCheckPayment, transTypeName: 'Banka Çek Ödemesi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.Out, transSort: 89 },
  { id: TransType.CheckBillStatus_BankPromissoryPayment, transTypeName: 'Banka Senet Ödemesi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.Out, transSort: 90 },
  { id: TransType.CheckBillStatus_BankCheckCollection, transTypeName: 'Banka Çek Tahsilatı', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.In, transSort: 91 },
  { id: TransType.CheckBillStatus_BankPromissoryCollection, transTypeName: 'Banka Senet Tahsilatı', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.In, transSort: 92 },

  { id: TransType.Stock_EntryVoucher, transTypeName: 'Stok Giriş Fişi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.In, paymentEffect: PaymentEffect.None, transSort: 93 },
  { id: TransType.Stock_ExitVoucher, transTypeName: 'Stok Çıkış Fişi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.Out, paymentEffect: PaymentEffect.None, transSort: 94 },
  { id: TransType.Stock_Entry, transTypeName: 'Stok Giriş', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.In, paymentEffect: PaymentEffect.None, transSort: 95 },
  { id: TransType.Stock_TransferIn, transTypeName: 'Stok Devir', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.In, paymentEffect: PaymentEffect.None, transSort: 96 },
  { id: TransType.Stock_Exit, transTypeName: 'Stok Çıkış', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.Out, paymentEffect: PaymentEffect.None, transSort: 97 },
  { id: TransType.Stock_Transfer, transTypeName: 'Transfer Fişi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 98 },
  { id: TransType.Stock_BuildingDispatch, transTypeName: 'Şantiye Sevk Fişi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 99 },

  { id: TransType.Inventory_Counting, transTypeName: 'Sayım', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 100 },
  { id: TransType.Inventory_CountingEntry, transTypeName: 'Sayım Giriş', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.In, paymentEffect: PaymentEffect.None, transSort: 101 },
  { id: TransType.Inventory_CountingExit, transTypeName: 'Sayım Çıkış', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.Out, paymentEffect: PaymentEffect.None, transSort: 102 },
  { id: TransType.Inventory_ResetEntry, transTypeName: 'Sıfırlama-Giriş', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.In, paymentEffect: PaymentEffect.None, transSort: 103 },
  { id: TransType.Inventory_ResetExit, transTypeName: 'Sıfırlama-Çıkış', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.Out, paymentEffect: PaymentEffect.None, transSort: 104 },
  { id: TransType.Inventory_ConsumptionSlip, transTypeName: 'Sarf Fişi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.Out, paymentEffect: PaymentEffect.None, transSort: 105 },

  { id: TransType.Stock_ConversionVoucher, transTypeName: 'Üretim Fişi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 106 },
  { id: TransType.Stock_ConversionExit, transTypeName: 'Üretim Tüketimi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.Out, paymentEffect: PaymentEffect.None, transSort: 107 },
  { id: TransType.Stock_ConversionEntry, transTypeName: 'Üretim Mamül Girişi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.In, paymentEffect: PaymentEffect.None, transSort: 108 },

  { id: TransType.Offer_Received, transTypeName: 'Alınan Teklif', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 109 },
  { id: TransType.Offer_Given, transTypeName: 'Verilen Teklif', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 110 },

  { id: TransType.Other_CarryForward, transTypeName: 'Nakli Yekün', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 117 },
  { id: TransType.Other_CommonFile, transTypeName: 'El Terminali Fişi', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 119 },
  { id: TransType.Other_Suspend, transTypeName: 'Askıya Al', partnerEffect: PartnerEffect.None, stockEffect: StockEffect.None, paymentEffect: PaymentEffect.None, transSort: 120 },
]

const map = new Map<TransType, TransTypeItem>(all.map((x): [TransType, TransTypeItem] => [x.id, x]))

export const TransTypeCatalog = {
  all,
  map,
  getById(id: TransType): TransTypeItem | undefined {
    return map.get(id)
  },
  /** GetById ile aynı; bulunamazsa undefined döner (asla hata fırlatmaz). */
  getByIdSafe(id: TransType): TransTypeItem | undefined {
    return map.get(id)
  },
}

/**
 * E-Faturayı GİB'e BİZİM göndermediğimiz evraklar: faturayı karşı taraf düzenler.
 * - Alış Faturası: satıcı bize keser.
 * - Satış İade Faturası: iadeyi alıcı bize keser.
 */
const E_INVOICE_HARIC: readonly TransType[] = [TransType.Invoice_Purchase, TransType.Invoice_SalesReturn]

/** Bu evrak türünde "E-Fatura Gönder" aksiyonu gösterilir mi? */
export function canSendEInvoice(id: TransType): boolean {
  return !E_INVOICE_HARIC.includes(id)
}

/**
 * FATURA TABLOSUNDA YAŞAYAN AİLE — Invoice_* ve NonInvoice_* (fatura, makbuz,
 * hizmet, masraf, POS, müstahsil, proforma). Aile KATALOGDAN TÜRETİLİR (ad
 * öneki), elle liste tutulmaz: yeni bir fatura/makbuz türü eklenince
 * kendiliğinden buraya düşer.
 *
 * Kullanan: masaüstünde ekstre satırından düzeltme sekmesi, mobilde cari
 * hareket satırından fatura detayı. İkisi de "bu satırın açılacak bir belgesi
 * var mı" sorusunu sorar; sorunun cevabı tek yerde durur.
 */
export const FATURA_AILESI: ReadonlySet<number> = new Set(
  Object.entries(TransType)
    .filter(([ad]) => ad.startsWith('Invoice_') || ad.startsWith('NonInvoice_'))
    .map(([, id]) => id),
)

/** Satır fatura ailesinden mi? (Tahsilat, dekont, çek/senet değildir.) */
export function faturaAilesinden(transType: number): boolean {
  return FATURA_AILESI.has(transType)
}

/**
 * Çek/senet BORDRO ailesi (1065-1089 ilk sürüm hareketleri + 1108-1113 ikinci
 * sürüm bordroları): ekstre satırının belgesi bir bordrodur, trans_uid bordro
 * uid'idir. Tek tanım — masaüstü ekstre yönlendirmesi ve mobil hareket satırı
 * aynı sözlüğü okur (G41).
 */
export function cekSenetAilesinden(transType: number): boolean {
  return (transType >= 1065 && transType <= 1089) || (transType >= 1108 && transType <= 1113)
}
