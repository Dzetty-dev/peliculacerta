import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Plus, Pencil, Trash2, X, Layers, RotateCcw, Send, Bot, MoreVertical, History, CheckCheck } from "lucide-react";
import base from "@/data/base1.json";
import logo from "@/assets/logo.png";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";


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
const norm = (s: unknown) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
function Badge({ b }: { b: 1 | 2 }) {
  return b === 1
    ? <span className="rounded-full bg-base1 px-2 py-0.5 text-[10px] font-semibold text-base1-foreground">Base 1 - Referência</span>
    : <span className="rounded-full bg-base2 px-2 py-0.5 text-[10px] font-semibold text-base2-foreground">Base 2 - Alternativa</span>;
}

const BRANDS = ["Apple", "Asus", "Infinix", "Itel", "LG", "Lenovo", "Motorola", "Nokia", "Oppo", "Realme", "Samsung", "Tecno", "Xiaomi"];
const ALIAS: Record<string, string> = { iphone: "Apple", galaxy: "Samsung", moto: "Motorola", redmi: "Xiaomi", poco: "Xiaomi", mi: "Xiaomi" };
const STRIP = ["apple","samsung","motorola","xiaomi","galaxy","moto","iphone","redmi","poco","lg","asus","nokia","oppo","realme","infinix","itel","lenovo","tecno"];
const keysOf = (s: string) => { const out = new Set([norm(s)]); let cur = norm(s); for (let i = 0; i < 2; i++) { const p = STRIP.find((w) => cur.startsWith(w) && cur.length > w.length); if (!p) break; cur = cur.slice(p.length); out.add(cur); } return out; };
const parts = (s: string) => { let c = norm(s); for (let i = 0; i < 2; i++) { const p = STRIP.find((w) => c.startsWith(w) && c.length > w.length); if (!p) break; c = c.slice(p.length); } const m = c.match(/^([a-z]*)(\d*)(.*)$/); return { l: m?.[1] ?? c, n: m?.[2] ? Number(m[2]) : null, r: m?.[3] ?? "" }; };
export function suggest(term: string, list: { modelo: string; marca: string }[]) {
  const nt = norm(term);
  const brand = Object.entries(ALIAS).find(([k]) => nt.startsWith(k))?.[1] ?? BRANDS.find((b) => nt.startsWith(norm(b)));
  const q = parts(term);
  const seen = new Set<string>();
  return list.map((m) => {
    const p = parts(m.modelo);
    let sc = 0;
    if (brand && m.marca === brand) sc += 2;
    const rel = q.l === p.l && (q.l !== "" || (!!brand && m.marca === brand));
    if (rel) sc += 3; else return { m, sc: 0, d: 0 };
    const d = q.n !== null && p.n !== null ? Math.abs(q.n - p.n) : 99;
    if (d <= 2) sc += 2;
    if (q.r && p.r && (p.r.includes(q.r) || q.r.includes(p.r))) sc += 1;
    return { m, sc, d };
  }).filter((x) => x.sc >= 3)
    .sort((a, b) => b.sc - a.sc || a.d - b.d)
    .filter((x) => { const k = norm(x.m.modelo); if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, 4).map((x) => x.m.modelo);
}
const matches = (m: { modelo: string; marca: string }, term: string) => { const q = keysOf(term); const mk = keysOf(m.modelo); mk.add(norm(m.modelo).replace(norm(m.marca), "")); for (const k of q) if (k && mk.has(k)) return true; return false; };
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
  const [isAdmin, setIsAdmin] = useState(false);
  const [aprovados, setAprovados] = useState<Model[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => {
    supabase.from("sugestoes").select("*").eq("status", "aprovado").then(({ data }) =>
      setAprovados((data || []).map((d) => ({ id: d.id, modelo: d.modelo ?? "", marca: d.marca ?? "", compativeis: (d.compativeis ?? []).filter(Boolean), fonte: "Sugestão aprovada" }))));
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: r } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "admin");
      setIsAdmin(!!r?.length);
    });
  }, []);

  useEffect(() => {
    const s = localStorage.getItem(KEY);
    try { const v = s && JSON.parse(s); if (Array.isArray(v) && v.every((m) => m && typeof m.id === "string" && typeof m.modelo === "string" && typeof m.marca === "string" && Array.isArray(m.compativeis) && m.compativeis.every((x: unknown) => typeof x === "string"))) setModels(v); else if (s) localStorage.removeItem(KEY); } catch { localStorage.removeItem(KEY); }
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

  const [chat, setChat] = useState<{ role: "user" | "bot"; text?: string; term?: string; typing?: boolean; at?: string }[]>([
    { role: "bot", text: "Olá! 👋 Bem-vindo ao Película Certa.\nDigite o modelo do seu celular e eu mostro quais películas são compatíveis." },
  ]);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chat]);
  const send = (t: string) => {
    const term = t.trim();
    if (!term) return;
    const at = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    setChat((p) => [...p, { role: "user", text: term, at }, { role: "bot", typing: true }]);
    setQ("");
    setTimeout(() => setChat((p) => {
      const n = p.map((c, i) => (i === p.length - 1 && c.typing ? { role: "bot" as const, term, at } : c));
      return all.some((m) => matches(m, term)) ? [...n, { role: "bot" as const, text: "Quais outros modelos você gostaria de consultar?", at }] : n;
    }), 1400);
  };
  const SUGESTOES = ["iPhone 13", "Galaxy A15", "Redmi Note 13"];
  const Chips = ({ list, ref2 }: { list: string[]; ref2: { modelo: string; marca: string }[] }) => (
    <div className="space-y-2">
      {groupByBrand(list, ref2).map(([b, l]) => (
        <div key={b}><div className="mb-1 text-[10px] font-bold uppercase tracking-widest">{b}</div>
          <div className="flex flex-wrap gap-1">{l.map((x) => <span key={x} className="pc-model-chip rounded-md bg-secondary px-2 py-0.5 text-xs">{x}</span>)}</div></div>
      ))}
      {list.length === 0 && <span className="text-xs text-muted-foreground">Sem compatíveis</span>}
    </div>
  );
  const Answer = ({ term }: { term: string }) => {
    const match = (m: { modelo: string; marca: string }) => matches(m, term);
    const r1 = all.filter(match);
    if (!r1.length) {
      const sg = suggest(term, all);
      return (
        <>
          <p>Não encontrei compatibilidades para "{term}". {sg.length ? "Talvez você queira um destes:" : "Tente digitar o modelo de outra forma."}</p>
          {sg.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {sg.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent">{s}</button>
              ))}
            </div>
          )}
        </>
      );
    }
    return (
      <>
        <p>Encontrei isto:</p>
        {r1.map((m) => (
          <button key={m.id} onClick={() => setSelected(m)} className="pc-result-card block w-full rounded-2xl border border-border p-4 text-left hover:border-foreground">
            <div className="flex items-center justify-between gap-2"><span className="text-xs uppercase tracking-widest text-muted-foreground">{m.marca}</span><Badge b={1} /></div>
            <div className="mb-2 mt-1 font-bold">{m.modelo}</div><Chips list={m.compativeis} ref2={models} />
          </button>
        ))}
      </>
    );
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="pc-topbar border-b border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
          <div className="flex min-w-0 items-center gap-3">
            <img src={logo} alt="Película Certa" width={40} height={40} className="h-10 w-10 shrink-0 rounded-xl" />
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight">Película Certa</h1>
              <p className="text-xs text-muted-foreground">{models.length} modelos · Base 1</p>
            </div>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 sm:flex">
            {isAdmin && <Link to="/aprovacoes" className="col-span-3 inline-flex min-h-11 items-center justify-center rounded-full border border-border px-4 py-2 text-sm hover:bg-accent">Aprovações</Link>}
            <Link to="/cadastro" className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full border border-border px-3 sm:px-4 py-2 text-sm hover:bg-accent">Entrar / Cadastrar</Link>
            <button
              onClick={() => { if (confirm("Restaurar dados da planilha?")) { setModels(base.models as Model[]); setSelected(null); } }}
              aria-label="Restaurar" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border px-4 py-2 text-sm hover:bg-accent"
            >
              <RotateCcw className="h-4 w-4" /> <span className="hidden sm:inline">Restaurar</span>
            </button>
            <button
              onClick={() => setEditing({ id: crypto.randomUUID(), modelo: "", marca: marca === "Todas" ? "" : marca, compativeis: [], fonte: "Cadastro manual" })}
              className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-3 sm:px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-4 w-4" /> Novo modelo
            </button>
          </div>
        </div>
      </header>

      <main className="pc-main mx-auto max-w-3xl px-2 py-2 sm:px-4 sm:py-6">
        {aviso && <div className="mb-4 flex items-center justify-between rounded-xl border border-border bg-secondary px-4 py-3 text-sm">{aviso}<button onClick={() => setAviso(null)} aria-label="Fechar"><X className="h-4 w-4" /></button></div>}
        <div className="pc-chat flex h-[calc(100dvh-9.5rem)] flex-col overflow-hidden rounded-2xl sm:h-[calc(100dvh-10rem)] sm:rounded-3xl border border-border"><div className="pc-chat-head flex items-center gap-3 bg-primary px-4 py-3 text-primary-foreground"><img src={logo} alt="" className="h-9 w-9 rounded-full" /><div className="min-w-0 flex-1"><div className="text-sm font-semibold">Película Certa</div><div className="text-[11px] opacity-70">{chat.some((c) => c.typing) ? "digitando…" : "online"}</div></div><button type="button" className="pc-head-action" aria-label="Buscar modelo" onClick={() => inputRef.current?.focus()}><Search className="h-5 w-5" /></button><div className="relative"><button type="button" className="pc-head-action" aria-label="Mais opções" onClick={() => setMenuOpen(v => !v)}><MoreVertical className="h-5 w-5" /></button>{menuOpen && <div className="pc-menu"><button onClick={() => { setChat([{ role: "bot", text: "Olá! 👋 Bem-vindo ao Película Certa.\nDigite o modelo do seu celular e eu mostro quais películas são compatíveis." }]); setMenuOpen(false); }}>Limpar conversa</button><Link to="/cadastro" onClick={() => setMenuOpen(false)}>Entrar / Cadastrar</Link>{isAdmin && <Link to="/aprovacoes" onClick={() => setMenuOpen(false)}>Aprovações</Link>}</div>}</div></div>
          <div className="pc-chat-body min-h-0 flex-1 space-y-3 overflow-y-auto bg-secondary overscroll-contain p-4 sm:p-6">
            {chat.map((c, i) => c.role === "user" ? (
              <div key={i} className="flex justify-end animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="relative max-w-[80%] rounded-2xl rounded-tr-none bg-primary px-3 pb-1 pt-2 text-sm text-primary-foreground shadow-sm">
                  {c.text}<span className="ml-2 inline-flex translate-y-0.5 items-center gap-1 text-[10px] opacity-80"><span>{c.at}</span><CheckCheck className="h-3.5 w-3.5 text-sky-400" strokeWidth={2.5} aria-label="Mensagem lida" /></span>
                </div>
              </div>
            ) : (
              <div key={i} className="flex items-end gap-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-background shadow-sm" aria-hidden="true">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="pc-bot-bubble min-w-0 max-w-[85%] space-y-3 rounded-3xl rounded-bl-md bg-background px-4 pb-1 pt-2 text-sm shadow-sm">
                  {c.typing ? (
                    <div className="flex gap-1 py-2" aria-label="Digitando">
                      {[0, 150, 300].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: `${d}ms` }} />)}
                    </div>
                  ) : (<>
                    {c.text && <p className="whitespace-pre-line">{c.text}</p>}
                    {c.term && <Answer term={c.term} />}
                    {i === 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {SUGESTOES.map((s) => (
                          <button key={s} onClick={() => send(s)} className="rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent">
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="text-right text-[10px] text-muted-foreground">{c.at}</div>
                  </>)}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(q); }} className="pc-composer flex items-center gap-2 border-t border-border p-3">
            <input ref={inputRef} autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Digite o modelo… ex: iphone 13" className="min-w-0 w-full rounded-full bg-secondary px-4 py-2.5 text-base outline-none sm:text-sm" />
            <button className="pc-send shrink-0 rounded-full bg-primary p-3 text-primary-foreground" aria-label="Enviar"><Send className="h-4 w-4" /></button>
          </form>
        </div>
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
          {isAdmin && <div className="mt-8 grid grid-cols-2 gap-2 sm:flex">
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
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <button type="button" onClick={onClose} className="rounded-full border border-border px-4 py-2 text-sm">Cancelar</button>
          <button className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground">Salvar</button>
        </div>
      </form>
    </Overlay>
  );
}
