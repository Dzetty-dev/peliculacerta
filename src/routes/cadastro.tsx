import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Smartphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";

export const Route = createFileRoute("/cadastro")({
  head: () => ({
    meta: [
      { title: "Criar conta — Películas Compatíveis" },
      { name: "description", content: "Cadastre-se ou entre para usar o buscador de películas compatíveis." },
      { property: "og:title", content: "Criar conta — Películas Compatíveis" },
      { property: "og:description", content: "Cadastro e login de usuários do buscador de películas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Cadastro,
});

function Cadastro() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"cadastro" | "login">("cadastro");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = "mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-foreground";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null); setMsg(null); setBusy(true);
    if (mode === "cadastro") {
      const { error } = await supabase.auth.signUp({
        email, password: senha,
        options: { emailRedirectTo: window.location.origin, data: { nome } },
      });
      if (error) setErro(error.message);
      else setMsg("Conta criada! Confira seu e-mail para confirmar o cadastro.");
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
      if (error) setErro(/confirm/i.test(error.message) ? "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada." : "E-mail ou senha inválidos.");
      else navigate({ to: "/" });
    }
    setBusy(false);
  };

  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) setErro("Não foi possível entrar com Google.");
    else if (!r.redirected) navigate({ to: "/" });
  };

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 text-foreground">
      <div className="w-full max-w-md rounded-3xl border border-border p-8 shadow-2xl">
        <Link to="/" className="mb-6 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground"><Smartphone className="h-5 w-5" /></div>
          <span className="font-bold">Películas Compatíveis</span>
        </Link>
        <h1 className="text-2xl font-black">{mode === "cadastro" ? "Criar conta" : "Entrar"}</h1>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === "cadastro" && (
            <label className="block text-sm font-medium">Nome
              <input required value={nome} onChange={(e) => setNome(e.target.value)} className={field} />
            </label>
          )}
          <label className="block text-sm font-medium">E-mail
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          </label>
          <label className="block text-sm font-medium">Senha
            <input type="password" required minLength={6} value={senha} onChange={(e) => setSenha(e.target.value)} className={field} />
          </label>
          {erro && <p className="text-sm text-destructive">{erro}</p>}
          {msg && <p className="rounded-xl bg-secondary p-3 text-sm">{msg}</p>}
          <button disabled={busy} className="w-full rounded-full bg-primary py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50">
            {busy ? "Aguarde…" : mode === "cadastro" ? "Cadastrar" : "Entrar"}
          </button>
        </form>
        <button type="button" onClick={google} className="mt-3 flex w-full items-center justify-center gap-2.5 rounded-full border border-[#747775] bg-[#FFFFFF] py-2.5 text-sm font-medium text-[#1F1F1F]">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
          Continue with Google
        </button>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          {mode === "cadastro" ? "Já tem conta?" : "Ainda não tem conta?"}{" "}
          <button type="button" onClick={() => { setMode(mode === "cadastro" ? "login" : "cadastro"); setErro(null); setMsg(null); }} className="font-semibold text-foreground underline">
            {mode === "cadastro" ? "Entrar" : "Cadastre-se"}
          </button>
        </p>
      </div>
    </div>
  );
}
