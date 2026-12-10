import Link from "next/link";

import { STRINGS } from "@/lib/strings/en";

export default function Home() {
  return (
    <main className="proof-shell">
      <section className="bench-intro" aria-labelledby="proof-title">
        <div>
          <p className="build-note">{STRINGS.home.eyebrow}</p>
          <h1 id="proof-title">{STRINGS.home.title}</h1>
          <p className="intro-copy">{STRINGS.home.intro}</p>
          <Link className="button button-primary home-action" href="/chords/">
            {STRINGS.home.primaryAction}
          </Link>
        </div>

        <div className="neck-preview" aria-label={STRINGS.home.neckLabel}>
          <div className="nut" />
          {Array.from({ length: 6 }, (_, stringIndex) => (
            <div className={`string string-${stringIndex + 1}`} key={stringIndex}>
              {Array.from({ length: 4 }, (_, fretIndex) => (
                <span className="fret" key={fretIndex} />
              ))}
              {stringIndex === 1 && <span className="note-marker marker-a">A</span>}
              {stringIndex === 3 && <span className="note-marker marker-c">C</span>}
            </div>
          ))}
        </div>
      </section>

      <section className="capability-strip" aria-label={STRINGS.home.toolsLabel}>
        {STRINGS.home.capabilities.map((capability) => (
          <Link className="capability" href={capability.href} key={capability.label}>
            <h2>{capability.label}</h2>
            <p>{capability.detail}</p>
          </Link>
        ))}
      </section>

      <footer className="bench-footer">
        <p>{STRINGS.home.footerLicense}</p>
        <p>{STRINGS.home.footerPrivacy}</p>
      </footer>
    </main>
  );
}
