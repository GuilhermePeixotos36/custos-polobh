import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { NavLink, useNavigate } from "react-router-dom";
import { NAV } from "./nav";
import { useAuth, ROTULO_PAPEL } from "@/store/auth";
import { Avatar, Button } from "@/components/ui";
import { NotifDot } from "@/components/NotifDot";
import { SinoPendencias } from "@/components/SinoPendencias";
import { MinhaContaModal } from "@/components/MinhaContaModal";
import { IcLogout } from "@/components/icons";
import { cx } from "@/lib/format";
import { useMinhasPendencias } from "@/store/pendencias";
import { abrirSuporte, useSuporte } from "@/store/suporte";

/** O botão de uma tela no menu: só o ícone, num quadrado (03/12/2026). */
const classeDoItem = (ativo: boolean) =>
  cx(
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-btn",
    "transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
    ativo ? "bg-primary-soft text-primary-dark" : "text-ink-2 hover:bg-[#F5F6F8] hover:text-ink"
  );

/**
 * A DICA DO MENU (03/12/2026): o nome da tela num balão escuro logo abaixo do ícone, ao passar o
 * mouse ou chegar pelo teclado. Substitui o nome que se abria para a direita e empurrava os
 * vizinhos. Vai por portal porque a barra corta o que sai dela (rolagem horizontal).
 */
function DicaDoMenu({ texto, children }: { texto: string; children: ReactNode }) {
  const ancora = useRef<HTMLSpanElement>(null);
  const espera = useRef<number>();
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [visivel, setVisivel] = useState(false);

  const mostrar = () => {
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => {
      const r = ancora.current?.getBoundingClientRect();
      if (!r) return;
      setPos({ x: r.left + r.width / 2, y: r.bottom + 8 });
      requestAnimationFrame(() => setVisivel(true));
    }, 120);
  };
  const esconder = () => {
    window.clearTimeout(espera.current);
    setVisivel(false);
    setPos(null);
  };
  useEffect(() => () => window.clearTimeout(espera.current), []);

  return (
    <span ref={ancora} className="inline-flex" onMouseEnter={mostrar} onMouseLeave={esconder} onFocus={mostrar} onBlur={esconder}>
      {children}
      {pos &&
        createPortal(
          <span
            role="tooltip"
            style={{ left: pos.x, top: pos.y }}
            className={cx(
              "pointer-events-none fixed z-[100] -translate-x-1/2 whitespace-nowrap rounded-[8px] bg-[#1F2128] px-2.5 py-1.5",
              "text-[12px] font-semibold text-white shadow-[0_6px_20px_rgba(15,17,23,0.22)]",
              "transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none",
              visivel ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-1"
            )}
          >
            {/* a setinha apontando para o ícone */}
            <span aria-hidden className="absolute left-1/2 -top-1 h-2 w-2 -translate-x-1/2 rotate-45 rounded-[1px] bg-[#1F2128]" />
            <span className="relative">{texto}</span>
          </span>,
          document.body
        )}
    </span>
  );
}

