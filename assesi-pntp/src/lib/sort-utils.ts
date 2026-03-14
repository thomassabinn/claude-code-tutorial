/**
 * Natural/numeric sort comparator for PNTP criterion codes.
 * Sorts "1.1" < "1.2" < "2.1" < "10.1" < "10.2" < "20.11"
 * (standard string sort would put "10.1" before "2.1")
 */
export function naturalSortCriterionCode(a: string, b: string): number {
  const parseCode = (c: string): [number, number] => {
    const parts = c.split('.')
    return [parseInt(parts[0]) || 0, parseInt(parts[1]) || 0]
  }
  const [aMaj, aMin] = parseCode(a)
  const [bMaj, bMin] = parseCode(b)
  return aMaj !== bMaj ? aMaj - bMaj : aMin - bMin
}
