"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowRight, ChevronDown, Plus, ArrowUpRight, Check } from "lucide-react";
import { RelatedBrandLink } from "../sections/local-navigation";
import { SectionHeading } from "../ui/section-heading";
import styles from "./service-explorer.module.css";
import type guides from "./service-guides.json";

export type ServiceGuide = (typeof guides)[keyof typeof guides];
export type ExplorerData = {
  guide: ServiceGuide;
  issues: { title: string; text: string }[];
  logos: { name: string; slug: string; logo: string }[];
  decisionImage: string;
};

type Actions = {
  kind: string;
  brand: string;
  appliance: string;
  busy: boolean;
  selectType: (name: string) => void;
  request: (problem?: string, brand?: string) => void;
  coverage: string;
};

function Cabinet({ name }: { name: string }) {
  const short = name === "Undercounter";
  const width = name === "Single door" ? 52 : 96;
  const height = short ? 62 : 109;
  return (
    <svg width="100%" height="100%" viewBox="0 0 140 132" aria-hidden>
      <g transform={`translate(${(140-width)/2},${(125-height)/2})`}>
        <rect width={width} height={height} fill="#43566b" rx="3"/>
        <path d={`M4 5h${width-8} M4 9h${width-8}`} stroke="#91abc5" strokeWidth="2"/>
        {(width === 52 ? [0] : [0, 1]).map(i =>
          <g key={i} transform={`translate(${i*47},0)`}>
            <rect x="2" y="14" width={width===52?48:45} height={height-17} rx="2" fill="#d9e5ef"/>
            <rect x={i ? 5 : 40} y="22" width="4" height="19" rx="2" fill="#415770"/>
          </g>
        )}
        <path d={`M6 ${height}v5m${width-12} 0v-5`} stroke="#344157" strokeWidth="5"/>
      </g>
    </svg>
  );
}

export function ServiceExplorer({
  data, kind, brand, appliance, busy, selectType, request, coverage,
}: Actions & { data: ExplorerData }) {
  const { guide, issues, logos, decisionImage } = data;
  const [expanded, setExpanded] = useState(false);
  const [comparison, setComparison] = useState(0);
  const selected = guide.types.find(t => t.name === kind);
  const title = appliance.toLowerCase();
  const visible = guide.types[comparison];

  return (
    <div className={styles.explorer}>
      <section id="types">
        <div className={styles.wrap}>
          <SectionHeading eyebrow="Find your appliance" title={`What kind of ${title} do you have?`}
            description="Choose the closest match or start with the symptom if you’re unsure." />
          <div className={styles.types} data-six={guide.types.length === 6}>
            {guide.types.map((type, i) => (
              <button key={type.name} disabled={busy} aria-pressed={kind === type.name}
                onClick={() => {selectType(kind === type.name ? "" : type.name); setComparison(i);}}>
                <span className={styles.product}>
                  {appliance === "Commercial Refrigerator" ? <Cabinet name={type.name}/> : <>
                    {type.name === "Stacked washer" && <Image src="/brand-studio/fisher-paykel-dryer.webp" width={146} height={146} alt="" />}
                    <Image src={type.image} width={146} height={146} alt="" />
                    {type.name === "Stacked dryer" && <Image src="/brand-studio/lg-washer.webp" width={146} height={146} alt="" />}
                    {type.name === "Double oven" && <Image src={type.image} width={146} height={146} alt="" />}
                  </>}
                </span>
                {type.name}
              </button>
            ))}
          </div>
          <div className={styles.hint} key={kind}>
            {selected && <p role="status">{selected.hint}</p>}
            <a href="#details">Browse problems <ArrowRight size={16}/></a>
          </div>
        </div>
      </section>
      <section id="details">
        <div className={styles.wrap}>
          <SectionHeading eyebrow={`Common ${appliance} Problems`} title={`What’s happening with your ${title}?`}
            description={coverage} />
          <div className={styles.problems}>
            {issues.map((issue, i) => (
              <article key={issue.title}>
                <details>
                  <summary>
                    <span><strong>{guide.problems[i].title}</strong><Plus size={19}/></span>
                    <span>{guide.problems[i].prompt}</span>
                  </summary>
                  <p><b>What we check</b>{issue.text}</p>
                </details>
                <button disabled={busy} onClick={() => request(issue.title)}>
                  Request repair <ArrowRight size={16}/>
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section id="brands">
        <div className={styles.wrap}>
          <SectionHeading eyebrow={logos.length ? `${logos.length} ${title} brands` : "Commercial equipment"}
            title={logos.length ? `Find your ${title} brand` : "Check your commercial refrigerator model"}
            description={logos.length ? "Select a logo to add the brand to your request. Use the arrow to view its repair guide."
              : "Share the manufacturer, model and temperature issue. We’ll confirm whether we can service the equipment before booking."}/>
          {logos.length > 0 && <div className={styles.logos}>
            {logos.map((b,i) => (
              <div key={b.slug} hidden={i >= 12 && !expanded} data-selected={brand===b.name}>
                <button disabled={busy} aria-label={`Choose ${b.name}`} aria-pressed={brand === b.name} onClick={() => request(undefined,b.name)}>
                  <Image src={b.logo} width={150} height={54} unoptimized alt={b.name} />
                  {brand === b.name && <Check size={16}/>}
                </button>
                <RelatedBrandLink slug={b.slug} className={styles.link}>
                  <span className="sr-only">{b.name} repair guide</span><ArrowUpRight size={17}/>
                </RelatedBrandLink>
              </div>
            ))}
          </div>}
          <div className={styles.hint}>
            {logos.length > 12 && <button aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
              {expanded ? "Show fewer brands" : `See ${logos.length-12} more brands`} <ChevronDown size={16}/>
            </button>}
            {!logos.length && <button disabled={busy} onClick={() => request()}>Request a model check <ArrowRight size={16}/></button>}
          </div>
        </div>
      </section>
      <section className={styles.decision}>
        <div className={styles.wrap}>
          <div>
            <small>Your repair decision</small>
            <h2>Repair or replace your {title}?</h2>
            <div className={styles.tabs}>
              {guide.types.map((t,i) => <button key={t.name} aria-pressed={comparison === i}
                onClick={()=>setComparison(i)}>{t.name}</button>)}
            </div>
            <p key={comparison} aria-live="polite">{visible.decision}</p>
            <a href="#contact" className="depth-btn depth-schedule">Request a diagnosis <ArrowRight size={16}/></a>
          </div>
          <Image src={decisionImage} alt="" width={720} height={440} sizes="(max-width: 800px) 90vw, 540px" />
        </div>
      </section>
    </div>
  );
}
