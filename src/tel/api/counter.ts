import { rpcIstemci } from './connect'
import type { Counter, CounterListItem } from '../rpc/ticari/v1/tanim/sayac_pb'
import { SayacServisi } from '../rpc/ticari/v1/tanim/sayac_pb'

/**
 * Sayaç (Counter) erişim katmanı — TAMAMEN Connect telinde
 * (tanim.SayacServisi). value SIRADAKİ numaradır; parasal değildir ama
 * int64 → tel'de bigint gelir/gider. Backend tablosu counter.
 */

export interface CounterItem {
  uid: string
  /** counter.go CounterType (1=Partner, 2=PayAccount, 3=Product, 4=Service, 5=Expense, 6=Personnel, 10=SalesInv, 11=SalesDesp, 12=OrderRecv, 13=OrderSent, 14=OfferRecv, 15=OfferSent). */
  counterType: number
  name: string
  prefix: string
  value: number
  padding: number
  postIncrement: boolean
  active: boolean
}

/** Create/update girişi — uid/id dışındaki alanlar. */
export type CounterInput = Omit<CounterItem, 'uid'>

/** Görünüm girdisini tel girdisine çevirir (value number → bigint). */
function toRpcInput(i: CounterInput) {
  return {
    counterType: i.counterType,
    name: i.name,
    prefix: i.prefix,
    value: BigInt(i.value),
    padding: i.padding,
    postIncrement: i.postIncrement,
    active: i.active,
  }
}

/** Tel'deki sayaç kaydını görünüm modeline indirger (id/value bigint → number). */
function fromRpc(c: Counter | CounterListItem): CounterItem {
  return {
    uid: c.uid,
    counterType: c.counterType,
    name: c.name,
    prefix: c.prefix ?? '',
    value: Number(c.value),
    padding: c.padding,
    postIncrement: c.postIncrement,
    active: c.active,
  }
}

export async function listCounters(): Promise<CounterItem[]> {
  const yanit = await rpcIstemci(SayacServisi).listele({})
  return yanit.counters.map(fromRpc)
}

export async function createCounter(input: CounterInput): Promise<CounterItem> {
  const yanit = await rpcIstemci(SayacServisi).olustur({ input: toRpcInput(input) })
  if (!yanit.counter) throw new Error('Sayaç oluşturulamadı.')
  return fromRpc(yanit.counter)
}

export async function updateCounter(
  uid: string,
  input: CounterInput,
): Promise<CounterItem> {
  const yanit = await rpcIstemci(SayacServisi).guncelle({ uid, input: toRpcInput(input) })
  if (!yanit.counter) throw new Error('Sayaç güncellenemedi.')
  return fromRpc(yanit.counter)
}

export async function deleteCounter(uid: string): Promise<void> {
  await rpcIstemci(SayacServisi).sil({ uid })
}

/**
 * Sayaçtan sıradaki kart kodunu atomik üretir (önek + dolgulu numara, örn. "CR-0007").
 * Tıklandığı anda sayaç artar; form iptal edilirse numara boşa gider — kart
 * kodunda boşluk zararsızdır (belge numarası değildir).
 */
export async function consumeCounter(uid: string): Promise<string> {
  const yanit = await rpcIstemci(SayacServisi).uret({ uid })
  return yanit.value
}

/**
 * Sayacı TÜRÜYLE tüketir — o bağlam için hiç sayaç tanımlanmamışken de kod
 * üretir; sunucu satırı açar ve kod öneksiz salt rakam olur ("7").
 */
export async function consumeCounterByType(counterType: number): Promise<string> {
  const yanit = await rpcIstemci(SayacServisi).uret({ uid: '', counterType })
  return yanit.value
}
