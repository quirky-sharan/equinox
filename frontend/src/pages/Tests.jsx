import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Search, TestTube, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Places } from '../components/CareAdvice'
import { Item, Stagger } from '../components/motion'
import { ErrorNote, Loading, usePageTitle } from '../components/ui'
import { api } from '../lib/api'
import { day } from '../lib/format'

const STATUS = { planned: 'To do', booked: 'Booked', done: 'Done' }

function Mine({ test, change }) {
  const [result, setResult] = useState(test.result)
  const save = (body) => change.mutate({ to: `/${test.id}`, method: 'PATCH', body })
  return (
    <Item as="li" className="card stack" style={{ '--gap': '.8rem', alignContent: 'start' }}>
      <div className="row between" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><h3 className="h3">{test.name}</h3>
        <button className="icon-btn" style={{ margin: '-.5rem -.6rem 0 0' }} aria-label={`Delete ${test.name}`} disabled={change.isPending} onClick={() => change.mutate({ to: `/${test.id}`, method: 'DELETE' })}><Trash2 size={17} /></button></div>
      {test.prep && test.status !== 'done' && <p className="small muted">{test.prep}</p>}
      <div className="segments" role="group" aria-label="Status">{Object.entries(STATUS).map(([key, label]) => <button key={key} aria-pressed={test.status === key} disabled={change.isPending} onClick={() => save({ status: key })}>{label}</button>)}</div>
      {test.status !== 'planned' && <label className="field"><span>Date</span><input className="input" type="date" value={test.date || ''} onChange={(e) => /^(20\d\d-.*)?$/.test(e.target.value) && save({ date: e.target.value })} /></label>}
      {test.status === 'done' && (
        <form className="stack" style={{ '--gap': '.6rem' }} onSubmit={(e) => { e.preventDefault(); save({ result }) }}>
          <label className="field"><span>Result</span><textarea className="input" rows={2} maxLength={1000} placeholder="Copy it from the lab report, with the normal range" value={result} onChange={(e) => setResult(e.target.value)} /></label>
          {result !== test.result && <button className="btn small-btn" style={{ justifySelf: 'start' }} disabled={change.isPending}>Save result</button>}
        </form>
      )}
      {test.assessment_id && <p className="small"><Link className="link" to={`/app/results/${test.assessment_id}?view=care`}>From this check</Link></p>}
    </Item>
  )
}

function Suggested({ tests, change }) {
  return (
    <section className="stack">
      <div className="stack" style={{ '--gap': '.4rem' }}><h2 className="h2">Recommended <em>for you</em></h2><p className="muted">Based on what you told Pulse in your checks. Ask a doctor before you pay for any: you may need fewer, or different ones.</p></div>
      <Stagger as="ul" className="columns">{tests.map((t) => (
        <Item as="li" key={t.id} className="card stack" style={{ '--gap': '.55rem', alignContent: 'start' }}>
          <h3 className="h3">{t.name}</h3>
          <p>{t.why}</p>
          <p className="small muted">{t.sample}. {t.prep}</p>
          <p className="small"><Link className="link" to={`/app/results/${t.assessment_id}?view=care`}>From your check on {day(t.checked_at)}</Link></p>
          <button className="btn quiet small-btn" style={{ justifySelf: 'start' }} disabled={change.isPending} aria-label={`Add ${t.name} to my tests`} onClick={() => change.mutate({ body: { test_id: t.id, assessment_id: t.assessment_id } })}><Plus size={16} aria-hidden /> Add to my tests</button>
        </Item>
      ))}</Stagger>
    </section>
  )
}

export default function Tests() {
  usePageTitle('Lab tests')
  const client = useQueryClient()
  const { data, error, refetch, isPending } = useQuery({ queryKey: ['tests'], queryFn: () => api('/tests') })
  const change = useMutation({
    mutationFn: ({ to = '', method = 'POST', body }) => api(`/tests${to}`, { method, body }),
    onSuccess: (mine) => client.setQueryData(['tests'], (old) => ({ ...old, mine, suggested: old.suggested.filter((s) => !mine.some((t) => t.test_id === s.id && t.status !== 'done')) })),
  })
  const [words, setWords] = useState('')
  if (isPending) return <Loading full />
  if (error) return <div className="page"><ErrorNote error={error} retry={refetch} /></div>
  const query = words.trim().toLowerCase()
  const found = data.catalogue.filter((t) => !query || `${t.name} ${t.group} ${t.what}`.toLowerCase().includes(query))
  const have = new Set(data.mine.filter((t) => t.status !== 'done').map((t) => t.test_id))
  return (
    <div className="page">
      <header className="stack" style={{ '--gap': '.5rem' }}><h1 className="h1">Your <em>lab tests</em></h1><p className="lead">Keep the tests your doctor asked for, book them, and write down the results.</p></header>
      {data.suggested.length > 0 && <Suggested tests={data.suggested} change={change} />}
      {data.mine.length > 0
        ? <Stagger as="ul" className="columns">{data.mine.map((t) => <Mine key={t.id} test={t} change={change} />)}</Stagger>
        : <section className="card stack empty"><TestTube size={28} aria-hidden /><h2 className="h3">No tests yet</h2><p className="muted">{data.suggested.length ? 'Add one from the suggestions above, or search below.' : 'Finish a check and the tests doctors often order for it are recommended here. You can also add one below.'}</p></section>}
      <ErrorNote error={change.error} />
      <section className="stack" style={{ '--gap': '.7rem' }}>
        <h2 className="h2">Book a test</h2>
        {data.places.length > 0
          ? <><p className="muted">These sites take bookings online, and many send someone to your home to take the sample. Compare prices first.</p><Places places={data.places} /></>
          : <p className="muted">We don’t know a trusted booking site for your country yet. A lab near you can usually be booked by phone.</p>}
        <p><Link className="link" to="/app/care?kind=lab">Find a lab near me</Link></p>
      </section>
      <section className="stack">
        <h2 className="h2">Add a test</h2>
        <label className="search"><span className="sr">Search tests</span><Search size={18} aria-hidden /><input className="input" type="search" maxLength={120} placeholder="Search, e.g. thyroid, sugar, vitamin" value={words} onChange={(e) => setWords(e.target.value)} /></label>
        <ul className="list">
          {found.slice(0, query ? 40 : 8).map((t) => (
            <li key={t.id} className="entry"><div className="stack" style={{ '--gap': '.15rem' }}><h3 className="h3">{t.name}</h3><p className="small muted">{t.what}</p></div>
              {have.has(t.id) ? <span className="small muted">Added</span> : <button className="btn quiet small-btn" disabled={change.isPending} aria-label={`Add ${t.name}`} onClick={() => change.mutate({ body: { test_id: t.id } })}><Plus size={16} aria-hidden /> Add</button>}</li>
          ))}
        </ul>
        {query.length > 1 && <button className="btn quiet" style={{ justifySelf: 'start' }} disabled={change.isPending} onClick={() => change.mutate({ body: { name: words.trim() } }, { onSuccess: () => setWords('') })}><Plus size={17} aria-hidden /> Add “{words.trim()}” as I wrote it</button>}
      </section>
      <p className="small muted">A test result only means something together with how you feel and an examination. Ask your doctor what yours means.</p>
    </div>
  )
}
