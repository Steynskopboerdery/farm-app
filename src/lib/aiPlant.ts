// Plant check: what the AI is asked about a photo of a sick plant, and how its answer is tidied.
// Used by the Worker (/api/read-photo, mode "disease") and tested here.

export const CAUSE_KINDS = ['disease', 'pest', 'deficiency', 'weed', 'herbicide', 'weather', 'other'] as const
export type CauseKind = (typeof CAUSE_KINDS)[number]
export interface PlantCause { name: string; kind: CauseKind; confidence: number; signs: string; check: string; action: string }
export interface PlantReading { photoOk: boolean; healthy: boolean; crop: string; causes: PlantCause[]; note: string }

/** Problems seen on winter grain and canola in the Western Cape, to steer the model towards likely answers. */
const LIKELY: Record<string, string> = {
  wheat: 'leaf rust, stripe rust, stem rust, septoria tritici blotch, powdery mildew, take-all, aphids (Russian wheat aphid), nitrogen shortage',
  barley: 'net blotch (net and spot form), scald, powdery mildew, leaf rust, ramularia, aphids, nitrogen or manganese shortage',
  oats: 'crown rust, stem rust, BYDV (red leaves), aphids',
  canola: 'blackleg, sclerotinia stem rot, alternaria, white leaf spot, diamondback moth, aphids, slugs, sulphur or boron shortage',
  lupins: 'brown spot, anthracnose, aphids, manganese shortage',
}

export function plantPrompt(crop: string, stage: string, month: string, lang: 'en' | 'af'): string {
  const c = crop.toLowerCase()
  return [
    'You are helping a farmer in the Western Cape, South Africa (winter rainfall, dryland grain and canola) to find out what is wrong with a plant in a photo.',
    `Crop: ${crop || 'not given (say what you see)'}. Growth stage: ${stage || 'not given'}. Month: ${month}.`,
    LIKELY[c] ? `Common problems here for this crop: ${LIKELY[c]}.` : '',
    'Look carefully at the leaves, stems and colour pattern. Give up to 3 likely causes, most likely first. Be honest about doubt: if the photo is blurry, too far away or not a plant, say photoOk false.',
    'For each cause: what it is, which kind (disease, pest, deficiency, weed, herbicide, weather or other), how sure you are (0-100), which signs in the photo point to it, what the farmer should check in the field to be sure, and the TYPE of action only (e.g. "fungicide for rust", "lime", "nitrogen top-dress") with no product names or rates.',
    `Write all text in ${lang === 'af' ? 'Afrikaans' : 'plain English'}, short and simple.`,
    'Answer ONLY with JSON in this shape:',
    '{"photoOk":true,"healthy":false,"crop":"wheat","causes":[{"name":"Leaf rust","kind":"disease","confidence":70,"signs":"...","check":"...","action":"..."}],"note":"..."}',
  ].filter(Boolean).join('\n')
}

const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export function cleanPlant(raw: unknown): PlantReading {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const list = Array.isArray(o.causes) ? o.causes : []
  const causes: PlantCause[] = list.slice(0, 3).map((x) => {
    const c = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
    const kind = str(c.kind, 20).toLowerCase()
    let conf = Number(c.confidence)
    if (Number.isFinite(conf) && conf > 0 && conf <= 1) conf *= 100
    return {
      name: str(c.name, 80),
      kind: (CAUSE_KINDS as readonly string[]).includes(kind) ? kind as CauseKind : 'other',
      confidence: Number.isFinite(conf) ? Math.max(0, Math.min(100, Math.round(conf))) : 0,
      signs: str(c.signs), check: str(c.check), action: str(c.action),
    }
  }).filter((c) => c.name)
  causes.sort((a, b) => b.confidence - a.confidence)
  return { photoOk: o.photoOk !== false, healthy: o.healthy === true && !causes.length, crop: str(o.crop, 40), causes, note: str(o.note, 400) }
}
