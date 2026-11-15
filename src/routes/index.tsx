import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Search, Plus, Pencil, Trash2, X, Layers, RotateCcw } from "lucide-react";
import base from "@/data/base1.json";
import logo from "@/assets/logo.png";
import base2 from "@/data/base2.json";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type B2 = { id: string; modelo: string; marca: string; compativeis: string[]; status: string; tela: string };

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Película Certa — Busca rápida" },
      { name: "description", content: "Encontre películas compatíveis entre modelos de celular por marca ou modelo." },
      { property: "og:title", content: "Película Certa — Busca rápida" },
      { property: "og:description", content: "Busca, filtros e cadastro de compatibilidade de películas de celular." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type Model = { id: string; modelo: string; marca: string; compativeis: string[]; fonte: string };
type Group = { grupo: string; marca: string; membros: string[] };
const KEY = "peliculas-models-v1";
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
function Badge({ b }: { b: 1 | 2 }) {
  return b === 1
    ? <span className="rounded-full bg-base1 px-2 py-0.5 text-[10px] font-semibold text-base1-foreground">Base 1 - Referência</span>
    : <span className="rounded-full bg-base2 px-2 py-0.5 text-[10px] font-semibold text-base2-foreground">Base 2 - Alternativa</span>;
}

const BRANDS = ["Apple", "Asus", "Infinix", "Itel", "LG", "Lenovo", "Motorola", "Nokia", "Oppo", "Realme", "Samsung", "Tecno", "Xiaomi"];
const ALIAS: Record<string, string> = { iphone: "Apple", galaxy: "Samsung", moto: "Motorola", redmi: "Xiaomi", poco: "Xiaomi", mi: "Xiaomi" };
function brandOf(name: string, models: { modelo: string; marca: string }[]) {
  const hit = models.find((m) => norm(m.modelo) === norm(name));
  if (hit) return hit.marca;
  const w = name.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  const b = BRANDS.find((x) => x.toLowerCase() === w) || ALIAS[w] || BRANDS.find((x) => norm(name).startsWith(x.toLowerCase()));
  return b || "Outros";
}
function groupByBrand(list: string[], models: { modelo: string; marca: string }[]) {
  const g = new Map<string, string[]>();
  list.forEach((c) => { const b = brandOf(c, models); g.set(b, [...(g.get(b) || []), c]); });
  return Array.from(g.entries());
}

function Index() {
  const [models, setModels] = useState<Model[]>(base.models as Model[]);
  const [loaded, setLoaded] = useState(false);
  const [q, setQ] = useState("");
  const [marca, setMarca] = useState("Todas");
  const [onlyCompat, setOnlyCompat] = useState(false);
  const [tab, setTab] = useState<"modelos" | "grupos">("modelos");
  const [selected, setSelected] = useState<Model | null>(null);
  const [editing, setEditing] = useState<Model | null>(null);
  const [showB2, setShowB2] = useState(false);
  useEffect(() => setShowB2(false), [q]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [aprovados, setAprovados] = useState<Model[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => {
    supabase.from("sugestoes").select("*").eq("status", "aprovado").then(({ data }) =>
      setAprovados((data || []).map((d) => ({ id: d.id, modelo: d.modelo, marca: d.marca, compativeis: d.compativeis, fonte: "Sugestão aprovada" }))));
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: r } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "admin");
      setIsAdmin(!!r?.length);
    });
  }, []);

  useEffect(() => {
    const s = localStorage.getItem(KEY);
    if (s) setModels(JSON.parse(s));
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(KEY, JSON.stringify(models));
  }, [models, loaded]);

  const all = useMemo(() => [...models, ...aprovados.filter((a) => !models.some((m) => m.id === a.id))], [models, aprovados]);
  const marcas = useMemo(() => ["Todas", ...Array.from(new Set(all.map((m) => m.marca))).sort()], [all]);
  const nq = norm(q);
  const filtered = all.filter(
    (m) =>
      (marca === "Todas" || m.marca === marca) &&
      (!onlyCompat || m.compativeis.length > 0) &&
      (!nq || norm(m.modelo) === nq || norm(m.modelo) === norm(m.marca) + nq),
  );
  const b2 = (base2.models as B2[]).filter(
    (m) => (marca === "Todas" || norm(m.marca) === norm(marca)) && !!nq && (norm(m.modelo) === nq || norm(m.modelo) === norm(m.marca) + nq),
  );
  const fallback = !!nq && filtered.length === 0;
  const groups = (base.groups as Group[]).filter(
    (g) => (marca === "Todas" || g.marca === marca) && (!nq || g.membros.some((x) => norm(x).includes(nq)) || norm(g.grupo).includes(nq)),
  );

  const save = async (m: Model) => {
    const isNew = !all.some((p) => p.id === m.id);
    if (isNew && !isAdmin) {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("sugestoes").insert({ modelo: m.modelo, marca: m.marca, compativeis: m.compativeis, status: "pendente", created_by: u.user?.id ?? null });
      setEditing(null);
      setAviso(error ? "Não foi possível enviar a sugestão." : "Obrigado! Sua sugestão foi enviada e será publicada após aprovação.");
      return;
    }
    if (isNew && isAdmin) {
      const { data } = await supabase.from("sugestoes").insert({ modelo: m.modelo, marca: m.marca, compativeis: m.compativeis, status: "aprovado" }).select().single();
      if (data) { const n = { ...m, id: data.id }; setAprovados((p) => [n, ...p]); setEditing(null); setSelected(n); return; }
    }
    setModels((prev) => (prev.some((p) => p.id === m.id) ? prev.map((p) => (p.id === m.id ? m : p)) : [m, ...prev]));
    setEditing(null);
    setSelected(m);
  };
  const remove = (id: string) => {
    if (!confirm("Excluir este modelo?")) return;
    setModels((p) => p.filter((m) => m.id !== id));
    setSelected(null);
  };
  const findByName = (name: string) => models.find((m) => norm(m.modelo) === norm(name));

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <img src={logo} alt="Película Certa" width={40} height={40} className="h-10 w-10 rounded-xl" />
            <div>
              <h1 className="text-lg font-bold tracking-tight">Película Certa</h1>
              <p className="text-xs text-muted-foreground">{models.length} modelos · Base 1</p>
            </div>
          </div>
          <div className="flex gap-2">
            {isAdmin && <Link to="/aprovacoes" className="inline-flex items-center rounded-full border border-border px-4 py-2 text-sm hover:bg-accent">Aprovações</Link>}
            <Link to="/cadastro" className="inline-flex items-center rounded-full border border-border px-4 py-2 text-sm hover:bg-accent">Entrar / Cadastrar</Link>
            <button
              onClick={() => { if (confirm("Restaurar dados da planilha?")) { setModels(base.models as Model[]); setSelected(null); } }}
              className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm hover:bg-accent"
            >
              <RotateCcw className="h-4 w-4" /> <span className="hidden sm:inline">Restaurar</span>
            </button>
            <button
              onClick={() => setEditing({ id: crypto.randomUUID(), modelo: "", marca: marca === "Todas" ? "" : marca, compativeis: [], fonte: "Cadastro manual" })}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-4 w-4" /> Novo modelo
            </button>
          </div>
        </div>
      </header>

      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <h2 className="max-w-2xl text-4xl font-black tracking-tight sm:text-5xl">Qual película serve no seu celular?</h2>
          <div className="mt-6 flex items-center gap-3 rounded-2xl bg-background px-5 py-4 text-foreground shadow-2xl">
            <Search className="h-5 w-5 text-muted-foreground" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar modelo ou marca… ex: iphone13, galaxy a12, moto g"
              className="w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
            {q && <button onClick={() => setQ("")}><X className="h-4 w-4" /></button>}
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {aviso && <div className="mb-6 flex items-center justify-between rounded-xl border border-border bg-secondary px-4 py-3 text-sm">{aviso}<button onClick={() => setAviso(null)} aria-label="Fechar"><X className="h-4 w-4" /></button></div>}
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {marcas.map((m) => (
            <button
              key={m}
              onClick={() => setMarca(m)}
              className={`rounded-full border px-3 py-1.5 text-sm transition ${marca === m ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-foreground"}`}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-3">
          <div className="flex gap-6">
            {(["modelos", "grupos"] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)} className={`pb-2 text-sm font-semibold capitalize ${tab === t ? "border-b-2 border-foreground" : "text-muted-foreground"}`}>
                {t} ({t === "modelos" ? filtered.length : groups.length})
              </button>
            ))}
          </div>
          {tab === "modelos" && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" checked={onlyCompat} onChange={(e) => setOnlyCompat(e.target.checked)} className="accent-foreground" />
              Só com compatíveis
            </label>
          )}
        </div>

        {!nq ? (
          <div className="py-20 text-center text-muted-foreground">
            <Search className="mx-auto mb-3 h-8 w-8" />
            <p>Digite na busca acima para ver os modelos.</p>
          </div>
        ) : tab === "modelos" ? (
          <div>
            {filtered.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.slice(0, 120).map((m) => (
              <button key={m.id} onClick={() => setSelected(m)} className="group rounded-2xl border border-border p-5 text-left transition hover:-translate-y-0.5 hover:border-foreground hover:shadow-lg">
                <div className="flex items-center justify-between gap-2"><span className="text-xs uppercase tracking-widest text-muted-foreground">{m.marca}</span><Badge b={1} /></div>
                <div className="mt-1 text-lg font-bold">{m.modelo}</div>
                <div className="mt-3 space-y-2">
                  {groupByBrand(m.compativeis, models).map(([b, list]) => (
                    <div key={b}>
                      <div className="mb-1 text-[10px] font-bold uppercase tracking-widest">{b}</div>
                      <div className="flex flex-wrap gap-1">{list.map((c) => <span key={c} className="rounded-md bg-secondary px-2 py-0.5 text-xs">{c}</span>)}</div>
                    </div>
                  ))}
                  {m.compativeis.length === 0 && <span className="text-xs text-muted-foreground">Sem compatíveis</span>}
                </div>
              </button>
            ))}
            {filtered.length > 120 && <p className="col-span-full text-center text-sm text-muted-foreground">Mostrando 120 de {filtered.length}. Refine a busca.</p>}
          </div>
            )}
            {filtered.length > 0 && !showB2 && (
              <div className="mt-6 text-center">
                <button onClick={() => setShowB2(true)} className="rounded-full border border-border px-5 py-2 text-sm hover:bg-accent">Consultar na Base 2</button>
              </div>
            )}
            {fallback && b2.length > 0 && (
              <p className="mb-4 rounded-xl bg-base2 px-4 py-2.5 text-sm text-base2-foreground">Modelo não encontrado na Base 1. Exibindo compatibilidades da Base 2 (Complementar).</p>
            )}
            {(fallback || showB2) && (
              <div className={filtered.length > 0 ? "mt-8" : ""}>
                {filtered.length > 0 && <h3 className="mb-3 text-sm font-semibold">Resultados da Base 2 ({b2.length})</h3>}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {b2.slice(0, 120).map((m) => (
                    <div key={m.id} className="rounded-2xl border border-dashed border-border p-5">
                      <div className="flex items-center justify-between gap-2"><span className="text-xs uppercase tracking-widest text-muted-foreground">{m.marca}</span><Badge b={2} /></div>
                      <div className="mt-1 text-lg font-bold">{m.modelo}</div>
                      {m.tela && <div className="text-xs text-muted-foreground">Tela {m.tela}" · {m.status}</div>}
                      <div className="mt-3 space-y-2">
                        {groupByBrand(m.compativeis, [...models, ...(base2.models as B2[])]).map(([b, list]) => (
                          <div key={b}>
                            <div className="mb-1 text-[10px] font-bold uppercase tracking-widest">{b}</div>
                            <div className="flex flex-wrap gap-1">{list.map((c) => <span key={c} className="rounded-md bg-secondary px-2 py-0.5 text-xs">{c}</span>)}</div>
                          </div>
                        ))}
                        {m.compativeis.length === 0 && <span className="text-xs text-muted-foreground">Sem compatíveis validados</span>}
                      </div>
                    </div>
                  ))}
                  {showB2 && b2.length === 0 && <p className="col-span-full py-6 text-center text-sm text-muted-foreground">Nada encontrado na Base 2 para "{q}".</p>}
                </div>
              </div>
            )}
            {fallback && b2.length === 0 && (
              <p className="py-16 text-center text-muted-foreground">Nenhuma compatibilidade encontrada em nenhuma das bases para "{q}".</p>
            )}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {groups.map((g) => (
              <div key={g.grupo} className="rounded-2xl border border-border p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold"><Layers className="h-4 w-4" />{g.grupo}</div>
                  <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{g.membros.length}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {g.membros.map((x) => (
                    <span key={x} className={`rounded-md border px-2 py-0.5 text-xs ${nq && norm(x).includes(nq) ? "border-foreground bg-foreground text-background" : "border-border"}`}>{x}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {selected && (
        <Overlay onClose={() => setSelected(null)}>
          <div className="text-xs uppercase tracking-widest text-muted-foreground">{selected.marca}</div>
          <h3 className="text-2xl font-black">{selected.modelo}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{selected.fonte}</p>
          <h4 className="mt-6 text-sm font-semibold">Películas compatíveis ({selected.compativeis.length})</h4>
          <div className="mt-2 space-y-4">
            {groupByBrand(selected.compativeis, models).map(([b, list]) => (
              <div key={b}>
                <div className="mb-1.5 text-xs font-bold uppercase tracking-widest">{b}</div>
                <div className="flex flex-wrap gap-2">
                  {list.map((c) => {
                    const t = findByName(c);
                    return (
                      <button key={c} disabled={!t} onClick={() => t && setSelected(t)} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:border-foreground disabled:hover:border-border">
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {selected.compativeis.length === 0 && <p className="text-sm text-muted-foreground">Nenhum compatível cadastrado.</p>}
          </div>
          {isAdmin && <div className="mt-8 flex gap-2">
            <button onClick={() => { setEditing(selected); setSelected(null); }} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground"><Pencil className="h-4 w-4" />Editar</button>
            <button onClick={() => remove(selected.id)} className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm hover:bg-accent"><Trash2 className="h-4 w-4" />Excluir</button>
          </div>}
        </Overlay>
      )}

      {editing && <Editor model={editing} marcas={marcas.slice(1)} onSave={save} onClose={() => setEditing(null)} />}
    </div>
  );
}

function Overlay({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-foreground/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Detalhes do modelo" className="relative flex max-h-[calc(100dvh-2rem)] w-full min-w-0 max-w-lg flex-col overflow-hidden rounded-3xl bg-background shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <Button type="button" variant="ghost" size="icon" onClick={onClose} className="absolute right-3 top-3 z-10 bg-background" aria-label="Fechar"><X className="h-5 w-5" /></Button>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-7 pt-14 [overflow-wrap:anywhere] [-webkit-overflow-scrolling:touch]">
          {children}
        </div>
      </div>
    </div>
  );
}

function Editor({ model, marcas, onSave, onClose }: { model: Model; marcas: string[]; onSave: (m: Model) => void; onClose: () => void }) {
  const [m, setM] = useState(model);
  const [c, setC] = useState(model.compativeis.join("; "));
  const field = "mt-1 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-foreground";
  return (
    <Overlay onClose={onClose}>
      <h3 className="text-xl font-black">{model.modelo ? "Editar modelo" : "Novo modelo"}</h3>
      {!model.modelo && <p className="mt-1 text-xs text-muted-foreground">Visitantes: o modelo será enviado como sugestão e publicado só após aprovação.</p>}
      <form
        className="mt-5 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!m.modelo.trim() || !m.marca.trim()) return;
          onSave({ ...m, modelo: m.modelo.trim(), marca: m.marca.trim(), compativeis: c.split(/[;\n]/).map((x) => x.trim()).filter(Boolean) });
        }}
      >
        <label className="block text-sm font-medium">Marca
          <input list="marcas" required value={m.marca} onChange={(e) => setM({ ...m, marca: e.target.value })} className={field} />
          <datalist id="marcas">{marcas.map((x) => <option key={x} value={x} />)}</datalist>
        </label>
        <label className="block text-sm font-medium">Modelo
          <input required value={m.modelo} onChange={(e) => setM({ ...m, modelo: e.target.value })} className={field} placeholder="ex: Samsung Galaxya15" />
        </label>
        <label className="block text-sm font-medium">Compatíveis (separe com ;)
          <textarea rows={4} value={c} onChange={(e) => setC(e.target.value)} className={field} />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-full border border-border px-4 py-2 text-sm">Cancelar</button>
          <button className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground">Salvar</button>
        </div>
      </form>
    </Overlay>
  );
}
