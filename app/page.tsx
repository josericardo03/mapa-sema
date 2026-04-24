"use client";

import {
  ChangeEvent,
  FormEvent,
  MouseEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Image from "next/image";

type Ponto = {
  id: string;
  xPercent: number;
  yPercent: number;
  setores: string[];
};

const MAPA_PADRAO = "/mapa_sema.jpg.jpeg";

const inputBaseClassName =
  "w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none transition placeholder:text-zinc-400 focus:border-blue-300 focus:ring-4 focus:ring-blue-500/15";

export default function Home() {
  const [imagemMapa, setImagemMapa] = useState<string>(MAPA_PADRAO);
  const [pontos, setPontos] = useState<Ponto[]>([]);
  const [pontoSelecionadoId, setPontoSelecionadoId] = useState<string | null>(null);
  const [novoSetor, setNovoSetor] = useState("");
  const [indiceEdicaoSetor, setIndiceEdicaoSetor] = useState<number | null>(null);
  const [busca, setBusca] = useState("");
  const [buscaLocais, setBuscaLocais] = useState("");
  const [destaqueMapa, setDestaqueMapa] = useState(false);
  const [novoPonto, setNovoPonto] = useState<{ xPercent: number; yPercent: number } | null>(null);
  const inputArquivoRef = useRef<HTMLInputElement | null>(null);
  const mapaRef = useRef<HTMLDivElement | null>(null);
  const destaqueTimeoutRef = useRef<number | null>(null);
  const objetoUrlMapaRef = useRef<string | null>(null);

  const pontoSelecionado = pontos.find((ponto) => ponto.id === pontoSelecionadoId) ?? null;

  const resultadosBusca = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return [];

    return pontos
      .flatMap((ponto) =>
        ponto.setores
          .filter((setor) => setor.toLowerCase().includes(termo))
          .map((setor) => ({ setor, pontoId: ponto.id })),
      )
      .slice(0, 10);
  }, [busca, pontos]);

  const locaisFiltrados = useMemo(() => {
    const termo = buscaLocais.trim().toLowerCase();
    if (!termo) return pontos;

    return pontos.filter((ponto) => {
      const texto = ponto.setores.join(" ").toLowerCase();
      return texto.includes(termo);
    });
  }, [buscaLocais, pontos]);

  useEffect(() => {
    return () => {
      if (objetoUrlMapaRef.current) {
        URL.revokeObjectURL(objetoUrlMapaRef.current);
        objetoUrlMapaRef.current = null;
      }
    };
  }, []);

  const abrirSeletorImagem = () => {
    inputArquivoRef.current?.click();
  };

  const aoTrocarImagem = (evento: ChangeEvent<HTMLInputElement>) => {
    const arquivo = evento.target.files?.[0];
    if (!arquivo) return;

    const url = URL.createObjectURL(arquivo);

    if (objetoUrlMapaRef.current) {
      URL.revokeObjectURL(objetoUrlMapaRef.current);
    }

    objetoUrlMapaRef.current = url;
    setImagemMapa(url);
  };

  const aoClicarMapa = (evento: MouseEvent<HTMLDivElement>) => {
    const alvo = evento.currentTarget.getBoundingClientRect();
    const xPercent = ((evento.clientX - alvo.left) / alvo.width) * 100;
    const yPercent = ((evento.clientY - alvo.top) / alvo.height) * 100;
    setNovoPonto({ xPercent, yPercent });
    setPontoSelecionadoId(null);
    setIndiceEdicaoSetor(null);
    setNovoSetor("");
  };

  const iniciarDestaqueMapa = () => {
    if (destaqueTimeoutRef.current) {
      window.clearTimeout(destaqueTimeoutRef.current);
    }

    setDestaqueMapa(true);
    destaqueTimeoutRef.current = window.setTimeout(() => {
      setDestaqueMapa(false);
      destaqueTimeoutRef.current = null;
    }, 1200);
  };

  const selecionarPonto = (
    pontoId: string,
    opcoes?: { destacar?: boolean; resetFormulario?: boolean },
  ) => {
    const resetFormulario = opcoes?.resetFormulario ?? true;
    const mudouSelecao = pontoSelecionadoId !== pontoId;

    if (resetFormulario || mudouSelecao) {
      setNovoPonto(null);
      setIndiceEdicaoSetor(null);
      setNovoSetor("");
    }

    setPontoSelecionadoId(pontoId);

    if (opcoes?.destacar) {
      iniciarDestaqueMapa();
    }
  };

  const selecionarPontoNaLista = (pontoId: string) => {
    selecionarPonto(pontoId, { destacar: true, resetFormulario: true });
    mapaRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const cancelarEdicaoSetor = () => {
    setIndiceEdicaoSetor(null);
    setNovoSetor("");
  };

  const iniciarEdicaoSetor = (indice: number) => {
    if (!pontoSelecionado) return;
    const setorAtual = pontoSelecionado.setores[indice];
    if (setorAtual === undefined) return;

    setIndiceEdicaoSetor(indice);
    setNovoSetor(setorAtual);
    setNovoPonto(null);
  };

  const removerSetor = (indice: number) => {
    if (!pontoSelecionado) return;

    const confirmar = window.confirm("Excluir este setor deste ponto?");
    if (!confirmar) return;

    setPontos((estadoAtual) =>
      estadoAtual.map((ponto) =>
        ponto.id === pontoSelecionado.id
          ? { ...ponto, setores: ponto.setores.filter((_, i) => i !== indice) }
          : ponto,
      ),
    );

    setIndiceEdicaoSetor((atual) => {
      if (atual === null) return null;
      if (atual === indice) {
        setNovoSetor("");
        return null;
      }
      if (atual > indice) return atual - 1;
      return atual;
    });
  };

  const removerPontoSelecionado = () => {
    if (!pontoSelecionado) return;

    const confirmar = window.confirm("Excluir este local inteiro do mapa?");
    if (!confirmar) return;

    const idRemovido = pontoSelecionado.id;
    setPontos((estadoAtual) => estadoAtual.filter((ponto) => ponto.id !== idRemovido));
    setPontoSelecionadoId(null);
    setNovoPonto(null);
    setNovoSetor("");
    setIndiceEdicaoSetor(null);
  };

  const adicionarSetor = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const setorLimpo = novoSetor.trim();
    if (!setorLimpo) return;

    if (pontoSelecionado) {
      if (indiceEdicaoSetor !== null) {
        setPontos((estadoAtual) =>
          estadoAtual.map((ponto) => {
            if (ponto.id !== pontoSelecionado.id) return ponto;

            const setoresAtualizados = [...ponto.setores];
            if (indiceEdicaoSetor < 0 || indiceEdicaoSetor >= setoresAtualizados.length) {
              return ponto;
            }

            setoresAtualizados[indiceEdicaoSetor] = setorLimpo;
            return { ...ponto, setores: setoresAtualizados };
          }),
        );

        setIndiceEdicaoSetor(null);
        setNovoSetor("");
        return;
      }

      setPontos((estadoAtual) =>
        estadoAtual.map((ponto) =>
          ponto.id === pontoSelecionado.id
            ? { ...ponto, setores: [...ponto.setores, setorLimpo] }
            : ponto,
        ),
      );
      setNovoSetor("");
      return;
    }

    if (!novoPonto) return;

    const novoId = crypto.randomUUID();
    const pontoCriado: Ponto = {
      id: novoId,
      xPercent: novoPonto.xPercent,
      yPercent: novoPonto.yPercent,
      setores: [setorLimpo],
    };

    setPontos((estadoAtual) => [...estadoAtual, pontoCriado]);
    setPontoSelecionadoId(novoId);
    setNovoPonto(null);
    setNovoSetor("");
    setIndiceEdicaoSetor(null);
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-zinc-50 via-white to-zinc-100 p-4 text-zinc-900 md:p-10">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8">
        <header className="relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-white/80 p-6 shadow-sm ring-1 ring-black/5 backdrop-blur">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_circle_at_20%_0%,rgba(59,130,246,0.18),transparent_55%),radial-gradient(700px_circle_at_90%_20%,rgba(244,63,94,0.12),transparent_55%)]" />
          <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white/70 px-3 py-1 text-xs text-zinc-700 shadow-sm">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Modo edição: clique no mapa para marcar
              </div>
              <div>
                <h1 className="text-balance text-3xl font-semibold tracking-tight md:text-4xl">
                  Mapa de setores
                </h1>
                <p className="mt-2 max-w-2xl text-pretty text-sm leading-6 text-zinc-600 md:text-base">
                  Marque um ponto no mapa, cadastre setores (pode ter mais de um no mesmo lugar), busque e gerencie
                  tudo pelo painel ao lado.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:justify-end">
              <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs text-zinc-700 shadow-sm">
                Pontos: <span className="font-semibold text-zinc-900">{pontos.length}</span>
              </span>
              <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs text-zinc-700 shadow-sm">
                Selecionado:{" "}
                <span className="font-semibold text-zinc-900">
                  {pontoSelecionado ? "sim" : "não"}
                </span>
              </span>
            </div>
          </div>
        </header>

        <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
          <div
            ref={mapaRef}
            id="mapa-setores"
            className="group relative aspect-[16/9] w-full cursor-crosshair overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-950 shadow-sm ring-1 ring-black/5"
            onClick={aoClicarMapa}
          >
            <Image
              src={imagemMapa}
              alt="Mapa dos setores"
              fill
              unoptimized
              priority
              className="object-cover opacity-[0.98] transition duration-500 group-hover:opacity-100"
              sizes="(max-width: 1024px) 100vw, 70vw"
            />

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/25" />

            <div className="pointer-events-none absolute left-4 top-4 max-w-[min(520px,calc(100%-2rem)))] rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs text-white shadow-sm backdrop-blur md:left-5 md:top-5 md:text-sm">
              <div className="font-medium">Dica</div>
              <div className="mt-1 text-white/85">
                Clique no mapa para posicionar. Clique no marcador para selecionar sem perder uma edição em andamento.
              </div>
            </div>

            {pontos.map((ponto) => {
              const indiceGlobal = pontos.findIndex((item) => item.id === ponto.id) + 1;
              const selecionado = pontoSelecionadoId === ponto.id;

              return (
                <button
                  key={ponto.id}
                  type="button"
                  onClick={(evento) => {
                    evento.stopPropagation();
                    selecionarPonto(ponto.id, { destacar: true, resetFormulario: false });
                  }}
                  aria-pressed={selecionado}
                  aria-label={`Local ${indiceGlobal} — ${ponto.setores.length} setor(es)`}
                  className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border shadow-[0_10px_30px_rgba(0,0,0,0.25)] outline-none ring-white/40 transition focus-visible:ring-4 ${
                    selecionado
                      ? "h-5 w-5 border-yellow-200 bg-rose-600 ring-4 ring-amber-200/70"
                      : "h-4 w-4 border-white/90 bg-rose-600 hover:scale-110"
                  } ${destaqueMapa && selecionado ? "animate-pulse" : ""}`}
                  style={{ left: `${ponto.xPercent}%`, top: `${ponto.yPercent}%` }}
                  title={`Local ${indiceGlobal} — ${ponto.setores.length} setor(es)`}
                />
              );
            })}

            {novoPonto && (
              <span
                className="absolute z-30 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-zinc-950 bg-amber-300 shadow-[0_10px_30px_rgba(0,0,0,0.25)] ring-4 ring-amber-200/70"
                style={{ left: `${novoPonto.xPercent}%`, top: `${novoPonto.yPercent}%` }}
                aria-hidden="true"
              />
            )}
          </div>

          <aside className="space-y-5 rounded-2xl border border-zinc-200/80 bg-white/80 p-5 shadow-sm ring-1 ring-black/5 backdrop-blur lg:sticky lg:top-8 lg:max-h-[calc(100vh-4rem)] lg:overflow-auto">
            <div className="space-y-3">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">Busca</div>
                  <label htmlFor="busca-setor" className="text-sm font-semibold text-zinc-900">
                    Buscar setor
                  </label>
                </div>
              </div>
              <input
                id="busca-setor"
                value={busca}
                onChange={(evento) => setBusca(evento.target.value)}
                className={inputBaseClassName}
                placeholder="Ex.: Almoxarifado"
                autoComplete="off"
              />
              {busca && (
                <ul className="max-h-52 space-y-1 overflow-auto rounded-xl border border-zinc-200 bg-white p-2 shadow-sm">
                  {resultadosBusca.length === 0 && (
                    <li className="px-2 py-2 text-sm text-zinc-500">Nenhum setor encontrado.</li>
                  )}
                  {resultadosBusca.map((resultado, indice) => {
                    const indiceLocal =
                      pontos.findIndex((ponto) => ponto.id === resultado.pontoId) + 1;

                    return (
                      <li key={`${resultado.pontoId}-${resultado.setor}-${indice}`}>
                        <button
                          type="button"
                          onClick={() => selecionarPontoNaLista(resultado.pontoId)}
                          className="w-full rounded-lg px-2 py-2 text-left text-sm text-zinc-900 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30"
                        >
                          <div className="font-medium">{resultado.setor}</div>
                          <div className="mt-0.5 text-xs text-zinc-500">Local {indiceLocal}</div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="space-y-3 border-t border-zinc-200/80 pt-5">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">Lista</div>
                  <label htmlFor="filtro-locais" className="text-sm font-semibold text-zinc-900">
                    Locais cadastrados
                  </label>
                </div>
                <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs text-zinc-700">
                  {pontos.length} total
                </span>
              </div>
              <input
                id="filtro-locais"
                value={buscaLocais}
                onChange={(evento) => setBuscaLocais(evento.target.value)}
                className={inputBaseClassName}
                placeholder="Filtrar por nome do setor..."
                autoComplete="off"
              />
              <ul className="max-h-64 space-y-2 overflow-auto rounded-xl border border-zinc-200 bg-white p-2 shadow-sm">
                {pontos.length === 0 && (
                  <li className="px-2 py-6 text-center text-sm text-zinc-500">
                    Nenhum local cadastrado ainda. Clique no mapa para começar.
                  </li>
                )}
                {pontos.length > 0 && locaisFiltrados.length === 0 && (
                  <li className="px-2 py-6 text-center text-sm text-zinc-500">
                    Nenhum local encontrado com esse filtro.
                  </li>
                )}
                {locaisFiltrados.map((ponto) => {
                  const indiceGlobal = pontos.findIndex((item) => item.id === ponto.id) + 1;
                  const rotuloBase = `Local ${indiceGlobal}`;
                  const resumoSetores =
                    ponto.setores.length === 0
                      ? "Sem setores"
                      : ponto.setores.slice(0, 2).join(", ") +
                        (ponto.setores.length > 2 ? ` (+${ponto.setores.length - 2})` : "");

                  return (
                    <li key={ponto.id}>
                      <button
                        type="button"
                        onClick={() => selecionarPontoNaLista(ponto.id)}
                        className={`w-full rounded-xl border px-3 py-3 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 ${
                          pontoSelecionadoId === ponto.id
                            ? "border-blue-300 bg-blue-50/80 shadow-sm"
                            : "border-transparent hover:bg-zinc-50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-zinc-900">{rotuloBase}</div>
                            <div className="mt-1 truncate text-xs text-zinc-600">{resumoSetores}</div>
                          </div>
                          <div className="shrink-0 rounded-full bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-800 ring-1 ring-zinc-200/80">
                            {ponto.setores.length}
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <form onSubmit={adicionarSetor} className="space-y-3 border-t border-zinc-200/80 pt-5">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 text-sm text-zinc-700">
                {pontoSelecionado
                  ? indiceEdicaoSetor !== null
                    ? "Você está editando um setor. Ajuste o texto e salve, ou cancele."
                    : "Ponto selecionado: adicione mais setores nesta localização."
                  : novoPonto
                    ? "Novo ponto marcado: digite o setor para salvar."
                    : "Clique no mapa ou selecione um ponto na lista para cadastrar setor."}
              </div>
              <div className="space-y-2">
                <label htmlFor="nome-setor" className="text-xs font-medium text-zinc-600">
                  Nome do setor
                </label>
                <input
                  id="nome-setor"
                  value={novoSetor}
                  onChange={(evento) => setNovoSetor(evento.target.value)}
                  className={inputBaseClassName}
                  placeholder={indiceEdicaoSetor !== null ? "Novo nome do setor" : "Ex.: Protocolo"}
                  autoComplete="off"
                />
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="submit"
                  className="w-full rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/25 sm:flex-1"
                >
                  {indiceEdicaoSetor !== null ? "Salvar edição" : "Salvar setor"}
                </button>
                {indiceEdicaoSetor !== null && (
                  <button
                    type="button"
                    onClick={cancelarEdicaoSetor}
                    className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-zinc-500/15 sm:w-auto"
                  >
                    Cancelar edição
                  </button>
                )}
              </div>
            </form>

            <button
              type="button"
              onClick={abrirSeletorImagem}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-900 shadow-sm transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-zinc-500/15"
            >
              Trocar imagem do mapa
            </button>
            <input
              ref={inputArquivoRef}
              type="file"
              accept="image/*"
              onChange={aoTrocarImagem}
              className="hidden"
            />

            {pontoSelecionado && (
              <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">Detalhes</div>
                    <h2 className="text-sm font-semibold text-zinc-900">Setores neste ponto</h2>
                  </div>
                  <button
                    type="button"
                    onClick={removerPontoSelecionado}
                    className="shrink-0 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 shadow-sm transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-500/20"
                  >
                    Excluir local
                  </button>
                </div>

                {pontoSelecionado.setores.length === 0 ? (
                  <p className="mt-3 rounded-xl border border-dashed border-zinc-200 bg-zinc-50 px-3 py-3 text-sm text-zinc-600">
                    Nenhum setor cadastrado ainda. Use o campo acima para adicionar.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-2 text-sm">
                    {pontoSelecionado.setores.map((setor, indice) => (
                      <li
                        key={`${pontoSelecionado.id}-${indice}`}
                        className={`rounded-xl border px-3 py-3 shadow-sm ${
                          indiceEdicaoSetor === indice
                            ? "border-amber-300 bg-amber-50/70"
                            : "border-zinc-200 bg-white"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="break-words font-semibold text-zinc-900">{setor}</div>
                          </div>
                          <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                            <button
                              type="button"
                              onClick={() => iniciarEdicaoSetor(indice)}
                              className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs font-semibold text-zinc-900 shadow-sm transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/25"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => removerSetor(indice)}
                              className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-800 shadow-sm transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/25"
                            >
                              Excluir
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </aside>
        </section>
      </div>
    </main>
  );
}
