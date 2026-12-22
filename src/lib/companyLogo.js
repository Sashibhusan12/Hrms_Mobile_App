import { useEffect, useState } from "react";
import { get, getServer } from "./api";

/**
 * The company's own logo (Company profile → logoUrl), as an <Image> source; the Staffique mark when the
 * company has none. Asked once per app run (any signed-in user may read the profile).
 */
export const STAFFIQUE_MARK = require("../../assets/mark.png");

let cached; // undefined = not asked yet · null = none · { uri }
let asking = null;

const full = (url) => (/^https?:\/\//i.test(url) ? url : `${getServer()}${url.startsWith("/") ? "" : "/"}${url}`);

function fetchLogo() {
  if (!asking) {
    asking = get("/Company/get-profile")
      .then((p) => { cached = p?.logoUrl ? { uri: full(String(p.logoUrl)) } : null; return cached; })
      .catch(() => { asking = null; return null; }); // ask again next time
  }
  return asking;
}

/** → { source, isCompany }: the company logo when there is one, otherwise the Staffique mark. */
export function useCompanyLogo() {
  const [logo, setLogo] = useState(cached === undefined ? null : cached);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    let live = true;
    if (cached === undefined) fetchLogo().then((l) => { if (live) setLogo(l); });
    return () => { live = false; };
  }, []);
  const company = !!logo && !broken;
  return { source: company ? logo : STAFFIQUE_MARK, isCompany: company, onError: () => setBroken(true) };
}
