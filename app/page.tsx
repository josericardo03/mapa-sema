"use client";

import {
  ChangeEvent,
  FormEvent,
  MouseEvent,
  PointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import pontosPublicados from "@/data/pontos.json";
import setoresCatalogo from "@/data/setores.json";

type Andar = "baixo" | "cima" | "ambas";

type Ponto = {
  id: string;
  xPercent: number;
  yPercent: number;
  setores: string[];
  andar?: Andar;
  setorBaixo?: string;
  setorCima?: string;
};

type MarcadorMapa = {
  chave: string;
  pontoId: string;
  andarVisual: "baixo" | "cima" | "ambas";
  rotulo: string;
  xPercent: number;
  yPercent: number;
  offsetExtraY: number;
  ehPontoAmbas: boolean;
};

const MAPA_PADRAO = "/mapa_sema.jpg.jpeg";
const CHAVE_RASCUNHO = "mapa-setores-rascunho";
const DISTANCIA_SOBREPOSICAO = 2.5;
const OFFSET_DUPLO_ANDAR = 28;
const MODO_EDICAO =
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_MODO_EDICAO === "true";
const pontosIniciais = pontosPublicados as Ponto[];
const listaSetores = setoresCatalogo as string[];

const inputBaseClassName =
  "w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none transition placeholder:text-zinc-400 focus:border-blue-300 focus:ring-4 focus:ring-blue-500/15";

function limitarPercentual(valor: number) {
  return Math.min(100, Math.max(0, valor));
}

function obterAndar(ponto: Ponto): Andar {
  return ponto.andar ?? "baixo";
}

function setoresDoPonto(ponto: Ponto) {
  if (obterAndar(ponto) === "ambas") {
    return [ponto.setorBaixo, ponto.setorCima].filter((setor): setor is string => Boolean(setor?.trim()));
  }
  return ponto.setores;
}

function textoDoPonto(ponto: Ponto) {
  return setoresDoPonto(ponto).join(" · ");
}

function normalizarPontos(dados: Ponto[]) {
  return dados.map((ponto) => {
    const andar = obterAndar(ponto);
    if (andar === "ambas") {
      const setorBaixo = ponto.setorBaixo ?? ponto.setores[0] ?? "";
      const setorCima = ponto.setorCima ?? ponto.setores[1] ?? "";
      return {
        ...ponto,
        andar,
        setorBaixo,
        setorCima,
        setores: [setorBaixo, setorCima].filter(Boolean),
      };
    }
    return { ...ponto, andar };
  });
}

function rotuloAndar(andar: Andar) {
  if (andar === "cima") return "Em cima";
  if (andar === "ambas") return "Em ambas";
  return "Em baixo";
}

function resolverSetorCatalogo(texto: string) {
  const termo = texto.trim();
  if (!termo) return "";

  const exato = listaSetores.find((setor) => setor === termo);
  if (exato) return exato;

  const ignorandoCase = listaSetores.find((setor) => setor.toLowerCase() === termo.toLowerCase());
  if (ignorandoCase) return ignorandoCase;

  return termo;
}

function classeBotaoAndar(andar: Andar, ativo: boolean, tamanho: "grande" | "pequeno" = "grande") {
  const base =
    tamanho === "grande"
      ? "rounded-xl border px-2.5 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4"
      : "rounded-lg border px-2 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2";

  if (!ativo) {
    return `${base} border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50`;
  }

  if (andar === "cima") {
    return `${base} border-blue-400 bg-blue-50 text-blue-900 ring-blue-500/25`;
  }
  if (andar === "ambas") {
    return `${base} border-amber-400 bg-amber-50 text-amber-950 ring-amber-500/25`;
  }
  return `${base} border-red-400 bg-red-50 text-red-900 ring-red-500/25`;
}

function classeMarcadorMapa(andarVisual: "baixo" | "cima" | "ambas", selecionado: boolean) {
  const tamanho = selecionado ? "h-5 w-5 ring-4" : "h-4 w-4 hover:scale-110";

  if (selecionado) {
    return `${tamanho} border-violet-200 bg-violet-500 ring-violet-300/70`;
  }

  if (andarVisual === "ambas") {
    return `${tamanho} border-white/90 bg-amber-400`;
  }

  if (andarVisual === "cima") {
    return `${tamanho} border-white/90 bg-blue-600`;
  }

  return `${tamanho} border-white/90 bg-red-600`;
}

function zIndexMarcador(andarVisual: "baixo" | "cima" | "ambas") {
  if (andarVisual === "ambas") return "z-[25]";
  return andarVisual === "cima" ? "z-[25]" : "z-20";
}

function montarMarcadoresMapa(pontos: Ponto[]): MarcadorMapa[] {
  const marcadores: MarcadorMapa[] = [];

  pontos.forEach((ponto) => {
    if (obterAndar(ponto) === "ambas") {
      const setorBaixo = ponto.setorBaixo?.trim();
      const setorCima = ponto.setorCima?.trim();
      if (!setorBaixo && !setorCima) return;

      marcadores.push({
        chave: ponto.id,
        pontoId: ponto.id,
        andarVisual: "ambas",
        rotulo: [setorBaixo, setorCima].filter(Boolean).join(" · "),
        xPercent: ponto.xPercent,
        yPercent: ponto.yPercent,
        offsetExtraY: 0,
        ehPontoAmbas: true,
      });

      return;
    }

    marcadores.push({
      chave: ponto.id,
      pontoId: ponto.id,
      andarVisual: obterAndar(ponto) === "cima" ? "cima" : "baixo",
      rotulo: ponto.setores[0] ?? "Local",
      xPercent: ponto.xPercent,
      yPercent: ponto.yPercent,
      offsetExtraY: 0,
      ehPontoAmbas: false,
    });
  });

  return marcadores;
}

function mesmoLocalNoMapa(a: Ponto, b: Ponto) {
  return obterAndar(a) === obterAndar(b) && distanciaEntrePontos(a, b) < DISTANCIA_SOBREPOSICAO;
}

function mesmoLocalFisico(a: Ponto, b: Ponto) {
  return distanciaEntrePontos(a, b) < DISTANCIA_SOBREPOSICAO;
}

function calcularDeslocamentoMarcador(
  ponto: Ponto,
  pontos: Ponto[],
  offsetsCluster: Map<string, { x: number; y: number }>,
) {
  const base = offsetsCluster.get(ponto.id) ?? { x: 0, y: 0 };
  const andar = obterAndar(ponto);
  if (andar === "ambas") {
    return { x: base.x, y: base.y };
  }

  const temOutroAndarNoMesmoLocal = pontos.some(
    (outro) =>
      outro.id !== ponto.id &&
      mesmoLocalFisico(outro, ponto) &&
      obterAndar(outro) !== andar &&
      obterAndar(outro) !== "ambas",
  );

  return {
    x: base.x,
    y: base.y + (temOutroAndarNoMesmoLocal ? (andar === "cima" ? -OFFSET_DUPLO_ANDAR : OFFSET_DUPLO_ANDAR) : 0),
  };
}

function distanciaEntrePontos(a: Ponto, b: Ponto) {
  const dx = a.xPercent - b.xPercent;
  const dy = a.yPercent - b.yPercent;
  return Math.sqrt(dx * dx + dy * dy);
}

function calcularOffsetsVisuais(pontos: Ponto[]) {
  const offsets = new Map<string, { x: number; y: number }>();
  pontos.forEach((ponto) => offsets.set(ponto.id, { x: 0, y: 0 }));

  const atribuidos = new Set<string>();

  for (const ponto of pontos) {
    if (atribuidos.has(ponto.id)) continue;

    const grupo = [ponto];
    atribuidos.add(ponto.id);
    let expandiu = true;

    while (expandiu) {
      expandiu = false;
      for (const candidato of pontos) {
        if (atribuidos.has(candidato.id)) continue;
        const pertence = grupo.some((membro) => mesmoLocalNoMapa(membro, candidato));
        if (pertence) {
          grupo.push(candidato);
          atribuidos.add(candidato.id);
          expandiu = true;
        }
      }
    }

    if (grupo.length > 1) {
      const raio = Math.min(28, 12 + grupo.length * 3);
      grupo.forEach((membro, indice) => {
        const angulo = (2 * Math.PI * indice) / grupo.length - Math.PI / 2;
        offsets.set(membro.id, {
          x: Math.cos(angulo) * raio,
          y: Math.sin(angulo) * raio,
        });
      });
    }
  }

  return offsets;
}

export default function Home() {
  const [imagemMapa, setImagemMapa] = useState<string>(MAPA_PADRAO);
  const [pontos, setPontos] = useState<Ponto[]>(pontosIniciais);
  const [pontoSelecionadoId, setPontoSelecionadoId] = useState<string | null>(null);
  const [novoSetor, setNovoSetor] = useState("");
  const [indiceEdicaoSetor, setIndiceEdicaoSetor] = useState<number | null>(null);
  const [busca, setBusca] = useState("");
  const [buscaLocais, setBuscaLocais] = useState("");
  const [buscaCatalogo, setBuscaCatalogo] = useState("");
  const [apenasPendentes, setApenasPendentes] = useState(false);
  const [setorCatalogoSelecionado, setSetorCatalogoSelecionado] = useState<string | null>(null);
  const [andarSelecionado, setAndarSelecionado] = useState<Andar>("baixo");
  const [setorAmbasBaixo, setSetorAmbasBaixo] = useState("");
  const [setorAmbasCima, setSetorAmbasCima] = useState("");
  const [filtroAndar, setFiltroAndar] = useState<"todos" | Andar>("todos");
  const [destaqueMapa, setDestaqueMapa] = useState(false);
  const [dicaVisivel, setDicaVisivel] = useState(true);
  const [rascunhoSalvo, setRascunhoSalvo] = useState(false);
  const [arrastandoId, setArrastandoId] = useState<string | null>(null);
  const [menuSobreposto, setMenuSobreposto] = useState<Ponto[] | null>(null);
  const [novoPonto, setNovoPonto] = useState<{ xPercent: number; yPercent: number } | null>(null);
  const inputArquivoRef = useRef<HTMLInputElement | null>(null);
  const mapaRef = useRef<HTMLDivElement | null>(null);
  const destaqueTimeoutRef = useRef<number | null>(null);
  const objetoUrlMapaRef = useRef<string | null>(null);
  const arrastouRecenteRef = useRef(false);

  const pontoSelecionado = pontos.find((ponto) => ponto.id === pontoSelecionadoId) ?? null;

  const resultadosBusca = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return [];

    return pontos
      .flatMap((ponto) =>
        setoresDoPonto(ponto)
          .filter((setor) => setor.toLowerCase().includes(termo))
          .map((setor) => ({ setor, pontoId: ponto.id })),
      )
      .slice(0, 10);
  }, [busca, pontos]);

  const locaisFiltrados = useMemo(() => {
    const termo = buscaLocais.trim().toLowerCase();
    if (!termo) return pontos;

    return pontos.filter((ponto) => {
      const texto = setoresDoPonto(ponto).join(" ").toLowerCase();
      return texto.includes(termo);
    });
  }, [buscaLocais, pontos]);

  const setoresPosicionados = useMemo(() => {
    const nomes = new Set<string>();
    pontos.forEach((ponto) => setoresDoPonto(ponto).forEach((setor) => nomes.add(setor)));
    return nomes;
  }, [pontos]);

  const totalPosicionados = useMemo(
    () => listaSetores.filter((setor) => setoresPosicionados.has(setor)).length,
    [setoresPosicionados],
  );

  const catalogoFiltrado = useMemo(() => {
    const termo = buscaCatalogo.trim().toLowerCase();

    return listaSetores.filter((setor) => {
      const posicionado = setoresPosicionados.has(setor);
      if (apenasPendentes && posicionado) return false;
      if (!termo) return true;
      return setor.toLowerCase().includes(termo);
    });
  }, [apenasPendentes, buscaCatalogo, setoresPosicionados]);

  const pontosVisiveis = useMemo(() => {
    if (filtroAndar === "todos") return pontos;

    return pontos.filter((ponto) => {
      const andar = obterAndar(ponto);
      if (filtroAndar === "ambas") return andar === "ambas";
      if (andar === "ambas") return true;
      return andar === filtroAndar;
    });
  }, [filtroAndar, pontos]);

  const offsetsVisuais = useMemo(() => calcularOffsetsVisuais(pontosVisiveis), [pontosVisiveis]);

  const marcadoresMapa = useMemo(() => montarMarcadoresMapa(pontosVisiveis), [pontosVisiveis]);

  const opcoesAmbasBaixo = useMemo(() => {
    const termo = setorAmbasBaixo.trim().toLowerCase();
    return listaSetores.filter((setor) => !termo || setor.toLowerCase().includes(termo));
  }, [setorAmbasBaixo]);

  const opcoesAmbasCima = useMemo(() => {
    const termo = setorAmbasCima.trim().toLowerCase();
    return listaSetores.filter((setor) => !termo || setor.toLowerCase().includes(termo));
  }, [setorAmbasCima]);

  const setoresAmbasResolvidos = useMemo(
    () => ({
      baixo: resolverSetorCatalogo(setorAmbasBaixo),
      cima: resolverSetorCatalogo(setorAmbasCima),
    }),
    [setorAmbasBaixo, setorAmbasCima],
  );

  const setoresAmbasProntos = Boolean(setoresAmbasResolvidos.baixo && setoresAmbasResolvidos.cima);
  const podeSalvarAmbas = setoresAmbasProntos && (novoPonto !== null || pontoSelecionado !== null);
  const temSelecaoAtiva = pontoSelecionadoId !== null || novoPonto !== null;

  const exportarPontos = () => {
    const conteudo = JSON.stringify(pontos, null, 2);
    const blob = new Blob([conteudo], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "pontos.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    if (localStorage.getItem("mapa-dica-fechada") === "1") {
      setDicaVisivel(false);
    }
  }, []);

  useEffect(() => {
    if (!MODO_EDICAO) return;

    try {
      const salvo = localStorage.getItem(CHAVE_RASCUNHO);
      if (!salvo) return;

      const dados = JSON.parse(salvo) as Ponto[];
      if (Array.isArray(dados)) {
        setPontos(normalizarPontos(dados));
      }
    } catch {
      localStorage.removeItem(CHAVE_RASCUNHO);
    }
  }, []);

  useEffect(() => {
    if (!MODO_EDICAO) return;

    try {
      localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(pontos));
      setRascunhoSalvo(true);
      const timeout = window.setTimeout(() => setRascunhoSalvo(false), 2000);
      return () => window.clearTimeout(timeout);
    } catch {
      // Ignora quando o armazenamento local está cheio ou indisponível.
    }
  }, [pontos]);

  useEffect(() => {
    return () => {
      if (objetoUrlMapaRef.current) {
        URL.revokeObjectURL(objetoUrlMapaRef.current);
        objetoUrlMapaRef.current = null;
      }
    };
  }, []);

  const fecharDica = (evento: MouseEvent<HTMLButtonElement>) => {
    evento.stopPropagation();
    setDicaVisivel(false);
    localStorage.setItem("mapa-dica-fechada", "1");
  };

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

  const desselecionarPonto = (opcoes?: { limparAmbas?: boolean }) => {
    setPontoSelecionadoId(null);
    setNovoPonto(null);
    setNovoSetor("");
    setIndiceEdicaoSetor(null);
    setSetorCatalogoSelecionado(null);
    setMenuSobreposto(null);

    if (opcoes?.limparAmbas || andarSelecionado === "ambas") {
      setSetorAmbasBaixo("");
      setSetorAmbasCima("");
    }
  };

  const salvarSetoresAmbas = (xPercent: number, yPercent: number, baixo?: string, cima?: string) => {
    const setorBaixo = (baixo ?? resolverSetorCatalogo(setorAmbasBaixo)).trim();
    const setorCima = (cima ?? resolverSetorCatalogo(setorAmbasCima)).trim();
    if (!setorBaixo || !setorCima) return;

    const pontoAtual = pontoSelecionadoId ? pontos.find((p) => p.id === pontoSelecionadoId) : null;
    const editandoAmbasExistente =
      pontoAtual && obterAndar(pontoAtual) === "ambas" && !novoPonto;
    const idAlvo = editandoAmbasExistente ? pontoAtual.id : crypto.randomUUID();

    setPontos((estadoAtual) => {
      const limpos = estadoAtual.filter((ponto) => {
        if (ponto.id === idAlvo) return false;
        if (setoresDoPonto(ponto).includes(setorBaixo) || setoresDoPonto(ponto).includes(setorCima)) {
          return false;
        }
        return true;
      });

      return [
        ...limpos,
        {
          id: idAlvo,
          xPercent,
          yPercent,
          andar: "ambas" as const,
          setorBaixo,
          setorCima,
          setores: [setorBaixo, setorCima],
        },
      ];
    });

    desselecionarPonto({ limparAmbas: true });
    iniciarDestaqueMapa();
  };

  const obterPosicaoAmbas = () => {
    if (novoPonto) return novoPonto;
    if (pontoSelecionado) {
      return { xPercent: pontoSelecionado.xPercent, yPercent: pontoSelecionado.yPercent };
    }
    return null;
  };

  const salvarAmbasAtual = () => {
    const posicao = obterPosicaoAmbas();
    if (!posicao || !setoresAmbasProntos) return;

    salvarSetoresAmbas(
      posicao.xPercent,
      posicao.yPercent,
      setoresAmbasResolvidos.baixo,
      setoresAmbasResolvidos.cima,
    );
  };

  const aoClicarMapa = (evento: MouseEvent<HTMLDivElement>) => {
    if (!MODO_EDICAO || arrastandoId || arrastouRecenteRef.current) return;

    setMenuSobreposto(null);

    const alvo = evento.currentTarget.getBoundingClientRect();
    const xPercent = limitarPercentual(((evento.clientX - alvo.left) / alvo.width) * 100);
    const yPercent = limitarPercentual(((evento.clientY - alvo.top) / alvo.height) * 100);

    if (andarSelecionado === "ambas") {
      const setorBaixo = setoresAmbasResolvidos.baixo;
      const setorCima = setoresAmbasResolvidos.cima;

      if (!setorBaixo || !setorCima) {
        setNovoPonto({ xPercent, yPercent });
        setPontoSelecionadoId(null);
        return;
      }

      salvarSetoresAmbas(xPercent, yPercent, setorBaixo, setorCima);
      return;
    }

    if (setorCatalogoSelecionado) {
      const setor = setorCatalogoSelecionado;
      const existente = pontos.find(
        (ponto) =>
          setoresDoPonto(ponto).includes(setor) && obterAndar(ponto) === andarSelecionado,
      );

      if (existente) {
        setPontos((estadoAtual) =>
          estadoAtual.map((ponto) =>
            ponto.id === existente.id ? { ...ponto, xPercent, yPercent } : ponto,
          ),
        );
      } else {
        const novoId = crypto.randomUUID();
        const pontoCriado: Ponto = {
          id: novoId,
          xPercent,
          yPercent,
          setores: [setor],
          andar: andarSelecionado,
        };
        setPontos((estadoAtual) => [...estadoAtual, pontoCriado]);
      }

      setNovoPonto(null);
      setIndiceEdicaoSetor(null);
      setPontoSelecionadoId(null);
      setSetorCatalogoSelecionado(null);
      setNovoSetor("");
      iniciarDestaqueMapa();
      return;
    }

    setNovoPonto({ xPercent, yPercent });
    setPontoSelecionadoId(null);
    setIndiceEdicaoSetor(null);
    setNovoSetor("");
  };

  const selecionarPonto = (
    pontoId: string,
    opcoes?: { destacar?: boolean; resetFormulario?: boolean; setor?: string },
  ) => {
    const resetFormulario = opcoes?.resetFormulario ?? true;
    const mudouSelecao = pontoSelecionadoId !== pontoId;

    if (resetFormulario || mudouSelecao) {
      setNovoPonto(null);
      setIndiceEdicaoSetor(null);
      setNovoSetor("");
    }

    setPontoSelecionadoId(pontoId);

    const pontoAtual = pontos.find((ponto) => ponto.id === pontoId);
    if (pontoAtual) {
      setAndarSelecionado(obterAndar(pontoAtual));
      if (opcoes?.setor) {
        setSetorCatalogoSelecionado(opcoes.setor);
        setNovoSetor(opcoes.setor);
        setSetorAmbasBaixo("");
        setSetorAmbasCima("");
      } else if (obterAndar(pontoAtual) === "ambas") {
        setSetorAmbasBaixo(pontoAtual.setorBaixo ?? "");
        setSetorAmbasCima(pontoAtual.setorCima ?? "");
        setSetorCatalogoSelecionado(null);
      } else if (pontoAtual.setores[0]) {
        setSetorCatalogoSelecionado(pontoAtual.setores[0]);
        setNovoSetor(pontoAtual.setores[0]);
        setSetorAmbasBaixo("");
        setSetorAmbasCima("");
      }
    }

    if (opcoes?.destacar) {
      iniciarDestaqueMapa();
    }
  };

  const selecionarPontoNaLista = (pontoId: string, setor?: string) => {
    selecionarPonto(pontoId, {
      destacar: true,
      resetFormulario: pontoSelecionadoId !== pontoId,
      setor,
    });
    mapaRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const selecionarSetorCatalogo = (nome: string) => {
    setMenuSobreposto(null);

    if (andarSelecionado === "ambas") {
      const setor = resolverSetorCatalogo(nome);
      setIndiceEdicaoSetor(null);

      setSetorAmbasBaixo((baixoAtual) => {
        if (!baixoAtual.trim()) return setor;
        setSetorAmbasCima(setor);
        return baixoAtual;
      });
      return;
    }

    setSetorCatalogoSelecionado(nome);
    setNovoSetor(nome);
    setNovoPonto(null);
    setIndiceEdicaoSetor(null);

    const ponto = pontos.find((item) => setoresDoPonto(item).includes(nome));
    if (ponto && obterAndar(ponto) === andarSelecionado) {
      setPontoSelecionadoId(ponto.id);
      setAndarSelecionado(obterAndar(ponto));
      iniciarDestaqueMapa();
      return;
    }

    setPontoSelecionadoId(null);
  };

  const definirAndarParaNovo = (andar: Andar) => {
    if (andar === andarSelecionado) return;

    const andarAnterior = andarSelecionado;
    setAndarSelecionado(andar);
    setMenuSobreposto(null);
    setIndiceEdicaoSetor(null);
    setSetorCatalogoSelecionado(null);
    setNovoSetor("");

    if (andar === "ambas") {
      if (andarAnterior !== "ambas") {
        setPontoSelecionadoId(null);
        setNovoPonto(null);
        setSetorAmbasBaixo("");
        setSetorAmbasCima("");
      }
      return;
    }

    setPontoSelecionadoId(null);
    setNovoPonto(null);
    setSetorAmbasBaixo("");
    setSetorAmbasCima("");
  };

  const definirAndarDoPontoSelecionado = (andar: Andar) => {
    if (!pontoSelecionado) return;
    if (andar === obterAndar(pontoSelecionado)) return;

    const id = pontoSelecionado.id;
    setAndarSelecionado(andar);

    if (andar === "ambas") {
      const andarAtual = obterAndar(pontoSelecionado);
      let setorBaixo = pontoSelecionado.setorBaixo ?? "";
      let setorCima = pontoSelecionado.setorCima ?? "";

      if (andarAtual === "baixo" && pontoSelecionado.setores[0]) {
        setorBaixo = pontoSelecionado.setores[0];
      } else if (andarAtual === "cima" && pontoSelecionado.setores[0]) {
        setorCima = pontoSelecionado.setores[0];
      }

      setPontos((estadoAtual) =>
        estadoAtual.map((ponto) =>
          ponto.id === id
            ? {
                ...ponto,
                andar: "ambas" as const,
                setorBaixo,
                setorCima,
                setores: [setorBaixo, setorCima].filter(Boolean),
              }
            : ponto,
        ),
      );

      setSetorAmbasBaixo(setorBaixo);
      setSetorAmbasCima(setorCima);
      setSetorCatalogoSelecionado(null);
      setNovoSetor("");
      setIndiceEdicaoSetor(null);
      return;
    }

    setSetorAmbasBaixo("");
    setSetorAmbasCima("");

    setPontos((estadoAtual) =>
      estadoAtual.map((ponto) => {
        if (ponto.id !== id) return ponto;

        if (obterAndar(ponto) === "ambas") {
          const setor =
            andar === "baixo"
              ? (ponto.setorBaixo ?? ponto.setores[0] ?? "")
              : (ponto.setorCima ?? ponto.setores[1] ?? ponto.setores[0] ?? "");
          return {
            ...ponto,
            andar,
            setores: setor ? [setor] : [],
            setorBaixo: undefined,
            setorCima: undefined,
          };
        }

        return { ...ponto, andar };
      }),
    );

    const setorPrincipal =
      obterAndar(pontoSelecionado) === "ambas"
        ? andar === "baixo"
          ? (pontoSelecionado.setorBaixo ?? "")
          : (pontoSelecionado.setorCima ?? "")
        : (pontoSelecionado.setores[0] ?? "");

    if (setorPrincipal) {
      setSetorCatalogoSelecionado(setorPrincipal);
      setNovoSetor(setorPrincipal);
    }
    setIndiceEdicaoSetor(null);
  };

  const pontosSobrepostos = (pontoId: string) => {
    const alvo = pontos.find((ponto) => ponto.id === pontoId);
    if (!alvo) return [];

    return pontos.filter(
      (ponto) => ponto.id === pontoId || mesmoLocalFisico(alvo, ponto),
    );
  };

  const aoClicarMarcador = (evento: MouseEvent<HTMLButtonElement>, pontoId: string) => {
    evento.stopPropagation();
    if (arrastouRecenteRef.current) return;

    setMenuSobreposto(null);

    const sobrepostos = pontosSobrepostos(pontoId);
    if (sobrepostos.length > 1) {
      setMenuSobreposto(sobrepostos);
      return;
    }

    selecionarPonto(pontoId, { destacar: true, resetFormulario: false });
  };

  const atualizarPosicaoPonto = (pontoId: string, xPercent: number, yPercent: number) => {
    setPontos((estadoAtual) =>
      estadoAtual.map((ponto) =>
        ponto.id === pontoId
          ? { ...ponto, xPercent: limitarPercentual(xPercent), yPercent: limitarPercentual(yPercent) }
          : ponto,
      ),
    );
  };

  const iniciarArrastarMarcador = (evento: PointerEvent<HTMLButtonElement>, pontoId: string) => {
    if (!MODO_EDICAO) return;

    evento.stopPropagation();
    evento.preventDefault();
    evento.currentTarget.setPointerCapture(evento.pointerId);
    setArrastandoId(pontoId);
    setMenuSobreposto(null);
    setPontoSelecionadoId(pontoId);
    setNovoPonto(null);
    setIndiceEdicaoSetor(null);
    const ponto = pontos.find((item) => item.id === pontoId);
    if (ponto) {
      setAndarSelecionado(obterAndar(ponto));
      if (obterAndar(ponto) === "ambas") {
        setSetorAmbasBaixo(ponto.setorBaixo ?? "");
        setSetorAmbasCima(ponto.setorCima ?? "");
      } else if (ponto.setores[0]) {
        setSetorCatalogoSelecionado(ponto.setores[0]);
        setNovoSetor(ponto.setores[0]);
      }
    }
  };

  const moverArrastarMarcador = (evento: PointerEvent<HTMLDivElement>) => {
    if (!arrastandoId || !mapaRef.current) return;

    arrastouRecenteRef.current = true;

    const alvo = mapaRef.current.getBoundingClientRect();
    const xPercent = ((evento.clientX - alvo.left) / alvo.width) * 100;
    const yPercent = ((evento.clientY - alvo.top) / alvo.height) * 100;
    atualizarPosicaoPonto(arrastandoId, xPercent, yPercent);
  };

  const finalizarArrastarMarcador = () => {
    if (arrastouRecenteRef.current) {
      window.setTimeout(() => {
        arrastouRecenteRef.current = false;
      }, 0);
    }
    setArrastandoId(null);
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
      andar: andarSelecionado,
    };

    setPontos((estadoAtual) => [...estadoAtual, pontoCriado]);
    setPontoSelecionadoId(novoId);
    setNovoPonto(null);
    setNovoSetor("");
    setSetorCatalogoSelecionado(null);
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
                <span className={`h-2 w-2 rounded-full ${MODO_EDICAO ? "bg-amber-500" : "bg-emerald-500"}`} />
                {MODO_EDICAO
                  ? "Modo edição: clique no mapa para marcar"
                  : "Modo consulta: busque e veja os setores no mapa"}
              </div>
              <div>
                <h1 className="text-balance text-3xl font-semibold tracking-tight md:text-4xl">
                  Mapa de setores
                </h1>
                <p className="mt-2 max-w-2xl text-pretty text-sm leading-6 text-zinc-600 md:text-base">
                  {MODO_EDICAO
                    ? "Monte o mapa no seu PC, exporte o arquivo pontos.json, coloque em data/pontos.json e faça o deploy. Todos verão os mesmos locais — sem banco de dados."
                    : "Busque setores, veja os locais no mapa e consulte os detalhes de cada ponto."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:justify-end">
              {MODO_EDICAO && (
              <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs text-zinc-700 shadow-sm">
                Posicionados:{" "}
                <span className="font-semibold text-zinc-900">
                  {totalPosicionados}/{listaSetores.length}
                </span>
              </span>
              )}
              <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs text-zinc-700 shadow-sm">
                Pontos: <span className="font-semibold text-zinc-900">{pontos.length}</span>
              </span>
              <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs text-zinc-700 shadow-sm">
                Selecionado:{" "}
                <span className="font-semibold text-zinc-900">
                  {pontoSelecionado ? "sim" : "não"}
                </span>
              </span>
              {MODO_EDICAO && rascunhoSalvo && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 shadow-sm">
                  Rascunho salvo
                </span>
              )}
            </div>
          </div>
        </header>

        <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
          <div
            ref={mapaRef}
            id="mapa-setores"
            className={`group relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-950 shadow-sm ring-1 ring-black/5 ${MODO_EDICAO ? "cursor-crosshair" : "cursor-default"}`}
            onClick={aoClicarMapa}
            onPointerMove={moverArrastarMarcador}
            onPointerUp={finalizarArrastarMarcador}
            onPointerCancel={finalizarArrastarMarcador}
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

            {dicaVisivel && (
              <div
                className="absolute left-4 top-4 z-10 max-w-[min(520px,calc(100%-2rem))] rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs text-white shadow-sm backdrop-blur md:left-5 md:top-5 md:text-sm"
                onClick={(evento) => evento.stopPropagation()}
              >
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">Dica</div>
                    <div className="mt-1 text-white/85">
                      {MODO_EDICAO
                        ? "Selecione um setor na lista, clique no mapa e salve. Use o × para fechar esta dica."
                        : "Clique em um marcador ou use a busca para localizar um setor no mapa."}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={fecharDica}
                    aria-label="Fechar dica"
                    className="shrink-0 rounded-md p-1 text-white/70 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    <span className="block text-base leading-none" aria-hidden="true">
                      ×
                    </span>
                  </button>
                </div>
              </div>
            )}

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/25" />

            <div
              className="pointer-events-auto absolute bottom-4 left-4 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-black/40 p-2 text-xs text-white shadow-sm backdrop-blur md:bottom-5 md:left-5"
              onClick={(evento) => evento.stopPropagation()}
            >
              <span className="px-1 font-medium">Ver:</span>
              {(["todos", "baixo", "cima", "ambas"] as const).map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  onClick={() => setFiltroAndar(opcao)}
                  className={`pointer-events-auto rounded-lg px-2.5 py-1 font-medium transition ${
                    filtroAndar === opcao ? "bg-white text-zinc-900" : "text-white/85 hover:bg-white/10"
                  }`}
                >
                  {opcao === "todos" ? "Todos" : rotuloAndar(opcao)}
                </button>
              ))}
              <span className="hidden h-4 w-px bg-white/20 sm:block" aria-hidden="true" />
              <span className="flex flex-wrap items-center gap-2 px-1 text-white/90 sm:gap-3">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                  Em baixo
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                  Em cima
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  Em ambas
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
                  Selecionado
                </span>
              </span>
            </div>

            {marcadoresMapa.map((marcador) => {
              const ponto = pontos.find((item) => item.id === marcador.pontoId);
              if (!ponto) return null;

              const selecionado = pontoSelecionadoId === marcador.pontoId;
              const offset = calcularDeslocamentoMarcador(ponto, pontosVisiveis, offsetsVisuais);
              const labelAndar =
                marcador.andarVisual === "ambas"
                  ? "2 setores"
                  : marcador.andarVisual === "cima"
                    ? "Em cima"
                    : "Em baixo";

              return (
                <div
                  key={marcador.chave}
                  className={`absolute ${zIndexMarcador(marcador.andarVisual)}`}
                  style={{
                    left: `${marcador.xPercent}%`,
                    top: `${marcador.yPercent}%`,
                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y + marcador.offsetExtraY}px))`,
                  }}
                >
                  <button
                    type="button"
                    onClick={(evento) => aoClicarMarcador(evento, marcador.pontoId)}
                    onPointerDown={(evento) => iniciarArrastarMarcador(evento, marcador.pontoId)}
                    aria-pressed={selecionado}
                    aria-label={`${marcador.rotulo} — ${labelAndar}`}
                    className={`relative rounded-full border shadow-[0_10px_30px_rgba(0,0,0,0.25)] outline-none ring-white/40 transition focus-visible:ring-4 ${MODO_EDICAO ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"} ${classeMarcadorMapa(
                      marcador.andarVisual,
                      selecionado,
                    )} ${destaqueMapa && selecionado ? "animate-pulse" : ""} ${arrastandoId === marcador.pontoId ? "scale-125" : ""}`}
                    title={`${marcador.rotulo} (${labelAndar})`}
                  />
                </div>
              );
            })}

            {menuSobreposto && (
              <div
                className="absolute left-1/2 top-1/2 z-40 w-[min(320px,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-zinc-200 bg-white p-3 shadow-xl"
                onClick={(evento) => evento.stopPropagation()}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-zinc-900">Pontos no mesmo local</p>
                  <button
                    type="button"
                    onClick={() => setMenuSobreposto(null)}
                    className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                    aria-label="Fechar"
                  >
                    ×
                  </button>
                </div>
                <ul className="max-h-48 space-y-1 overflow-auto">
                  {menuSobreposto.map((ponto) => (
                    <li key={ponto.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuSobreposto(null);
                          selecionarPonto(ponto.id, { destacar: true, resetFormulario: false });
                          mapaRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                        }}
                        className="w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-zinc-50"
                      >
                        <div className="font-medium text-zinc-900">{textoDoPonto(ponto) || "Sem nome"}</div>
                        <div className="mt-0.5 text-xs text-zinc-500">{rotuloAndar(obterAndar(ponto))}</div>
                        {ponto.setores.length > 1 && (
                          <div className="mt-0.5 text-xs text-zinc-500">
                            +{ponto.setores.length - 1} setor(es) neste ponto
                          </div>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
                {MODO_EDICAO && (
                  <p className="mt-2 text-xs text-zinc-500">Arraste um marcador para ajustar a posição.</p>
                )}
              </div>
            )}

            {andarSelecionado === "ambas" && novoPonto && (
              <span
                className="absolute z-[35] h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-zinc-950 bg-amber-400 shadow-[0_10px_30px_rgba(0,0,0,0.25)] ring-4 ring-amber-200/80"
                style={{ left: `${novoPonto.xPercent}%`, top: `${novoPonto.yPercent}%` }}
                aria-hidden="true"
              />
            )}

            {novoPonto && andarSelecionado !== "ambas" && (
              <span
                className={`absolute z-30 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-zinc-950 shadow-[0_10px_30px_rgba(0,0,0,0.25)] ring-4 ${
                  andarSelecionado === "cima"
                    ? "bg-blue-500 ring-blue-200/80"
                    : "bg-red-600 ring-red-200/80"
                }`}
                style={{ left: `${novoPonto.xPercent}%`, top: `${novoPonto.yPercent}%` }}
                aria-hidden="true"
              />
            )}
          </div>

          <aside className="space-y-5 rounded-2xl border border-zinc-200/80 bg-white/80 p-5 shadow-sm ring-1 ring-black/5 backdrop-blur lg:sticky lg:top-8 lg:max-h-[calc(100vh-4rem)] lg:overflow-auto">
            {MODO_EDICAO && (
            <div className="space-y-3">
              <div>
                <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">Posicionar</div>
                <p className="mt-1 text-sm font-semibold text-zinc-900">
                  Escolha em baixo, em cima ou em ambas antes de clicar no mapa.
                </p>
              </div>
              {MODO_EDICAO && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => definirAndarParaNovo("baixo")}
                    className={`${classeBotaoAndar("baixo", andarSelecionado === "baixo")} w-full`}
                  >
                    <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-red-500" />
                    Em baixo
                  </button>
                  <button
                    type="button"
                    onClick={() => definirAndarParaNovo("cima")}
                    className={`${classeBotaoAndar("cima", andarSelecionado === "cima")} w-full`}
                  >
                    <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-blue-500" />
                    Em cima
                  </button>
                  <button
                    type="button"
                    onClick={() => definirAndarParaNovo("ambas")}
                    className={`${classeBotaoAndar("ambas", andarSelecionado === "ambas")} w-full`}
                  >
                    <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-amber-400" />
                    Em ambas — 2 setores
                  </button>
                </div>
              )}
              {MODO_EDICAO && andarSelecionado === "ambas" && (
                <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3">
                  <p className="text-xs text-amber-950">
                    Preencha os setores, clique no mapa e salve. Após salvar, limpa sozinho para o
                    próximo ponto. Use <strong>Desselecionar</strong> para cancelar antes de salvar.
                  </p>
                  <div className="space-y-2">
                    <label htmlFor="setor-ambas-baixo" className="text-xs font-medium text-zinc-700">
                      Setor em baixo
                    </label>
                    <input
                      id="setor-ambas-baixo"
                      list="lista-setores-baixo"
                      value={setorAmbasBaixo}
                      onChange={(evento) => setSetorAmbasBaixo(evento.target.value)}
                      onInput={(evento) => setSetorAmbasBaixo(evento.currentTarget.value)}
                      className={inputBaseClassName}
                      placeholder="Buscar ou escolher setor..."
                      autoComplete="off"
                    />
                    <datalist id="lista-setores-baixo">
                      {opcoesAmbasBaixo.map((setor) => (
                        <option key={`baixo-${setor}`} value={setor} />
                      ))}
                    </datalist>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="setor-ambas-cima" className="text-xs font-medium text-zinc-700">
                      Setor em cima
                    </label>
                    <input
                      id="setor-ambas-cima"
                      list="lista-setores-cima"
                      value={setorAmbasCima}
                      onChange={(evento) => setSetorAmbasCima(evento.target.value)}
                      onInput={(evento) => setSetorAmbasCima(evento.currentTarget.value)}
                      className={inputBaseClassName}
                      placeholder="Buscar ou escolher setor..."
                      autoComplete="off"
                    />
                    <datalist id="lista-setores-cima">
                      {opcoesAmbasCima.map((setor) => (
                        <option key={`cima-${setor}`} value={setor} />
                      ))}
                    </datalist>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={salvarAmbasAtual}
                      disabled={!podeSalvarAmbas}
                      className="flex-1 rounded-xl border border-amber-400 bg-amber-400 px-3 py-2.5 text-sm font-semibold text-amber-950 shadow-sm transition hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/30 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-400"
                    >
                      Salvar 2 setores
                    </button>
                    {temSelecaoAtiva && (
                      <button
                        type="button"
                        onClick={() => desselecionarPonto({ limparAmbas: true })}
                        className="rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-zinc-500/20 sm:shrink-0"
                      >
                        Desselecionar
                      </button>
                    )}
                  </div>
                  {!novoPonto && !pontoSelecionado && setoresAmbasProntos && (
                    <p className="text-xs text-amber-900">Clique no mapa para escolher a posição.</p>
                  )}
                  {setoresAmbasProntos && (novoPonto || pontoSelecionado) && (
                    <p className="text-xs font-semibold text-amber-900">
                      Pronto — clique em Salvar ou no mapa para confirmar.
                    </p>
                  )}
                </div>
              )}
              {MODO_EDICAO && temSelecaoAtiva && andarSelecionado !== "ambas" && (
                <button
                  type="button"
                  onClick={() => desselecionarPonto()}
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-zinc-500/20"
                >
                  Desselecionar
                </button>
              )}
              {MODO_EDICAO && andarSelecionado !== "ambas" && (
                <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 px-3 py-2 text-xs text-zinc-700">
                  Andar ativo: <span className="font-semibold text-zinc-900">{rotuloAndar(andarSelecionado)}</span>
                  {setorCatalogoSelecionado && (
                    <span>
                      {" "}
                      · Setor: <span className="font-semibold text-zinc-900">{setorCatalogoSelecionado}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
            )}

            {MODO_EDICAO && (
            <div className="space-y-3 border-t border-zinc-200/80 pt-5">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">Organograma</div>
                  <label htmlFor="busca-catalogo" className="text-sm font-semibold text-zinc-900">
                    Todos os setores
                  </label>
                </div>
                <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs text-zinc-700">
                  {totalPosicionados}/{listaSetores.length}
                </span>
              </div>
              <input
                id="busca-catalogo"
                value={buscaCatalogo}
                onChange={(evento) => setBuscaCatalogo(evento.target.value)}
                className={inputBaseClassName}
                placeholder="Filtrar setor..."
                autoComplete="off"
              />
              <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-600">
                <input
                  type="checkbox"
                  checked={apenasPendentes}
                  onChange={(evento) => setApenasPendentes(evento.target.checked)}
                  className="rounded border-zinc-300 text-blue-600 focus:ring-blue-500/30"
                />
                Mostrar só pendentes
              </label>
              {MODO_EDICAO && setorCatalogoSelecionado && andarSelecionado !== "ambas" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-950">
                  <span className="font-semibold">Próximo passo:</span> com{" "}
                  <span className="font-semibold">{rotuloAndar(andarSelecionado)}</span> ativo, clique no mapa
                  para posicionar <span className="font-semibold">{setorCatalogoSelecionado}</span>.
                </div>
              )}
              <ul className="max-h-72 space-y-1 overflow-auto rounded-xl border border-zinc-200 bg-white p-2 shadow-sm">
                {catalogoFiltrado.length === 0 && (
                  <li className="px-2 py-4 text-center text-sm text-zinc-500">Nenhum setor encontrado.</li>
                )}
                {catalogoFiltrado.map((setor) => {
                  const posicionado = setoresPosicionados.has(setor);
                  const selecionado = setorCatalogoSelecionado === setor;
                  const pontoDoSetor = posicionado
                    ? pontos.find((ponto) => setoresDoPonto(ponto).includes(setor))
                    : null;

                  return (
                    <li key={setor}>
                      <button
                        type="button"
                        onClick={() => selecionarSetorCatalogo(setor)}
                        className={`flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/30 ${
                          selecionado
                            ? "bg-violet-100 ring-1 ring-violet-400"
                            : posicionado
                              ? "hover:bg-emerald-50/80"
                              : "hover:bg-zinc-50"
                        }`}
                      >
                        <span
                          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                            posicionado ? "bg-emerald-500" : "bg-zinc-300"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium text-zinc-900">{setor}</span>
                          <span className="mt-0.5 block text-xs text-zinc-500">
                            {posicionado && pontoDoSetor
                              ? `No mapa — ${rotuloAndar(obterAndar(pontoDoSetor))}`
                              : "Pendente"}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
            )}

            <div className={`space-y-3 ${MODO_EDICAO ? "border-t border-zinc-200/80 pt-5" : ""}`}>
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
                    const selecionado =
                      pontoSelecionadoId === resultado.pontoId &&
                      setorCatalogoSelecionado === resultado.setor;

                    return (
                      <li key={`${resultado.pontoId}-${resultado.setor}-${indice}`}>
                        <button
                          type="button"
                          onClick={() => selecionarPontoNaLista(resultado.pontoId, resultado.setor)}
                          className={`w-full rounded-lg px-2 py-2 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/30 ${
                            selecionado
                              ? "bg-violet-100 ring-1 ring-violet-400 text-violet-950"
                              : "text-zinc-900 hover:bg-zinc-50"
                          }`}
                        >
                          <div className="font-medium">{resultado.setor}</div>
                          <div className="mt-0.5 text-xs text-zinc-500">
                            Local {indiceLocal} ·{" "}
                            {rotuloAndar(
                              obterAndar(pontos.find((p) => p.id === resultado.pontoId)!),
                            )}
                          </div>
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
                    {MODO_EDICAO
                      ? "Nenhum local cadastrado ainda. Clique no mapa para começar."
                      : "Nenhum local cadastrado no mapa."}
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
                    obterAndar(ponto) === "ambas"
                      ? `${ponto.setorBaixo ?? "?"} (baixo) · ${ponto.setorCima ?? "?"} (cima)`
                      : ponto.setores.length === 0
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
                            <div className="mt-1 truncate text-xs text-zinc-600">
                              {resumoSetores} · {rotuloAndar(obterAndar(ponto))}
                            </div>
                          </div>
                          <div className="shrink-0 rounded-full bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-800 ring-1 ring-zinc-200/80">
                            {setoresDoPonto(ponto).length}
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {MODO_EDICAO && andarSelecionado !== "ambas" && (
              <form onSubmit={adicionarSetor} className="space-y-3 border-t border-zinc-200/80 pt-5">
                <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 text-sm text-zinc-700">
                  {pontoSelecionado
                    ? indiceEdicaoSetor !== null
                      ? "Você está editando um setor. Ajuste o texto e salve, ou cancele."
                      : "Ponto selecionado: adicione mais setores nesta localização."
                    : novoPonto
                      ? setorCatalogoSelecionado
                        ? "Ponto marcado: confirme com Salvar setor."
                        : "Novo ponto marcado: digite o setor para salvar."
                      : setorCatalogoSelecionado
                        ? "Escolha o andar (baixo, cima ou ambas), selecione o setor e clique no mapa."
                        : "Selecione o andar, escolha um setor e clique no mapa. Arraste marcadores para ajustar."}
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
            )}

            {MODO_EDICAO && (
              <>
                <button
                  type="button"
                  onClick={exportarPontos}
                  className="w-full rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900 shadow-sm transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20"
                >
                  Exportar pontos.json (para publicar)
                </button>
                <p className="text-xs leading-5 text-zinc-500">
                  Substitua o arquivo <code className="rounded bg-zinc-100 px-1">data/pontos.json</code> pelo
                  exportado, faça commit e deploy na Vercel.
                </p>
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
              </>
            )}

            {pontoSelecionado && (
              <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">Detalhes</div>
                    <h2 className="text-sm font-semibold text-zinc-900">Setores neste ponto</h2>
                  </div>
                  {MODO_EDICAO && (
                    <button
                      type="button"
                      onClick={removerPontoSelecionado}
                      className="shrink-0 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 shadow-sm transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-500/20"
                    >
                      Excluir local
                    </button>
                  )}
                </div>

                <div className="mt-3 space-y-2">
                  <div className="text-xs font-medium text-zinc-600">Andar deste ponto</div>
                  {MODO_EDICAO ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => definirAndarDoPontoSelecionado("baixo")}
                        className={`${classeBotaoAndar("baixo", obterAndar(pontoSelecionado) === "baixo", "pequeno")} w-full`}
                      >
                        <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-red-500" />
                        Em baixo
                      </button>
                      <button
                        type="button"
                        onClick={() => definirAndarDoPontoSelecionado("cima")}
                        className={`${classeBotaoAndar("cima", obterAndar(pontoSelecionado) === "cima", "pequeno")} w-full`}
                      >
                        <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-blue-500" />
                        Em cima
                      </button>
                      <button
                        type="button"
                        onClick={() => definirAndarDoPontoSelecionado("ambas")}
                        className={`${classeBotaoAndar("ambas", obterAndar(pontoSelecionado) === "ambas", "pequeno")} w-full`}
                      >
                        <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-amber-400" />
                        Em ambas — 2 setores
                      </button>
                    </div>
                  ) : (
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        obterAndar(pontoSelecionado) === "cima"
                          ? "bg-blue-50 text-blue-900 ring-1 ring-blue-200"
                          : obterAndar(pontoSelecionado) === "ambas"
                            ? "bg-amber-50 text-amber-950 ring-1 ring-amber-200"
                            : "bg-red-50 text-red-900 ring-1 ring-red-200"
                      }`}
                    >
                      {rotuloAndar(obterAndar(pontoSelecionado))}
                    </span>
                  )}
                </div>

                {obterAndar(pontoSelecionado) === "ambas" ? (
                  <ul className="mt-4 space-y-2 text-sm">
                    <li className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-3 shadow-sm">
                      <div className="text-xs font-medium text-zinc-500">Em baixo</div>
                      <div className="mt-1 font-semibold text-zinc-900">{pontoSelecionado.setorBaixo}</div>
                    </li>
                    <li className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-3 shadow-sm">
                      <div className="text-xs font-medium text-zinc-500">Em cima</div>
                      <div className="mt-1 font-semibold text-zinc-900">{pontoSelecionado.setorCima}</div>
                    </li>
                  </ul>
                ) : pontoSelecionado.setores.length === 0 ? (
                  <p className="mt-3 rounded-xl border border-dashed border-zinc-200 bg-zinc-50 px-3 py-3 text-sm text-zinc-600">
                    {MODO_EDICAO
                      ? "Nenhum setor cadastrado ainda. Use o campo acima para adicionar."
                      : "Nenhum setor cadastrado neste ponto."}
                  </p>
                ) : (
                  <ul className="mt-4 space-y-2 text-sm">
                    {pontoSelecionado.setores.map((setor, indice) => (
                      <li
                        key={`${pontoSelecionado.id}-${indice}`}
                        className={`rounded-xl border px-3 py-3 shadow-sm ${
                          MODO_EDICAO && indiceEdicaoSetor === indice
                            ? "border-amber-300 bg-amber-50/70"
                            : "border-zinc-200 bg-white"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="break-words font-semibold text-zinc-900">{setor}</div>
                          </div>
                          {MODO_EDICAO && (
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
                          )}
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
