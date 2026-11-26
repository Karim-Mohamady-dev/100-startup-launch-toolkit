import { useEffect, useMemo, useRef, useState } from 'react'
import {
  RocketLaunch, ClipboardText, ListChecks, Megaphone, Wallet,
  CheckCircle, Circle, Trash, Plus, CaretDown, Gauge, Target, TrendUp,
} from '@phosphor-icons/react'
import en from '../locales/en/common.json'
import ar from '../locales/ar/common.json'

type Lang = 'en' | 'ar'
type Tab = 'overview' | 'validation' | 'planning' | 'checklist' | 'marketing' | 'budget'
const dicts: Record<Lang, Record<string, string>> = { en, ar }
const LANG_KEY = 'launchpad-lang'
const DATA_KEY = 'launchpad-v1'

interface CostItem { id: string; name: string; amount: number }
interface PlanSection { text: string; done: boolean }
interface MktChannel { active: boolean; budget: string }
interface ToolState {
  validation: number[]
  plan: PlanSection[]
  checklist: boolean[]
  marketing: MktChannel[]
  cash: string
  burn: string
  costs: CostItem[]
}
const defaultState: ToolState = {
  validation: [0, 0, 0, 0, 0],
  plan: Array.from({ length: 5 }, () => ({ text: '', done: false })),
  checklist: Array.from({ length: 14 }, () => false),
  marketing: Array.from({ length: 5 }, () => ({ active: false, budget: '' })),
  cash: '',
  burn: '',
  costs: [],
}
const CHECK_PHASES = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2]
const MKT_KEYS = ['chSocial', 'chContent', 'chEmail', 'chAds', 'chPartner']

