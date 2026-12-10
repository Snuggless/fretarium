import Link from "next/link";

import { STRINGS } from "@/lib/strings/en";

export const metadata = {
  title: "Offline",
};

export default function OfflinePage() {
  return (
    <main className="utility-page offline-page">
      <div className="utility-mark" aria-hidden="true">
        ≈
      </div>
      <h1>{STRINGS.offline.title}</h1>
      <p>{STRINGS.offline.body}</p>
      <Link className="button button-primary" href="/">
        {STRINGS.offline.returnHome}
      </Link>
    </main>
  );
}
