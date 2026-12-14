import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { sitePath } from '@/lib/site-path'
import type { LiveMount, LiveProps } from './types'
import { useIllustrationPause } from './motion-preference'
import { observeReading } from './reading'
import { stillsOnly } from './graphics'
import './live.css'

const reducedQuery='(prefers-reduced-motion: reduce)'

function plate({kind, value = 0, count = 0, completed}: LiveProps) {
  switch (kind) {
    case 'calendar': return '-' + (((value % 12) + 12) % 12)
    case 'applications': return completed ? '-done' : ''
    case 'portfolio': return count ? '' : '-empty'
    case 'documents': {
      const shown = Math.min(value, count)
      return !shown ? '-empty' : shown > 2 ? '-stack' : ''
    }
    default: return ''
  }
}

export function LiveObject(props: LiveProps) {
  const {kind,className=''}=props
  const root=useRef<HTMLDivElement>(null)
  const handle=useRef<LiveMount | undefined>(undefined)
  const latest=useRef(props)
  const [reduced,setReduced]=useState(()=>window.matchMedia(reducedQuery).matches)
  const [paused,setPaused]=useIllustrationPause()
  const [frame,setFrame]=useState(false)
  const [unavailable,setUnavailable]=useState(stillsOnly)
  const [close,setClose]=useState(false)
  const [still,setStill]=useState<string>()
  const [first,setFirst]=useState(false)
  const [enabled,setEnabled]=useState(!paused)
  const hold=useRef({paused,close})
  const suffix=plate(props)
  const needsPlate=!frame||unavailable||reduced

  useEffect(()=>{
    const mq=window.matchMedia(reducedQuery)
    const sync=()=>setReduced(mq.matches)
    mq.addEventListener('change',sync)
    return ()=>mq.removeEventListener('change',sync)
  },[])
  useLayoutEffect(()=>{
    const el=root.current
    // Resolve the aspect before requesting a single image.
    // Once the sculpture is live, a month change shouldn't fetch a hidden plate.
    if(!el||!needsPlate)return
    const fit=()=>{
      const narrow=el.clientWidth/Math.max(1,el.clientHeight)<1.36
      setStill(sitePath('images/orbit/'+kind+suffix+(narrow?'-narrow':'')+'.webp'))
    }
    fit()
    if(typeof ResizeObserver==='undefined'){
      window.addEventListener('resize',fit)
      return ()=>window.removeEventListener('resize',fit)
    }
    const ro=new ResizeObserver(fit)
    ro.observe(el)
    return ()=>ro.disconnect()
  },[kind,suffix,needsPlate])
  useLayoutEffect(()=>{
    const el=root.current
    if(!el||typeof IntersectionObserver==='undefined'||typeof ResizeObserver==='undefined')return
    const io=new IntersectionObserver(([entry])=>{
      if(!entry?.isIntersecting)return
      setFirst(true)
      io.disconnect()
    },{rootMargin:'140px'})
    io.observe(el)
    return ()=>io.disconnect()
  },[])
  useEffect(()=>kind==='plus' ? undefined : observeReading(setClose),[kind])

  useLayoutEffect(()=>{latest.current=props;handle.current?.update(props)},[props])
  useLayoutEffect(()=>{
    hold.current={paused,close}
    handle.current?.suspend(paused||close,paused)
    if(!paused)setEnabled(true)
  },[paused,close])

  useEffect(()=>{
    const node=root.current
    if(!node||!first||!enabled||reduced||unavailable)return
    const controller=new AbortController()
    const {signal}=controller
    const fail=()=>{if(!signal.aborted){setFrame(false);setUnavailable(true)}}
    void import('./runtime').then(async runtime=>{
      if(signal.aborted)return
      const rig=await runtime.showObject(node,latest.current,signal,()=>{
        if(!signal.aborted)setFrame(true)
      }, fail)
      if(!rig||signal.aborted)return
      handle.current=rig
      rig.update(latest.current)
      const current=hold.current
      rig.suspend(current.paused||current.close,current.paused)
    }).catch(fail)
    return ()=>{controller.abort();handle.current=undefined;setFrame(false)}
  },[first,enabled,reduced,unavailable,kind])

  function toggle() {
    setPaused(!paused)
  }
  return <div className={'orbit-live '+className} data-kind={kind} data-active={frame&&!reduced||undefined}>
    {still&&<img alt="" aria-hidden="true" className="orbit-object-still" draggable="false" src={still} />}
    <div ref={root} className="orbit-object-host" aria-hidden="true" />
    {!reduced&&!unavailable&&<button className="orbit-object-toggle" type="button" onClick={toggle} aria-pressed={paused}
      aria-label={paused?'Включить движение иллюстраций':'Приостановить движение иллюстраций'}
      title={paused?'Включить движение':'Приостановить движение'}>
      {paused?<Play aria-hidden size={16} />:<Pause aria-hidden size={16} strokeWidth={2.25} />}
    </button>}
  </div>
}