/** Barra de navegação superior (substitui a antiga sidebar lateral). */
export function TopNav() {
  const { usuario, pode, sair } = useAuth();
  const navigate = useNavigate();
  const { porRecurso } = useMinhasPendencias();
  const painelAberto = useSuporte((s) => s.aberto);
  const [minhaConta, setMinhaConta] = useState(false);
  if (!usuario) return null;

  const itens = NAV.filter((i) => pode(i.recurso) || !!i.ou?.some(pode));

  return (
    <header className="no-print sticky top-0 z-30 h-[var(--altura-topnav)] bg-surface border-b border-border flex items-center gap-3 px-3 md:px-5">
      <img src="/polobh-logo.png" alt="Pólobh" className="h-6 w-auto object-contain shrink-0" />

      {/* `data-tour`: âncoras do tour guiado (src/tour). São só marcas de
          posição — nada de comportamento depende delas. */}
      {/* O MENU EM ÍCONES: cada tela é só o seu ícone, e a tela em que se está fica
          laranja. O nome aparece numa dica abaixo do ícone ao passar o mouse ou chegar
          pelo teclado (03/12/2026 — antes ele se abria para a direita, empurrando os
          vizinhos). */}
      <nav data-tour="topnav" className="hidden md:flex items-center gap-2 overflow-x-auto flex-1 min-w-0 pl-2">
        {itens.map((i) =>
          /* Quem abre painel não navega: a tela de trás continua inteira, que é
             o ponto do Help Desk (ver `NavItem.painel`). */
          <DicaDoMenu key={i.to} texto={i.label}>
          {i.painel ? (
            <button
              type="button"
              data-tour={`nav-${i.to.replace("/", "")}`}
              onClick={() => abrirSuporte()}
              aria-label={i.label}
              className={classeDoItem(painelAberto)}
            >
              <span className="shrink-0">{i.icon}</span>
            </button>
          ) : (
            <NavLink
              data-tour={`nav-${i.to.replace("/", "")}`}
              to={i.to}
              end={i.to === "/"}
              aria-label={i.label}
              className={({ isActive }) => classeDoItem(isActive)}
            >
              {() => (
                <>
                  <span className="shrink-0 relative">
                    {i.icon}
                    {/* Só onde a pendência pode ser resolvida — ver `NavItem.pendencias`. */}
                    {i.pendencias && (
                      <NotifDot
                        n={porRecurso[i.recurso] ?? 0}
                        title={`${porRecurso[i.recurso] ?? 0} pendência(s)`}
                        className="left-auto -right-2 -top-2"
                      />
                    )}
                  </span>
                </>
              )}
            </NavLink>
          )}
          </DicaDoMenu>
        )}
      </nav>
      {/* CELULAR (15/10/2026): os ícones do menu disputavam a barra de cima com
          logo, sino, avatar e sair — cabiam dois e meio, e o resto ficava cortado
          sem dar sinal de que rolava. No celular o menu desce para uma barra fixa
          embaixo, com todos os itens e o nome de cada um. */}
      <nav
        aria-label="Menu"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-[var(--altura-nav-celular)] bg-surface border-t border-border flex items-stretch overflow-x-auto pb-[env(safe-area-inset-bottom)]"
      >
        {itens.map((i) => {
          const conteudo = (ativo: boolean) => (
            <>
              <span className="relative shrink-0">
                {i.icon}
                {i.pendencias && (
                  <NotifDot
                    n={porRecurso[i.recurso] ?? 0}
                    title={`${porRecurso[i.recurso] ?? 0} pendência(s)`}
                    className="left-auto -right-2 -top-2"
                  />
                )}
              </span>
              <span className={cx("text-[10px] leading-tight truncate max-w-full", ativo ? "font-bold" : "font-semibold")}>
                {i.rotuloCurto ?? i.label}
              </span>
            </>
          );
          const base = "flex-1 min-w-[60px] flex flex-col items-center justify-center gap-0.5 px-1";
          return i.painel ? (
            <button
              key={i.to}
              type="button"
              onClick={() => abrirSuporte()}
              className={cx(base, painelAberto ? "text-primary-dark" : "text-ink-2")}
            >
              {conteudo(painelAberto)}
            </button>
          ) : (
            <NavLink
              key={i.to}
              to={i.to}
              end={i.to === "/"}
              className={({ isActive }) => cx(base, isActive ? "text-primary-dark bg-primary-soft/60" : "text-ink-2")}
            >
              {({ isActive }) => conteudo(isActive)}
            </NavLink>
          );
        })}
      </nav>
      <div className="flex-1 md:hidden" />

      <div className="flex items-center gap-2 shrink-0">
        {/* Tudo o que é cobrado da pessoa, em qualquer projeto — ver SinoPendencias. */}
        <SinoPendencias />
        {/* O nome deixou de ser enfeite: é o botão da PRÓPRIA CONTA, onde se
            troca a senha (ver `MinhaContaModal`). No celular fica só o avatar —
            o rótulo não cabe —, mas a porta continua existindo, que é o que
            importa: trocar a senha não pode depender de estar no computador. */}
        <button
          type="button"
          onClick={() => setMinhaConta(true)}
          title="Minha conta — trocar senha"
          className="flex items-center gap-2 rounded-btn px-1.5 py-1 hover:bg-[#F5F6F8] transition-colors"
        >
          <Avatar nome={usuario.nome} size={32} />
          <div className="hidden sm:block leading-tight min-w-0 text-left">
            <div className="text-[12.5px] font-bold text-ink truncate max-w-[150px]">{usuario.nome}</div>
            <div className="text-[10.5px] text-ink-3">{usuario.areaNome ?? ROTULO_PAPEL[usuario.papel]}</div>
          </div>
        </button>
        <Button
          variant="text"
          size="sm"
          icon={<IcLogout width={16} height={16} />}
          onClick={async () => {
            await sair();
            navigate("/login");
          }}
        >
          <span className="hidden sm:inline">Sair</span>
        </Button>
        {minhaConta && <MinhaContaModal onClose={() => setMinhaConta(false)} />}
      </div>
    </header>
  );
}
