"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { formatNumber } from "@/lib/constants";

interface PartyTree {
  id: string;
  name: string;
  shortName: string;
  districts: {
    id: string;
    code: string;
    name: string;
    state: string;
    vidhanSabhas: {
      id: string;
      code: string;
      name: string;
      totalVoters: number;
      blocks: {
        id: string;
        code: string;
        name: string;
        gramPanchayats: {
          id: string;
          code: string;
          name: string;
          estimatedVoters: number;
          _count: { booths: number; issues: number };
        }[];
      }[];
    }[];
  }[];
}

export function AdminHierarchyClient({ initialParties }: { initialParties: PartyTree[] }) {
  const [parties, setParties] = useState(initialParties);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const allDistricts = parties.flatMap((p) =>
    p.districts.map((d) => ({ id: d.id, label: `${p.shortName} · ${d.name}` })),
  );
  const allVs = parties.flatMap((p) =>
    p.districts.flatMap((d) =>
      d.vidhanSabhas.map((v) => ({ id: v.id, label: `${d.name} → ${v.name} (${v.code})` })),
    ),
  );
  const allBlocks = parties.flatMap((p) =>
    p.districts.flatMap((d) =>
      d.vidhanSabhas.flatMap((v) =>
        v.blocks.map((b) => ({ id: b.id, label: `${v.code} → ${b.name}` })),
      ),
    ),
  );

  const [distForm, setDistForm] = useState({ partyId: parties[0]?.id ?? "", code: "", name: "", state: "Uttar Pradesh" });
  const [vsForm, setVsForm] = useState({ districtId: allDistricts[0]?.id ?? "", code: "", name: "", totalVoters: "" });
  const [blockForm, setBlockForm] = useState({ vidhanSabhaId: allVs[0]?.id ?? "", code: "", name: "" });
  const [gpForm, setGpForm] = useState({ blockId: allBlocks[0]?.id ?? "", code: "", name: "", estimatedVoters: "" });

  async function refresh() {
    const res = await fetch("/api/admin/hierarchy");
    if (res.ok) {
      const json = await res.json();
      setParties(json.parties);
    }
  }

  async function createItem(payload: Record<string, unknown>, successText: string) {
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/admin/hierarchy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || "Unable to save");
      return;
    }
    setMsg(successText);
    await refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight text-ink">
          Areas & Villages
        </h1>
        <p className="mt-1 text-[14px] text-ink-secondary">
          Party → District → Vidhan Sabha → Block → Gram Panchayat → Booth
        </p>
      </div>

      {msg && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[13px] text-emerald-800">{msg}</p>}
      {err && <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-[13px] text-red-700">{err}</p>}

      {/* 4 compact add cards */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createItem({ kind: "DISTRICT", ...distForm }, "District added.").then(() =>
              setDistForm({ ...distForm, code: "", name: "" }),
            );
          }}
          className="card space-y-2 p-4"
        >
          <p className="text-[13px] font-semibold text-ink">1. Add District</p>
          <select value={distForm.partyId} onChange={(e) => setDistForm({ ...distForm, partyId: e.target.value })} className="input-field py-1.5 text-[12px]">
            {parties.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <input required placeholder="Code (DIST-LKO)" value={distForm.code} onChange={(e) => setDistForm({ ...distForm, code: e.target.value })} className="input-field py-1.5 text-[12px]" />
          <input required placeholder="District Name" value={distForm.name} onChange={(e) => setDistForm({ ...distForm, name: e.target.value })} className="input-field py-1.5 text-[12px]" />
          <button type="submit" className="btn-secondary w-full text-[12px]">
            <Plus className="h-3.5 w-3.5" /> Add District
          </button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            createItem(
              { kind: "VIDHAN_SABHA", ...vsForm, totalVoters: Number(vsForm.totalVoters || 0) },
              "Vidhan Sabha added.",
            ).then(() => setVsForm({ ...vsForm, code: "", name: "", totalVoters: "" }));
          }}
          className="card space-y-2 p-4"
        >
          <p className="text-[13px] font-semibold text-ink">2. Add Vidhan Sabha</p>
          <select value={vsForm.districtId} onChange={(e) => setVsForm({ ...vsForm, districtId: e.target.value })} className="input-field py-1.5 text-[12px]">
            {allDistricts.map((d) => (
              <option key={d.id} value={d.id}>{d.label}</option>
            ))}
          </select>
          <input required placeholder="Code (AC-45)" value={vsForm.code} onChange={(e) => setVsForm({ ...vsForm, code: e.target.value })} className="input-field py-1.5 text-[12px]" />
          <input required placeholder="Name" value={vsForm.name} onChange={(e) => setVsForm({ ...vsForm, name: e.target.value })} className="input-field py-1.5 text-[12px]" />
          <button type="submit" className="btn-secondary w-full text-[12px]">
            <Plus className="h-3.5 w-3.5" /> Add Vidhan Sabha
          </button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            createItem({ kind: "BLOCK", ...blockForm }, "Block added.").then(() =>
              setBlockForm({ ...blockForm, code: "", name: "" }),
            );
          }}
          className="card space-y-2 p-4"
        >
          <p className="text-[13px] font-semibold text-ink">3. Add Block</p>
          <select value={blockForm.vidhanSabhaId} onChange={(e) => setBlockForm({ ...blockForm, vidhanSabhaId: e.target.value })} className="input-field py-1.5 text-[12px]">
            {allVs.map((v) => (
              <option key={v.id} value={v.id}>{v.label}</option>
            ))}
          </select>
          <input required placeholder="Code (BLK-W)" value={blockForm.code} onChange={(e) => setBlockForm({ ...blockForm, code: e.target.value })} className="input-field py-1.5 text-[12px]" />
          <input required placeholder="Block Name" value={blockForm.name} onChange={(e) => setBlockForm({ ...blockForm, name: e.target.value })} className="input-field py-1.5 text-[12px]" />
          <button type="submit" className="btn-secondary w-full text-[12px]">
            <Plus className="h-3.5 w-3.5" /> Add Block
          </button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            createItem(
              { kind: "GRAM_PANCHAYAT", ...gpForm, estimatedVoters: Number(gpForm.estimatedVoters || 0) },
              "Gram Panchayat added.",
            ).then(() => setGpForm({ ...gpForm, code: "", name: "", estimatedVoters: "" }));
          }}
          className="card space-y-2 p-4"
        >
          <p className="text-[13px] font-semibold text-ink">4. Add Gram Panchayat</p>
          <select value={gpForm.blockId} onChange={(e) => setGpForm({ ...gpForm, blockId: e.target.value })} className="input-field py-1.5 text-[12px]">
            {allBlocks.map((b) => (
              <option key={b.id} value={b.id}>{b.label}</option>
            ))}
          </select>
          <input required placeholder="Code (GP-104)" value={gpForm.code} onChange={(e) => setGpForm({ ...gpForm, code: e.target.value })} className="input-field py-1.5 text-[12px]" />
          <input required placeholder="Village Name" value={gpForm.name} onChange={(e) => setGpForm({ ...gpForm, name: e.target.value })} className="input-field py-1.5 text-[12px]" />
          <button type="submit" className="btn-secondary w-full text-[12px]">
            <Plus className="h-3.5 w-3.5" /> Add Village
          </button>
        </form>
      </div>

      {/* Tree View */}
      <div className="space-y-5">
        {parties.map((party) => (
          <div key={party.id} className="space-y-3">
            <h2 className="text-[18px] font-semibold text-ink">{party.name}</h2>
            {party.districts.map((dist) => (
              <div key={dist.id} className="card overflow-hidden">
                <div className="border-b border-line bg-surface-subtle px-5 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">District</p>
                  <p className="text-[16px] font-semibold text-ink">{dist.name}, {dist.state}</p>
                </div>
                <div className="divide-y divide-line">
                  {dist.vidhanSabhas.map((vs) => (
                    <div key={vs.id} className="p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-[15px] font-semibold text-ink">
                          {vs.name} <span className="font-mono text-[12px] font-normal text-ink-muted">({vs.code})</span>
                        </p>
                        <span className="text-[12px] text-ink-muted tabular-nums">
                          {formatNumber(vs.totalVoters)} voters
                        </span>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        {vs.blocks.map((block) => (
                          <div key={block.id} className="rounded-lg border border-line bg-surface-subtle p-3.5">
                            <p className="text-[13px] font-semibold text-ink">{block.name}</p>
                            <div className="mt-2 space-y-1.5">
                              {block.gramPanchayats.map((gp) => (
                                <Link
                                  key={gp.id}
                                  href={`/gps/${gp.id}`}
                                  className="flex items-center justify-between rounded-md bg-white px-3 py-2 text-[13px] border border-line hover:border-line-strong"
                                >
                                  <span className="font-medium text-ink">{gp.name}</span>
                                  <span className="text-[11px] text-ink-muted tabular-nums">
                                    {gp._count.booths} booths
                                  </span>
                                </Link>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
