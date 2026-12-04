// Çizim hatası sınırı (Y7): bir ekranın çizimi düşerse hata bildirilir, kullanıcı mesaj kutusunda
// görür ve sınırın içi boşalır; ana pencerenin geri kalanı ayakta kalır. `sifirlaAnahtari`
// değişince (ör. oturum) sınır yeniden dener.
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { yakalanmamisHata } from './hata-yakalayici'

interface Ozellikler {
  yer: string
  sifirlaAnahtari?: unknown
  /** Hata yakalandıktan sonra çağrılır (ör. açık pencereyi kapat). */
  hataOldu?: () => void
  children: ReactNode
}

interface Durum {
  hata: boolean
  anahtar: unknown
}

export class HataSiniri extends Component<Ozellikler, Durum> {
  state: Durum = { hata: false, anahtar: this.props.sifirlaAnahtari }

  static getDerivedStateFromError(): Partial<Durum> {
    return { hata: true }
  }

  static getDerivedStateFromProps(p: Ozellikler, d: Durum): Partial<Durum> | null {
    return p.sifirlaAnahtari !== d.anahtar ? { hata: false, anahtar: p.sifirlaAnahtari } : null
  }

  componentDidCatch(e: Error, bilgi: ErrorInfo): void {
    if (bilgi.componentStack && e.stack && !e.stack.includes(bilgi.componentStack)) e.stack += bilgi.componentStack
    yakalanmamisHata(e, this.props.yer)
    this.props.hataOldu?.()
  }

  render(): ReactNode {
    return this.state.hata ? null : this.props.children
  }
}
