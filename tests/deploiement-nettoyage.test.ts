// The cleaning of old deployments after a deployment (scripts/deploiement/nettoyer.mjs): which ones are kept, which
// ones are examined for deletion, and when nothing at all is deleted.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AGE_APERCU_MS,
  planDeNettoyage,
  refusDeSuppression,
  SUPPRESSIONS_MAX,
} from "../scripts/deploiement/nettoyer.mjs";

/** A time far after every deployment of the list below: they are all old unless a test says otherwise. */
const LOIN = 1_000_000 + AGE_APERCU_MS;

type Etat = "READY" | "ERROR" | "CANCELED" | "BUILDING" | "QUEUED" | "DELETED";
const depl = (uid: string, created: number, target: "production" | null = "production", state: Etat = "READY") => ({
  uid,
  created,
  target,
  state,
});

describe("the plan of the cleaning", () => {
  const liste = {
    deployments: [
      depl("dpl_p5", 500),
      depl("dpl_p4", 400),
      depl("dpl_p3", 300),
      depl("dpl_p2", 200),
      depl("dpl_p1", 100),
      depl("dpl_prev", 450, null),
      depl("dpl_err", 480, "production", "ERROR"),
      depl("dpl_ann", 470, null, "CANCELED"),
      depl("dpl_build", 600, "production", "BUILDING"),
      depl("dpl_file", 610, null, "QUEUED"),
      depl("dpl_sup", 50, null, "DELETED"),
    ],
  };

  it("keeps the current production and the one before it, and examines every other finished deployment", () => {
    const plan = planDeNettoyage(liste, "dpl_p5", LOIN);
    expect(plan?.gardees).toEqual(["dpl_p5", "dpl_p4"]);
    // The oldest first.
    expect(plan?.candidats).toEqual(["dpl_p1", "dpl_p2", "dpl_p3", "dpl_prev", "dpl_ann", "dpl_err"]);
    // The one being built or queued is never a candidate; a deleted one is not counted.
    expect(plan?.enCours).toBe(2);
  });

  it("keeps the good production before a bad one, before the next deployment as after it", () => {
    // dpl_p5 is in place and found bad: dpl_p4 is the way back, until a newer production is ready.
    expect(planDeNettoyage(liste, "dpl_p5", LOIN)?.candidats).not.toContain("dpl_p4");
    // No other rule exists: the tool knows no option that keeps fewer.
    expect(readFileSync("scripts/deploiement/nettoyer.mjs", "utf8")).not.toContain("--avant");
  });

  it("keeps the production that the project names now even when it is not among the newest", () => {
    const plan = planDeNettoyage(liste, "dpl_p1", LOIN);
    expect(plan?.gardees).toEqual(["dpl_p5", "dpl_p4", "dpl_p1"]);
    expect(plan?.candidats).not.toContain("dpl_p1");
  });

  it("keeps a preview made in the last twelve hours (it is being checked) but not an old production or a failed one", () => {
    const maintenant = 10 * AGE_APERCU_MS;
    const frais = {
      deployments: [
        depl("dpl_p3", maintenant - 1),
        depl("dpl_p2", maintenant - 2),
        depl("dpl_p1", maintenant - 3),
        depl("dpl_vieux", maintenant - 4),
        depl("dpl_apercu_frais", maintenant - AGE_APERCU_MS + 1, null),
        depl("dpl_apercu_vieux", maintenant - AGE_APERCU_MS, null),
        depl("dpl_apercu_sans_date", Number.NaN, null),
        depl("dpl_prod_erreur_fraiche", maintenant - 5, "production", "ERROR"),
      ],
    };
    const plan = planDeNettoyage(frais, "dpl_p3", maintenant);
    expect(plan?.candidats).toEqual(
      ["dpl_apercu_vieux", "dpl_prod_erreur_fraiche", "dpl_vieux", "dpl_p1"].sort((a, b) => {
        const date = (id: string) => frais.deployments.find((d) => d.uid === id)?.created ?? 0;
        return date(a) - date(b);
      }),
    );
    expect(plan?.recents).toBe(2);
  });

  it("deletes nothing when the situation cannot be read", () => {
    expect(planDeNettoyage(liste, undefined)).toBeNull();
    expect(planDeNettoyage(liste, "")).toBeNull();
    expect(planDeNettoyage(null, "dpl_p5")).toBeNull();
    expect(planDeNettoyage({}, "dpl_p5")).toBeNull();
    // No ready production in the list: nothing is the way back, nothing is deleted.
    expect(planDeNettoyage({ deployments: [depl("dpl_e", 1, "production", "ERROR")] }, "dpl_e")).toBeNull();
  });

  it("deletes a few dozen at a time, the oldest first: a backlog never stops the cleaning", () => {
    expect(SUPPRESSIONS_MAX).toBeGreaterThanOrEqual(20);
    expect(SUPPRESSIONS_MAX).toBeLessThanOrEqual(60);
  });
});

describe("the refusals before a deletion", () => {
  const prod = { id: "dpl_p1", projectId: "prj_1", target: "production", alias: [], readyState: "READY" };
  const apercu = {
    id: "dpl_v1",
    projectId: "prj_1",
    target: null,
    alias: ["sovermap-abc-x.vercel.app"],
    readyState: "READY",
  };
  const gardees = ["dpl_p5", "dpl_p4", "dpl_p3"];

  it("deletes an old production and a preview that carry no address now", () => {
    expect(refusDeSuppression(prod, "prj_1", gardees, [])).toBeNull();
    expect(refusDeSuppression(apercu, "prj_1", gardees, [])).toBeNull();
  });

  it("refuses what carries an address now, what is another project's, what is unread", () => {
    expect(refusDeSuppression(prod, "prj_1", gardees, ["www.sovermap.com"])).toBe("porte une adresse");
    expect(refusDeSuppression(apercu, "prj_1", gardees, ["sovermap.com"])).not.toBeNull();
    expect(refusDeSuppression(apercu, "prj_1", gardees, ["unautre.vercel.app"])).toBe("porte une adresse");
    expect(refusDeSuppression({ ...prod, projectId: "prj_2" }, "prj_1", gardees, [])).toBe("autre projet");
    expect(refusDeSuppression(apercu, "prj_1", gardees, null)).toBe("adresses illisibles");
    expect(refusDeSuppression(prod, "prj_1", gardees, null)).toBe("adresses illisibles");
    expect(refusDeSuppression(null, "prj_1", gardees, [])).not.toBeNull();
  });

  it("never deletes a kept production", () => {
    expect(refusDeSuppression({ ...prod, id: "dpl_p4" }, "prj_1", gardees, [])).toBe("à garder");
  });
});
