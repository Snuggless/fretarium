import { assetPath } from "@/lib/base-path";

const capabilities = [
  {
    label: "Chord workbench",
    detail: "Generated voicings, never copied charts.",
  },
  {
    label: "Scale paths",
    detail: "Whole-neck views and degree-anchored positions.",
  },
  {
    label: "Key explorer",
    detail: "Circle of fifths, signatures, relatives, and chords.",
  },
  {
    label: "Note trainer",
    detail: "Focused recall practice without audio or an account.",
  },
];

export default function Home() {
  return (
    <main className="proof-shell">
      <header className="bench-header">
        <a className="wordmark" href={assetPath("/")} aria-label="Fretarium home">
          <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
            <path d="M8 8v32M16 5v38M24 4v40M32 5v38M40 8v32" />
            <path d="M6 15h36M6 24h36M6 33h36" />
            <circle cx="16" cy="15" r="3.8" />
            <circle cx="32" cy="33" r="3.8" />
          </svg>
          <span>Fretarium</span>
        </a>
        <span className="deploy-stamp">
          <span aria-hidden="true" />
          Pages path proof
        </span>
      </header>

      <section className="bench-intro" aria-labelledby="proof-title">
        <div>
          <p className="build-note">Static · private · instrument-first</p>
          <h1 id="proof-title">
            Guitar theory,
            <br />
            measured to your fretboard.
          </h1>
          <p className="intro-copy">
            A local-first workbench for chords, scales, keys, and deliberate note
            practice. Nothing leaves this browser.
          </p>
        </div>

        <div className="neck-preview" aria-label="Six guitar strings">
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

      <section className="capability-strip" aria-label="Fretarium tools">
        {capabilities.map((capability) => (
          <article className="capability" key={capability.label}>
            <h2>{capability.label}</h2>
            <p>{capability.detail}</p>
          </article>
        ))}
      </section>

      <footer className="bench-footer">
        <p>MIT licensed · v1 foundation</p>
        <p>Open-source guitar practice, under no cloud.</p>
      </footer>
    </main>
  );
}
