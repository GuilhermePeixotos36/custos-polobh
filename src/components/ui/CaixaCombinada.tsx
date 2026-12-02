// Caixa combinada com busca: escolhe UM valor de uma lista fechada (sem digitação livre).
// Digitar filtra as opções; Enter escolhe a destacada; Esc fecha; sair do campo sem escolher
// devolve o valor que estava. Usada no Setor e no Cargo/função do usuário.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cx } from "@/lib/format";

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function CaixaCombinada({
  valor, opcoes, onChange, placeholder = "Buscar…", vazio = "Nada encontrado", disabled, permitirLimpar = true, semValor = "Escolha…",
}: {
  valor: string;
  opcoes: string[];
  onChange: (valor: string) => void;
  placeholder?: string;
  vazio?: string;
  disabled?: boolean;
  permitirLimpar?: boolean;
  /** Texto da caixa fechada sem valor. */
  semValor?: string;
}) {
  const idLista = useId();
  const caixa = useRef<HTMLDivElement>(null);
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [destaque, setDestaque] = useState(0);

  const filtradas = useMemo(() => {
    const q = semAcento(texto);
    return q ? opcoes.filter((o) => semAcento(o).includes(q)) : opcoes;
  }, [opcoes, texto]);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) fechar();
    };
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, [aberto]);

  function abrir() {
    if (disabled) return;
    setTexto("");
    setDestaque(Math.max(0, opcoes.indexOf(valor)));
    setAberto(true);
  }
  function fechar() {
    setAberto(false);
    setTexto("");
  }
  function escolher(o: string) {
    onChange(o);
    fechar();
  }

  return (
    <div ref={caixa} className="relative">
      <input
        role="combobox"
        aria-expanded={aberto}
        aria-controls={idLista}
        aria-autocomplete="list"
        disabled={disabled}
        className={cx(
          // Mesma medida e borda do campo do kit (`Field`, design system 2.0): ao lado de um
          // Input comum, a caixa combinada não pode parecer de outra família (01/12/2026).
          "w-full h-9 movel:h-10 bg-card border border-input rounded-md pl-3 pr-9 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors hover:border-brand/40 focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:bg-muted disabled:text-muted-foreground",
          !aberto && !valor && "text-ink-3",
        )}
        value={aberto ? texto : valor}
        placeholder={aberto ? (valor || placeholder) : semValor}
        onFocus={abrir}
        onClick={() => !aberto && abrir()}
        onChange={(e) => { setTexto(e.target.value); setDestaque(0); if (!aberto) setAberto(true); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); if (!aberto) abrir(); else setDestaque((d) => Math.min(d + 1, filtradas.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setDestaque((d) => Math.max(d - 1, 0)); }
          else if (e.key === "Enter") { if (aberto && filtradas[destaque]) { e.preventDefault(); escolher(filtradas[destaque]); } }
          else if (e.key === "Escape") { if (aberto) { e.preventDefault(); e.stopPropagation(); fechar(); } }
          else if (e.key === "Tab") fechar();
        }}
      />
      <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
        className="text-ink-3 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"><path d="M6 9l6 6 6-6" /></svg>
      {aberto && (
        <ul id={idLista} role="listbox" className="absolute z-[90] mt-1 max-h-60 w-full overflow-y-auto rounded-md border border-border bg-card py-1 shadow-(--sombra-flutuante)">
          {permitirLimpar && valor && !texto && (
            <li role="option" aria-selected={false} className="cursor-pointer px-3 py-2 text-sm text-ink-3 hover:bg-muted/40"
              onMouseDown={(e) => { e.preventDefault(); escolher(""); }}>
              Limpar
            </li>
          )}
          {filtradas.length === 0 ? (
            <li className="px-3 py-2 text-sm text-ink-3">{vazio}</li>
          ) : (
            filtradas.map((o, i) => (
              <li key={o} role="option" aria-selected={o === valor}
                className={cx("cursor-pointer px-3 py-2 text-sm", i === destaque ? "bg-brand-soft" : "hover:bg-muted/40", o === valor && "font-semibold")}
                onMouseEnter={() => setDestaque(i)}
                onMouseDown={(e) => { e.preventDefault(); escolher(o); }}>
                {o}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
