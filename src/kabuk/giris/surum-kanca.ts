import { useEffect, useState } from 'react'

/** Program sürümü (köprüden bir kez okunur). */
export function useSurum(): string {
  const [surum, setSurum] = useState('')
  useEffect(() => {
    let iptal = false
    void window.hizlipos?.sistem
      ?.surum?.()
      .then((s) => {
        if (!iptal) setSurum(s)
      })
      .catch(() => {})
    return () => {
      iptal = true
    }
  }, [])
  return surum
}
