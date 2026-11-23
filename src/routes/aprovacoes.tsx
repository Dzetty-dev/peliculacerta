import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, X, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/aprovacoes")({
  head: () => ({
    meta: [
      { title: "Aprovações — Película Certa" },
      { name: "description", content: "Revise e aprove sugestões de modelos enviadas por visitantes." },
      { property: "og:title", content: "Aprovações — Película Certa" },
      { property: "og:description", content: "Fila de sugestões de modelos aguardando aprovação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Aprovacoes,
});

type S = { id: string; modelo: string; marca: string; compativeis: string[]; created_at: string };

function Aprovacoes() {
  const [estado, setEstado] = useState<"carregando" | "negado" | "ok">("carregando");
  const [lista, setLista] = useState<S[]>([]);

  const carregar = async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return setEstado("negado");
    const { data: r } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id).eq("role", "admin");
    if (!r?.length) return setEstado("negado");
    const { data } = await supabase.from("sugestoes").select("*").eq("status", "pendente").order("created_at");
    setLista((data as S[]) || []);
    setEstado("ok");
  };
  useEffect(() => { carregar(); }, []);

  const decidir = async (id: string, status: "aprovado" | "rejeitado") => {
    await supabase.from("sugestoes").update({ status }).eq("id", id);
    setLista((l) => l.filter((x) => x.id !== id));
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-6 py-10">
        <Link to="/" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Voltar</Link>
        <h1 className="text-3xl font-black tracking-tight">Sugestões pendentes</h1>
        {estado === "carregando" && <p className="mt-6 text-muted-foreground">Carregando…</p>}
        {estado === "negado" && <p className="mt-6 text-muted-foreground">Apenas o administrador pode ver esta página. <Link to="/cadastro" className="underline">Entrar</Link></p>}
        {estado === "ok" && lista.length === 0 && <p className="mt-6 text-muted-foreground">Nenhuma sugestão aguardando aprovação.</p>}
        <div className="mt-6 space-y-3">
          {lista.map((s) => (
            <div key={s.id} className="rounded-2xl border border-border p-5">
              <div className="text-xs uppercase tracking-widest text-muted-foreground">{s.marca}</div>
              <div className="text-lg font-bold">{s.modelo}</div>
              <div className="mt-2 flex flex-wrap gap-1">{(s.compativeis ?? []).map((c, i) => <span key={i} className="rounded-md bg-secondary px-2 py-0.5 text-xs">{c}</span>)}</div>
              <div className="mt-4 flex gap-2">
                <button onClick={() => decidir(s.id, "aprovado")} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground"><Check className="h-4 w-4" />Aprovar</button>
                <button onClick={() => decidir(s.id, "rejeitado")} className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm hover:bg-accent"><X className="h-4 w-4" />Recusar</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
