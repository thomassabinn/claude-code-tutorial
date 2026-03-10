import { describe, it, expect } from 'vitest'
import { needsBrowserFetch } from '../browser-fetcher'

describe('needsBrowserFetch', () => {
  it('returns true for IP:port URLs with small content', () => {
    expect(needsBrowserFetch('http://177.136.250.170:5656/page', 2000)).toBe(true)
  })

  it('returns false for IP:port URLs with large content', () => {
    expect(needsBrowserFetch('http://177.136.250.170:5656/page', 10000)).toBe(false)
  })

  it('returns true for SCPIWEB URLs', () => {
    expect(needsBrowserFetch('http://scpiweb.example.com/page', 1000)).toBe(true)
  })

  it('returns true for e-cidade URLs', () => {
    expect(needsBrowserFetch('http://ecidade.example.com/page', 500)).toBe(true)
  })

  it('returns false for normal URLs with sufficient content', () => {
    expect(needsBrowserFetch('https://portal.gov.br/receita', 5000)).toBe(false)
  })

  it('returns false for normal URLs even with small content', () => {
    expect(needsBrowserFetch('https://portal.gov.br/receita', 100)).toBe(false)
  })

  it('threshold is 8000 chars', () => {
    expect(needsBrowserFetch('http://177.136.250.170:5656/page', 7999)).toBe(true)
    expect(needsBrowserFetch('http://177.136.250.170:5656/page', 8001)).toBe(false)
  })
})
