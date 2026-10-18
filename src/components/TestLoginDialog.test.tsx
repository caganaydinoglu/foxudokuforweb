;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
// ─────────────────────────────────────────────────────────────────────────────
// GİZLİ TEST GİRİŞİ diyalogu — firebase modülü taklit edilir (ağ yok).
// ─────────────────────────────────────────────────────────────────────────────
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TestLoginDialog } from '../components/TestLoginDialog'

const signInSpy = vi.fn()
vi.mock('../store/firebase', () => ({
  signInWithEmailPassword: (e: string, p: string) => signInSpy(e, p),
}))

let container: HTMLDivElement
let root: Root

const nativeSet = (el: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!
  setter.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  signInSpy.mockReset()
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('TestLoginDialog', () => {
  it('başarılı girişte onClose çağrılır ve sign-in fonksiyonu doğru argümanlarla çağrılır', async () => {
    signInSpy.mockResolvedValueOnce({ uid: 't1', displayName: 't1', email: 'a@b.test', photoUrl: null })
    const onClose = vi.fn()
    await act(async () => {
      root.render(createElement(TestLoginDialog, { onClose }))
    })
    const email = container.querySelector('input[type="email"]') as HTMLInputElement
    const pwd = container.querySelector('input[type="password"]') as HTMLInputElement
    const btn = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('Giriş yap')) as HTMLButtonElement
    await act(async () => {
      nativeSet(email, 'host@foxudoku.test')
      nativeSet(pwd, 'parola123')
    })
    await act(async () => { btn.click() })
    expect(signInSpy).toHaveBeenCalledWith('host@foxudoku.test', 'parola123')
    expect(onClose).toHaveBeenCalled()
  })

  it('hata durumunda hata mesajı gösterilir ve onClose çağrılmaz', async () => {
    const e = new Error('bad')
    ;(e as { code?: string }).code = 'auth/invalid-credential'
    signInSpy.mockRejectedValueOnce(e)
    const onClose = vi.fn()
    await act(async () => {
      root.render(createElement(TestLoginDialog, { onClose }))
    })
    const email = container.querySelector('input[type="email"]') as HTMLInputElement
    const pwd = container.querySelector('input[type="password"]') as HTMLInputElement
    const btn = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('Giriş yap')) as HTMLButtonElement
    await act(async () => {
      nativeSet(email, 'x@y.test')
      nativeSet(pwd, 'wrong')
    })
    await act(async () => { btn.click() })
    expect(onClose).not.toHaveBeenCalled()
    expect(container.textContent).toContain('E-posta veya parola hatalı.')
  })

  it('boş alanla gönderilemez (buton pasif)', async () => {
    const onClose = vi.fn()
    await act(async () => {
      root.render(createElement(TestLoginDialog, { onClose }))
    })
    const btn = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('Giriş yap')) as HTMLButtonElement
    expect(btn.disabled).toBe(true)
  })
})