function loadState(): ToolState {
  try {
    const raw = localStorage.getItem(DATA_KEY)
    if (!raw) return defaultState
    const d = JSON.parse(raw) as Partial<ToolState>
    return {
      validation: Array.isArray(d.validation) && d.validation.length === 5 ? d.validation : defaultState.validation,
      plan: Array.isArray(d.plan) && d.plan.length === 5 ? d.plan : defaultState.plan,
      checklist: Array.isArray(d.checklist) && d.checklist.length === 14 ? d.checklist : defaultState.checklist,
      marketing: Array.isArray(d.marketing) && d.marketing.length === 5 ? d.marketing : defaultState.marketing,
      cash: typeof d.cash === 'string' ? d.cash : '',
      burn: typeof d.burn === 'string' ? d.burn : '',
      costs: Array.isArray(d.costs) ? d.costs : [],
    }
  } catch { return defaultState }
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() =>
    (localStorage.getItem(LANG_KEY) as Lang) === 'ar' ? 'ar' : 'en')
  const t = (k: string) => dicts[lang][k] ?? k
  const [tab, setTab] = useState<Tab>('overview')
  const [data, setData] = useState<ToolState>(loadState)
  const [legal, setLegal] = useState<'privacy' | 'terms' | null>(null)
  const [faqOpen, setFaqOpen] = useState<number | null>(0)
  const [costName, setCostName] = useState('')
  const [costAmount, setCostAmount] = useState('')
  const [costError, setCostError] = useState('')
  const [resetArmed, setResetArmed] = useState(false)

  useEffect(() => {
    localStorage.setItem(LANG_KEY, lang)
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])
  useEffect(() => { localStorage.setItem(DATA_KEY, JSON.stringify(data)) }, [data])

  const fmt = useMemo(() => new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: 2 }), [lang])
  const fmt1 = useMemo(() => new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: 1 }), [lang])

  const valAnswered = data.validation.filter((v) => v > 0).length
  const valScore = valAnswered === 0 ? 0 : Math.round((data.validation.reduce((a, b) => a + b, 0) / 25) * 100)
  const planDone = data.plan.filter((p) => p.done).length
  const checkDone = data.checklist.filter(Boolean).length
  const mktPlanned = data.marketing.filter((m) => m.active && Number(m.budget) > 0).length
  const mktTotal = data.marketing.reduce((a, m) => a + (m.active ? Number(m.budget) || 0 : 0), 0)
  const budgetSet = data.cash.trim() !== '' && data.burn.trim() !== '' && Number(data.burn) > 0
  const runway = budgetSet ? Number(data.cash) / Number(data.burn) : null
  const totalCosts = data.costs.reduce((a, c) => a + c.amount, 0)
  const overall = Math.round(
    ((valAnswered / 5) * 100 + (planDone / 5) * 100 + (checkDone / 14) * 100 + (mktPlanned / 5) * 100 + (budgetSet ? 100 : 0)) / 5)

  const progress: { label: string; pct: number }[] = [
    { label: t('progressValidation'), pct: Math.round((valAnswered / 5) * 100) },
    { label: t('progressPlan'), pct: Math.round((planDone / 5) * 100) },
    { label: t('progressChecklist'), pct: Math.round((checkDone / 14) * 100) },
    { label: t('progressMarketing'), pct: Math.round((mktPlanned / 5) * 100) },
    { label: t('progressBudget'), pct: budgetSet ? 100 : 0 },
  ]
  const nextSteps = data.checklist.map((done, i) => ({ done, i })).filter((x) => !x.done).slice(0, 3)

  const update = (patch: Partial<ToolState>) => setData((d) => ({ ...d, ...patch }))
  const addCost = () => {
    if (costName.trim() === '') { setCostError(t('errorName')); return }
    const amt = Number(costAmount)
    if (!Number.isFinite(amt) || amt <= 0) { setCostError(t('errorNumber')); return }
    setCostError('')
    update({ costs: [...data.costs, { id: `${Date.now()}`, name: costName.trim(), amount: amt }] })
    setCostName(''); setCostAmount('')
  }

  const tabs: { id: Tab; icon: typeof Gauge; label: string }[] = [
    { id: 'overview', icon: Gauge, label: t('navOverview') },
    { id: 'validation', icon: Target, label: t('navValidation') },
    { id: 'planning', icon: ClipboardText, label: t('navPlanning') },
    { id: 'checklist', icon: ListChecks, label: t('navChecklist') },
    { id: 'marketing', icon: Megaphone, label: t('navMarketing') },
    { id: 'budget', icon: Wallet, label: t('navBudget') },
  ]
  const faqs = [1, 2, 3, 4, 5, 6].map((i) => ({ q: t(`faq${i}q`), a: t(`faq${i}a`) }))
  const phases = [t('phasePre'), t('phaseDay'), t('phasePost')]

  const tagRef = useRef<HTMLParagraphElement>(null)
  const [tagVisible, setTagVisible] = useState(false)
  useEffect(() => {
    const el = tagRef.current
    if (!el) return
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setTagVisible(true); obs.disconnect() } }, { threshold: 0.3 })
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  const tagWords = t('tagline').split(' ')

  const Bar = ({ pct }: { pct: number }) => (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[#e3e3e3]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-[#6d28d9] motion-base transition-[width]" style={{ width: `${pct}%` }} />
    </div>
  )

  return (
    <div className="min-h-screen bg-white text-[#181818]">
      <a href="#toolkit" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:start-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:rounded-lg">{t('skipContent')}</a>
      <header className="sticky top-4 z-40 mx-auto flex max-w-5xl items-center justify-between gap-4 rounded-2xl border border-[#e3e3e3] bg-white/90 px-4 py-2 shadow-sm backdrop-blur">
        <a href="#top" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6d28d9] text-white"><RocketLaunch size={18} weight="bold" /></span>
          <span className="title-2">{t('appName')}</span>
          <span className="caption-5 hidden text-[#666] sm:inline">{t('appTagline')}</span>
        </a>
        <nav className="hidden items-center gap-4 md:flex" aria-label="Main">
          <a className="title-4 hover:text-[#6d28d9] motion-hover" href="#toolkit">{t('navOverview')}</a>
          <a className="title-4 hover:text-[#6d28d9] motion-hover" href="#faq">{t('navFaq')}</a>
        </nav>
        <div className="flex items-center gap-2" role="group" aria-label="Language">
          {(['en', 'ar'] as Lang[]).map((l) => (
            <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l}
              className={`button-sm rounded-lg px-3 py-2 motion-hover active:scale-[0.98] ${lang === l ? 'bg-[#6d28d9] text-white' : 'border border-[#e3e3e3] bg-white'}`}>
              {l === 'en' ? 'English' : 'العربية'}
            </button>
          ))}
        </div>
      </header>

      <main id="top">
        <section className="bg-[#181818] px-4 py-16 text-white sm:py-24">
          <div className="mx-auto max-w-5xl">
            <h1 className="heading-1 hero-gradient max-w-[680px]">{t('heroTitle')}</h1>
            <p className="body-3 mt-6 max-w-[680px] text-[#d4d4d4]">{t('heroSubtitle')}</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a href="#toolkit" className="button-md rounded-lg bg-[#6d28d9] px-3 py-2 text-white motion-hover hover:bg-[#5b21b6] active:scale-[0.98]">{t('heroCta')}</a>
              <span className="caption-2 text-[#9b9b9b]">{t('heroNote')}</span>
            </div>
          </div>
        </section>

        <section className="px-4 py-16" aria-label="Tagline">
          <p ref={tagRef} className="heading-3 mx-auto max-w-[680px] text-center">
            {tagWords.map((w, i) => (
              <span key={i} className="motion-base inline-block transition-opacity duration-500"
                style={{ opacity: tagVisible ? 1 : 0.3, transitionDelay: `${Math.min(i * 60, 400)}ms` }}>{w}{' '}</span>
            ))}
          </p>
        </section>

        <section id="toolkit" className="mx-auto max-w-5xl px-4 pb-16">
          <div className="mb-8 flex flex-wrap gap-2" role="tablist" aria-label={t('appTagline')}>
            {tabs.map((tb) => {
              const Icon = tb.icon
              return (
                <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id}
                  onClick={() => setTab(tb.id)}
                  className={`button-sm flex items-center gap-2 rounded-lg px-3 py-2 motion-hover active:scale-[0.98] ${tab === tb.id ? 'bg-[#181818] text-white' : 'border border-[#e3e3e3] bg-white'}`}>
                  <Icon size={16} /> {tb.label}
                </button>
              )
            })}
          </div>
          <p className="caption-2 mb-8 text-[#666]">{t('autosaved')}</p>

          {tab === 'overview' && (
            <div className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-[#e3e3e3] bg-[#f5f5f5] p-8">
                  <p className="title-4 text-[#666]">{t('progressOverall')}</p>
                  <p className="heading-3 mt-2">{fmt.format(overall)} %</p>
                  <div className="mt-4"><Bar pct={overall} /></div>
                </div>
                <div className="rounded-2xl border border-[#e3e3e3] bg-[#f5f5f5] p-8">
                  <p className="title-4 text-[#666]">{t('summaryScore')}</p>
                  <p className="heading-3 mt-2">{valAnswered === 0 ? '—' : `${fmt.format(valScore)} %`}</p>
                  <p className="caption-2 mt-4 text-[#666]">{valAnswered === 0 ? t('valHint') : valScore >= 80 ? t('valStrong') : valScore >= 50 ? t('valMedium') : t('valWeak')}</p>
                </div>
                <div className="rounded-2xl border border-[#e3e3e3] bg-[#f5f5f5] p-8">
                  <p className="title-4 text-[#666]">{t('summaryRunway')}</p>
                  <p className="heading-3 mt-2">{runway === null ? '—' : `${fmt1.format(runway)} ${t('months')}`}</p>
                  <p className="caption-2 mt-4 flex items-center gap-2 text-[#666]"><TrendUp size={16} /> {t('budTitle')}</p>
                </div>
              </div>
              <div className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-8">
                <h2 className="heading-6 mb-6">{t('progressOverall')}</h2>
                <div className="grid gap-4">
                  {progress.map((p) => (
                    <div key={p.label}>
                      <div className="mb-2 flex justify-between"><span className="body-5">{p.label}</span><span className="caption-4">{fmt.format(p.pct)} %</span></div>
                      <Bar pct={p.pct} />
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-8">
                <h2 className="heading-6 mb-4">{t('nextSteps')}</h2>
                {nextSteps.length === 0 ? (
                  <p className="body-3">{t('nextStepsEmpty')}</p>
                ) : (
                  <ul className="grid gap-2">
                    {nextSteps.map(({ i }) => (
                      <li key={i}>
                        <button type="button" onClick={() => setTab('checklist')} className="body-3 flex items-center gap-2 rounded-lg px-2 py-2 text-start motion-hover hover:bg-[#f5f5f5] active:scale-[0.98]">
                          <Circle size={18} className="text-[#6d28d9]" /> {t(`c${i + 1}`)}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {tab === 'validation' && (
            <div className="rounded-2xl border border-[#e3e3e3] bg-[#f5f5f5] p-4 sm:p-8">
              <h2 className="heading-5 mb-2">{t('valTitle')}</h2>
              <p className="body-6 mb-8 text-[#666]">{t('valSub')} {t('valHint')}</p>
              <div className="grid gap-4">
                {data.validation.map((v, i) => (
                  <div key={i} className="rounded-2xl border border-[#e3e3e3] bg-white p-4">
                    <p className="title-3 mb-4">{t(`valQ${i + 1}`)}</p>
                    <div className="flex gap-2" role="radiogroup" aria-label={t(`valQ${i + 1}`)}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button key={n} type="button" role="radio" aria-checked={v === n}
                          onClick={() => update({ validation: data.validation.map((x, j) => (j === i ? n : x)) })}
                          className={`button-sm h-10 w-10 rounded-lg motion-hover active:scale-[0.98] ${v === n ? 'bg-[#6d28d9] text-white' : 'border border-[#e3e3e3] bg-white'}`}>
                          {fmt.format(n)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-8 rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-8" aria-live="polite">
                <p className="title-3">{t('valScore')}: {valAnswered === 0 ? '—' : `${fmt.format(valScore)} %`}</p>
                {valAnswered > 0 && <p className="body-3 mt-2">{valScore >= 80 ? t('valStrong') : valScore >= 50 ? t('valMedium') : t('valWeak')}</p>}
                <button type="button" onClick={() => update({ validation: [0, 0, 0, 0, 0] })}
                  className="button-sm mt-4 rounded-lg border border-[#e3e3e3] px-3 py-2 motion-hover hover:bg-[#f5f5f5] active:scale-[0.98]">{t('valReset')}</button>
              </div>
            </div>
          )}

          {tab === 'planning' && (
            <div className="rounded-2xl border border-[#e3e3e3] bg-[#f5f5f5] p-4 sm:p-8">
              <h2 className="heading-5 mb-2">{t('planTitle')}</h2>
              <p className="body-6 mb-4 text-[#666]">{t('planSub')}</p>
              <p className="body-5 mb-8">{t('planProgress')}: {fmt.format(planDone)} / 5</p>
              <div className="mb-8"><Bar pct={(planDone / 5) * 100} /></div>
              <div className="grid gap-4">
                {data.plan.map((s, i) => (
                  <div key={i} className="rounded-2xl border border-[#e3e3e3] bg-white p-4">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor={`plan-${i}`} className="title-2">{t(`planS${i + 1}t`)}</label>
                      <button type="button" onClick={() => update({ plan: data.plan.map((p, j) => (j === i ? { ...p, done: !p.done } : p)) })}
                        aria-pressed={s.done}
                        className={`button-sm flex items-center gap-2 rounded-lg px-3 py-2 motion-hover active:scale-[0.98] ${s.done ? 'bg-[#6d28d9] text-white' : 'border border-[#e3e3e3]'}`}>
                        {s.done ? <CheckCircle size={16} /> : <Circle size={16} />} {t('planDone')}
                      </button>
                    </div>
                    <p className="caption-2 mb-2 text-[#666]">{t(`planS${i + 1}h`)}</p>
                    <textarea id={`plan-${i}`} rows={3} value={s.text} placeholder={t('planWrite')}
                      onChange={(e) => update({ plan: data.plan.map((p, j) => (j === i ? { ...p, text: e.target.value } : p)) })}
                      className="w-full rounded-lg border border-[#e3e3e3] bg-white px-4 py-2 text-base focus:border-[#6d28d9] focus:outline-none" />
                    {s.text.trim() === '' && <p className="caption-2 mt-2 text-[#666]">{t('planEmpty')}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'checklist' && (
            <div className="rounded-2xl border border-[#e3e3e3] bg-[#f5f5f5] p-4 sm:p-8">
              <h2 className="heading-5 mb-2">{t('checkTitle')}</h2>
              <p className="body-6 mb-4 text-[#666]">{t('checkSub')}</p>
              <p className="body-5 mb-4">{t('checkProgress')}: {fmt.format(checkDone)} / 14</p>
              <div className="mb-8"><Bar pct={(checkDone / 14) * 100} /></div>
              {phases.map((phase, pi) => (
                <div key={pi} className="mb-8 last:mb-0">
                  <h3 className="title-1 mb-4">{phase}</h3>
                  <ul className="grid gap-2">
                    {data.checklist.map((done, i) => CHECK_PHASES[i] === pi && (
                      <li key={i}>
                        <button type="button" aria-pressed={done}
                          onClick={() => update({ checklist: data.checklist.map((x, j) => (j === i ? !x : x)) })}
                          className={`flex w-full items-center gap-2 rounded-lg border px-4 py-2 text-start motion-hover active:scale-[0.98] ${done ? 'border-[#6d28d9] bg-white' : 'border-[#e3e3e3] bg-white'}`}>
                          {done ? <CheckCircle size={20} className="shrink-0 text-[#6d28d9]" /> : <Circle size={20} className="shrink-0 text-[#666]" />}
                          <span className={`body-3 ${done ? 'text-[#666] line-through' : ''}`}>{t(`c${i + 1}`)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <button type="button" onClick={() => update({ checklist: Array.from({ length: 14 }, () => false) })}
                className="button-sm mt-4 rounded-lg border border-[#e3e3e3] bg-white px-3 py-2 motion-hover hover:bg-[#f5f5f5] active:scale-[0.98]">{t('checkReset')}</button>
            </div>
          )}

          {tab === 'marketing' && (
            <div className="rounded-2xl border border-[#e3e3e3] bg-[#f5f5f5] p-4 sm:p-8">
              <h2 className="heading-5 mb-2">{t('mktTitle')}</h2>
              <p className="body-6 mb-8 text-[#666]">{t('mktSub')}</p>
              <div className="grid gap-4">
                {data.marketing.map((m, i) => (
                  <div key={i} className="rounded-2xl border border-[#e3e3e3] bg-white p-4">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
                      <span className="title-2">{t(MKT_KEYS[i])}</span>
                      <button type="button" aria-pressed={m.active}
                        onClick={() => update({ marketing: data.marketing.map((x, j) => (j === i ? { ...x, active: !x.active } : x)) })}
                        className={`button-sm rounded-lg px-3 py-2 motion-hover active:scale-[0.98] ${m.active ? 'bg-[#6d28d9] text-white' : 'border border-[#e3e3e3]'}`}>
                        {t('mktActive')}
                      </button>
                    </div>
                    <label className="title-4 mb-2 block">{t('mktBudget')}</label>
                    <input type="number" inputMode="decimal" min="0" value={m.budget} disabled={!m.active}
                      onChange={(e) => update({ marketing: data.marketing.map((x, j) => (j === i ? { ...x, budget: e.target.value } : x)) })}
                      className="w-full rounded-lg border border-[#e3e3e3] bg-white px-4 py-2 text-base focus:border-[#6d28d9] focus:outline-none disabled:opacity-40"
                      placeholder="0" />
                    {m.active && mktTotal > 0 && (
                      <div className="mt-4">
                        <div className="mb-2 flex justify-between"><span className="caption-2 text-[#666]">{t('mktShare')}</span><span className="caption-4">{fmt.format(((Number(m.budget) || 0) / mktTotal) * 100)} %</span></div>
                        <Bar pct={((Number(m.budget) || 0) / mktTotal) * 100} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <p className="title-2 mt-8">{t('mktTotal')}: {fmt.format(mktTotal)}</p>
            </div>
          )}

          {tab === 'budget' && (
            <div className="rounded-2xl border border-[#e3e3e3] bg-[#f5f5f5] p-4 sm:p-8">
              <h2 className="heading-5 mb-2">{t('budTitle')}</h2>
              <p className="body-6 mb-8 text-[#666]">{t('budSub')}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="title-4 mb-2 block">{t('budCash')}</span>
                  <input type="number" inputMode="decimal" min="0" value={data.cash} onChange={(e) => update({ cash: e.target.value })}
                    className="w-full rounded-lg border border-[#e3e3e3] bg-white px-4 py-2 text-base focus:border-[#6d28d9] focus:outline-none" placeholder="0" />
                </label>
                <label className="block">
                  <span className="title-4 mb-2 block">{t('budBurn')}</span>
                  <input type="number" inputMode="decimal" min="0" value={data.burn} onChange={(e) => update({ burn: e.target.value })}
                    className="w-full rounded-lg border border-[#e3e3e3] bg-white px-4 py-2 text-base focus:border-[#6d28d9] focus:outline-none" placeholder="0" />
                </label>
              </div>
              <div className="mt-4 rounded-2xl border border-[#e3e3e3] bg-white p-4" aria-live="polite">
                <p className="title-2">{t('budRunway')}: {runway === null ? '—' : `${fmt1.format(runway)} ${t('months')}`}</p>
              </div>
              <h3 className="title-1 mt-8 mb-4">{t('budCosts')}</h3>
              <div className="grid gap-4 sm:grid-cols-[1fr_160px_auto]">
                <input type="text" value={costName} onChange={(e) => setCostName(e.target.value)} placeholder={t('budAddName')} aria-label={t('budAddName')}
                  className="w-full rounded-lg border border-[#e3e3e3] bg-white px-4 py-2 text-base focus:border-[#6d28d9] focus:outline-none" />
                <input type="number" inputMode="decimal" min="0" value={costAmount} onChange={(e) => setCostAmount(e.target.value)} placeholder={t('budAddAmount')} aria-label={t('budAddAmount')}
                  className="w-full rounded-lg border border-[#e3e3e3] bg-white px-4 py-2 text-base focus:border-[#6d28d9] focus:outline-none" />
                <button type="button" onClick={addCost}
                  className="button-sm flex items-center justify-center gap-2 rounded-lg bg-[#6d28d9] px-3 py-2 text-white motion-hover hover:bg-[#5b21b6] active:scale-[0.98]">
                  <Plus size={16} /> {t('budAdd')}
                </button>
              </div>
              {costError && <p className="caption-2 mt-2 text-red-700">{costError}</p>}
              {data.costs.length === 0 ? (
                <p className="body-6 mt-8 text-[#666]">{t('budEmpty')}</p>
              ) : (
                <ul className="mt-4 grid gap-2">
                  {data.costs.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-4 rounded-2xl border border-[#e3e3e3] bg-white p-4">
                      <span className="body-3">{c.name}</span>
                      <span className="flex items-center gap-4">
                        <span className="title-3">{fmt.format(c.amount)}</span>
                        <button type="button" onClick={() => update({ costs: data.costs.filter((x) => x.id !== c.id) })}
                          className="button-sm flex items-center gap-2 rounded-lg border border-[#e3e3e3] px-3 py-2 motion-hover hover:bg-[#f5f5f5] active:scale-[0.98]">
                          <Trash size={16} /> {t('budRemove')}
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="title-2 mt-4">{t('budTotal')}: {fmt.format(totalCosts)}</p>
            </div>
          )}

          <div className="mt-8 flex justify-end">
            <button type="button"
              onClick={() => { if (resetArmed) { setData(defaultState); setResetArmed(false) } else { setResetArmed(true); setTimeout(() => setResetArmed(false), 4000) } }}
              className="button-sm flex items-center gap-2 rounded-lg border border-red-300 px-3 py-2 text-red-700 motion-hover hover:bg-red-50 active:scale-[0.98]">
              <Trash size={16} /> {resetArmed ? t('clearAllArmed') : t('clearAll')}
            </button>
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-5xl px-4 pb-16">
          <h2 className="heading-5 mb-8">{t('faqTitle')}</h2>
          <div className="grid gap-4">
            {faqs.map((f, i) => (
              <div key={i} className="rounded-2xl border border-[#e3e3e3] bg-white">
                <button type="button" onClick={() => setFaqOpen(faqOpen === i ? null : i)} aria-expanded={faqOpen === i}
                  className="flex w-full items-center justify-between gap-4 px-4 py-4 text-start motion-hover hover:bg-[#f5f5f5] active:scale-[0.98]">
                  <span className="title-3">{f.q}</span>
                  <CaretDown size={18} className={`shrink-0 motion-base transition-transform ${faqOpen === i ? 'rotate-180' : ''}`} />
                </button>
                {faqOpen === i && <p className="body-6 px-4 pb-4 text-[#666]">{f.a}</p>}
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e3e3e3] px-4 py-8">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4">
          <p className="caption-2 text-[#666]">{t('footerNote')}</p>
          <div className="flex gap-4">
            <button type="button" onClick={() => setLegal('privacy')} className="title-4 hover:text-[#6d28d9]">{t('privacy')}</button>
            <button type="button" onClick={() => setLegal('terms')} className="title-4 hover:text-[#6d28d9]">{t('terms')}</button>
          </div>
        </div>
      </footer>

      {legal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl bg-white p-8">
            <h2 className="heading-6 mb-4">{legal === 'privacy' ? t('privacy') : t('terms')}</h2>
            <p className="body-3">{legal === 'privacy' ? t('privacyText') : t('termsText')}</p>
            <button type="button" onClick={() => setLegal(null)} className="button-md mt-8 w-full rounded-lg bg-[#181818] px-3 py-2 text-white motion-hover active:scale-[0.98]">{t('close')}</button>
          </div>
        </div>
      )}
    </div>
  )
}
