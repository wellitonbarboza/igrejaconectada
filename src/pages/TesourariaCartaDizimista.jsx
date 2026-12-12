import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { HeartHandshake, Printer, Download, Loader2, Search } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useChurch } from '@/context/ChurchContext.jsx';
import { baixarPdfPaginas, imprimirElemento, isMobile, nomeArquivoSeguro } from '@/utils/exportar';
import CartaDizimista, { CARTA_LARGURA, CARTA_ALTURA, FONTES_CARTA_URL } from '@/components/tesouraria/CartaDizimista.jsx';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const limpar = (t) => String(t || '').trim();
const hojeExtenso = () => {
  const d = new Date();
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
};

function useFontesCarta() {
  useEffect(() => {
    if (document.querySelector('link[data-fontes-carta]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONTES_CARTA_URL;
    link.dataset.fontesCarta = '1';
    document.head.appendChild(link);
  }, []);
}

function Previa({ children }) {
  const caixaRef = useRef(null);
  const [escala, setEscala] = useState(0.5);
  useLayoutEffect(() => {
    const el = caixaRef.current;
    if (!el) return undefined;
    const medir = () => setEscala(Math.min(0.75, el.clientWidth / CARTA_LARGURA));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={caixaRef} className="w-full">
      <div className="mx-auto overflow-hidden shadow-xl rounded-sm" style={{ width: CARTA_LARGURA * escala, height: CARTA_ALTURA * escala }}>
        <div style={{ width: CARTA_LARGURA, height: CARTA_ALTURA, transform: `scale(${escala})`, transformOrigin: '0 0' }}>{children}</div>
      </div>
    </div>
  );
}

export default function TesourariaCartaDizimista() {
  useFontesCarta();
  const { config, igrejaAtiva } = useChurch();
  const hoje = new Date();
  const [periodo, setPeriodo] = useState('mes'); // 'mes' | 'ano'
  const [ano, setAno] = useState(String(hoje.getFullYear()));
  const [mes, setMes] = useState(null); // 'AAAA-MM'
  const [busca, setBusca] = useState('');
  const [marcados, setMarcados] = useState({});
  const [focoId, setFocoId] = useState(null);
  const [acao, setAcao] = useState(null);
  const [progresso, setProgresso] = useState('');
  const exportRef = useRef(null);

  const { data: lancamentos = [] } = useQuery({
    queryKey: ['lancamentos', igrejaAtiva?.id],
    queryFn: () => base44.entities.LancamentoFinanceiro.list('-data_lancamento'),
    initialData: [],
  });
  const { data: membros = [] } = useQuery({
    queryKey: ['membros'],
    queryFn: () => base44.entities.Membro.list('nome_completo'),
    initialData: [],
  });
  const { data: congregacoes = [] } = useQuery({
    queryKey: ['congregacoes'],
    queryFn: () => base44.entities.Congregacao.list('nome'),
    initialData: [],
  });

  // Dízimos com membro vinculado, da igreja ativa
  const dizimos = useMemo(
    () =>
      (lancamentos || []).filter(
        (l) =>
          (l.tipo || '').toLowerCase() === 'dizimo' &&
          l.membro_id &&
          l.data_lancamento &&
          (!igrejaAtiva || !l.igreja_id || l.igreja_id === igrejaAtiva.id)
      ),
    [lancamentos, igrejaAtiva]
  );
  const semMembro = useMemo(
    () => (lancamentos || []).filter((l) => (l.tipo || '').toLowerCase() === 'dizimo' && !l.membro_id && (!igrejaAtiva || !l.igreja_id || l.igreja_id === igrejaAtiva.id)).length,
    [lancamentos, igrejaAtiva]
  );

  const anos = useMemo(() => {
    const s = new Set(dizimos.map((l) => l.data_lancamento.slice(0, 4)));
    s.add(String(hoje.getFullYear()));
    return [...s].sort((a, b) => b.localeCompare(a));
  }, [dizimos]); // eslint-disable-line react-hooks/exhaustive-deps

  const mesesDoAno = useMemo(() => {
    const cont = {};
    dizimos
      .filter((l) => l.data_lancamento.startsWith(ano))
      .forEach((l) => {
        const k = l.data_lancamento.slice(0, 7);
        cont[k] = cont[k] || new Set();
        cont[k].add(l.membro_id);
      });
    return Object.entries(cont)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([k, s]) => ({ k, rotulo: `${cap(MESES[Number(k.slice(5, 7)) - 1])} de ${k.slice(0, 4)}`, qtd: s.size }));
  }, [dizimos, ano]);

  // Mês padrão: o mais recente com lançamentos
  useEffect(() => {
    if (!mesesDoAno.length) return;
    if (!mes || !mesesDoAno.some((m) => m.k === mes)) setMes(mesesDoAno[0].k);
  }, [mesesDoAno]); // eslint-disable-line react-hooks/exhaustive-deps

  const congPorId = useMemo(() => Object.fromEntries((congregacoes || []).map((c) => [c.id, c])), [congregacoes]);
  const membroPorId = useMemo(() => Object.fromEntries((membros || []).map((m) => [m.id, m])), [membros]);

  const dizimistas = useMemo(() => {
    const doPeriodo = dizimos.filter((l) => (periodo === 'ano' ? l.data_lancamento.startsWith(ano) : mes && l.data_lancamento.startsWith(mes)));
    const porMembro = {};
    doPeriodo.forEach((l) => {
      const p = porMembro[l.membro_id] || { id: l.membro_id, meses: new Set(), lancamento: l };
      p.meses.add(l.data_lancamento.slice(0, 7));
      porMembro[l.membro_id] = p;
    });
    return Object.values(porMembro)
      .map((p) => {
        const m = membroPorId[p.id];
        const cong = congPorId[m?.congregacao_id] || congPorId[p.lancamento.congregacao_id] || null;
        const congNome = limpar(cong?.nome);
        return {
          id: p.id,
          nome: limpar(m?.nome_completo) || limpar(p.lancamento.membro_nome) || 'Dizimista',
          feminino: (m?.sexo || '').toLowerCase().startsWith('f'),
          meses: p.meses.size,
          congregacao: congNome ? (/^sede$/i.test(congNome) ? 'Sede' : `Congregação ${congNome}`) : '',
          responsavel: limpar(cong?.pastor_responsavel),
        };
      })
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [dizimos, periodo, ano, mes, membroPorId, congPorId]);

  // Ao trocar de período, seleciona todos de novo
  useEffect(() => {
    setMarcados(Object.fromEntries(dizimistas.map((p) => [p.id, true])));
    setFocoId(dizimistas[0]?.id || null);
  }, [periodo, ano, mes]); // eslint-disable-line react-hooks/exhaustive-deps

  const termo = busca.trim().toLowerCase();
  const visiveis = dizimistas.filter((p) => !termo || p.nome.toLowerCase().includes(termo));
  const selecionados = dizimistas.filter((p) => marcados[p.id]);
  const todos = dizimistas.length > 0 && selecionados.length === dizimistas.length;
  const foco = dizimistas.find((p) => p.id === focoId) || dizimistas[0] || null;

  const mesRotulo = mes ? `${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}` : '';
  const igrejaNome = limpar(config?.nome_igreja) || limpar(igrejaAtiva?.nome) || 'Igreja';
  const cidade = limpar(config?.cidade);
  const pastorNome = limpar(config?.pastor_presidente);

  const dadosCarta = (p) => ({
    nome: p?.nome || '______________________________',
    feminino: p?.feminino,
    periodoCurto: periodo === 'ano' ? `Ano de ${ano}` : cap(mesRotulo),
    periodoTexto: periodo === 'ano' ? `ao longo do ano de ${ano}` : `no mês de ${mesRotulo}`,
    dataCarta: `${cidade ? `${cidade}, ` : ''}${hojeExtenso()}`,
    igreja: igrejaNome,
    cidade,
    cidadeIgreja: [cidade, limpar(config?.estado)].filter(Boolean).join(' – '),
    pastor: pastorNome ? `Pr. ${pastorNome.replace(/^pr\.?\s+/i, '')}` : 'Pastor Presidente',
    responsavel: p?.responsavel || '',
    congregacao: p?.congregacao || '',
    logoUrl: config?.logo_url || '',
    assinaturaUrl: config?.assinatura_url || '',
  });

  const exportar = async (qual) => {
    if (!selecionados.length || !exportRef.current) return;
    setAcao(qual);
    try {
      await document.fonts?.ready;
      const nome = nomeArquivoSeguro(
        selecionados.length === 1
          ? `carta-dizimista-${selecionados[0].nome}`
          : `cartas-dizimistas-${periodo === 'ano' ? ano : mes}`
      );
      const paginas = [...exportRef.current.querySelectorAll('.carta-pagina')];
      if (qual === 'imprimir' && !isMobile()) {
        await imprimirElemento(exportRef.current, {
          titulo: 'Cartas aos dizimistas',
          orientacao: 'retrato',
          margemMm: 6,
          nomeArquivo: nome,
          cssExtra: '.cartas-export{width:auto!important}.carta-pagina{zoom:.93;margin:0 auto;break-after:page;page-break-after:always}',
        });
      } else {
        await baixarPdfPaginas(paginas, nome, {
          orientacao: 'retrato',
          margemMm: 6,
          titulo: 'Cartas aos dizimistas',
          aoProgresso: (i, t) => setProgresso(t > 1 ? `${i}/${t}` : ''),
        });
      }
    } catch (err) {
      console.error('Falha ao exportar cartas:', err);
      window.alert(`Não foi possível gerar as cartas.\n\nDetalhe: ${err?.message || err}`);
    } finally {
      setAcao(null);
      setProgresso('');
    }
  };

  return (
    <div className="p-4 md:p-8 min-h-screen">
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
            <HeartHandshake className="w-8 h-8 text-orange-500" />
            Carta ao dizimista
          </h1>
          <p className="text-slate-500 mt-1">Agradeça a quem teve dízimo lançado no período. A carta nunca mostra valores.</p>
        </div>

        <Card className="shadow-lg border-0">
          <CardContent className="p-5 flex flex-wrap items-end gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-slate-600">Período</p>
              <div role="group" aria-label="Período" className="inline-flex bg-slate-200 rounded-lg p-1 gap-1">
                {[
                  ['mes', 'Um mês'],
                  ['ano', 'Ano inteiro'],
                ].map(([id, r]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={periodo === id}
                    onClick={() => setPeriodo(id)}
                    className={`px-4 py-2 rounded-md text-sm font-semibold ${periodo === id ? 'bg-white shadow text-slate-900' : 'text-slate-600'}`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5 w-36">
              <p className="text-xs font-bold text-slate-600">Ano</p>
              <Select value={ano} onValueChange={setAno}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {anos.map((a) => (
                    <SelectItem key={a} value={a}>
                      {a}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {periodo === 'mes' && (
              <div className="space-y-1.5 w-64">
                <p className="text-xs font-bold text-slate-600">Mês</p>
                <Select value={mes || ''} onValueChange={setMes}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sem dízimos neste ano" />
                  </SelectTrigger>
                  <SelectContent>
                    {mesesDoAno.map((m) => (
                      <SelectItem key={m.k} value={m.k}>
                        {m.rotulo} ({m.qtd})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <p className="text-sm text-slate-600 md:ml-auto pb-2">
              <strong className="text-slate-900">{dizimistas.length}</strong> dizimistas no período
            </p>
          </CardContent>
        </Card>

        <div className="grid lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] gap-6 items-start">
          <Card className="shadow-lg border-0">
            <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base">Quem dizimou</CardTitle>
              <Button
                size="sm"
                variant="outline"
                disabled={!dizimistas.length}
                onClick={() => setMarcados(todos ? {} : Object.fromEntries(dizimistas.map((p) => [p.id, true])))}
              >
                {todos ? 'Limpar seleção' : `Selecionar todos (${dizimistas.length})`}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input className="pl-9" placeholder="Buscar por nome" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar dizimista" />
              </div>
              <div className="max-h-[520px] overflow-y-auto -mx-2">
                {visiveis.map((p) => (
                  <div key={p.id} className={`flex items-center gap-3 px-2 py-2.5 rounded-lg ${foco?.id === p.id ? 'bg-indigo-50' : ''}`}>
                    <input
                      type="checkbox"
                      className="w-[18px] h-[18px] accent-indigo-600"
                      checked={!!marcados[p.id]}
                      onChange={() => setMarcados((m) => ({ ...m, [p.id]: !m[p.id] }))}
                      aria-label={`Selecionar ${p.nome}`}
                    />
                    <button type="button" className="flex-1 text-left" onClick={() => setFocoId(p.id)}>
                      <span className="block text-sm font-semibold text-slate-900">{p.nome}</span>
                      <span className="block text-xs text-slate-500">
                        {p.congregacao || 'Sem congregação'} · {periodo === 'ano' ? `dízimo em ${p.meses} ${p.meses === 1 ? 'mês' : 'meses'}` : `dízimo em ${mesRotulo.split(' ')[0]}`}
                      </span>
                    </button>
                  </div>
                ))}
                {dizimistas.length === 0 && <p className="text-sm text-slate-500 px-2 py-6 text-center">Nenhum dízimo lançado com membro neste período.</p>}
              </div>
              {semMembro > 0 && (
                <p className="text-xs text-slate-500">
                  {semMembro} lançamento(s) de dízimo sem membro vinculado não aparecem (não há a quem endereçar). Vincule o membro em Lançamentos para incluí-los.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-lg border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex justify-between items-center gap-2">
                <span className="truncate">Prévia — {foco?.nome || 'selecione um dizimista'}</span>
                <span className="text-xs font-normal text-slate-500 shrink-0">A4 retrato</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-slate-100 rounded-xl p-4">
                <Previa>
                  <CartaDizimista d={dadosCarta(foco)} />
                </Previa>
              </div>
              {foco && !foco.responsavel && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2">
                  {foco.congregacao ? `${foco.congregacao} não tem obreiro responsável cadastrado` : 'Este dizimista não está ligado a uma congregação'} — a linha da assinatura sai
                  em branco para assinar à mão.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" className="flex-1 min-w-[140px]" disabled={!selecionados.length || !!acao} onClick={() => exportar('imprimir')}>
                  {acao === 'imprimir' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Printer className="w-4 h-4 mr-2" />}
                  Imprimir ({selecionados.length})
                </Button>
                <Button
                  className="flex-1 min-w-[180px] bg-gradient-to-r from-blue-500 to-purple-600 text-white"
                  disabled={!selecionados.length || !!acao}
                  onClick={() => exportar('pdf')}
                >
                  {acao === 'pdf' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
                  {acao === 'pdf' ? `Gerando ${progresso}...` : `Baixar PDF — ${selecionados.length} carta(s)`}
                </Button>
              </div>
              <p className="text-xs text-slate-500">Várias pessoas selecionadas saem num único PDF, uma carta por página.</p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Cartas em tamanho real, fora da tela, para imprimir/gerar PDF */}
      <div aria-hidden="true" style={{ position: 'fixed', left: -20000, top: 0, pointerEvents: 'none' }}>
        <div ref={exportRef} className="cartas-export" style={{ width: CARTA_LARGURA }}>
          {selecionados.map((p) => (
            <CartaDizimista key={p.id} d={dadosCarta(p)} />
          ))}
        </div>
      </div>
    </div>
  );
}
