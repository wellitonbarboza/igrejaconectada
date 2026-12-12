import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Printer, Download, Loader2, Search, History, RotateCcw, AlertTriangle } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/context/AuthContext.jsx';
import { useChurch } from '@/context/ChurchContext.jsx';
import usePermissions from '@/hooks/usePermissions';
import { isArchivedMember } from '@/utils/memberStatus';
import { baixarPdf, imprimirElemento, nomeArquivoSeguro } from '@/utils/exportar';
import { MODELOS, LARGURA, ALTURA, FONTES_CERTIFICADO_URL, dataExtenso } from '@/components/certificados/modelos.jsx';

// ---------------------------------------------------------------------------
// Configuração dos tipos
// ---------------------------------------------------------------------------
const TIPOS = {
  ordenacao: {
    titulo: 'Ordenação / Consagração de obreiro',
    curto: 'Ordenação',
    desc: 'Obreiros com cargo no cadastro',
    pessoa: 'Obreiro',
    filtro: (m) => Boolean(m.obreiro),
    campos: [
      { k: 'nome', rotulo: 'Nome' },
      { k: 'cargo', rotulo: 'Cargo / função' },
      { k: 'data', rotulo: 'Data da consagração', tipo: 'date' },
      { k: 'secretario', rotulo: 'Secretário(a) (opcional)' },
      { k: 'emissao', rotulo: 'Local e data de emissão' },
    ],
    obrigatorios: ['nome', 'cargo', 'data'],
  },
  apresentacao: {
    titulo: 'Apresentação de criança',
    curto: 'Apresentação',
    desc: 'Cadastros do tipo criança',
    pessoa: 'Criança',
    filtro: (m) => (m.tipo || '').toLowerCase() === 'crianca',
    campos: [
      { k: 'nome', rotulo: 'Nome da criança' },
      { k: 'nascimento', rotulo: 'Data de nascimento', tipo: 'date' },
      { k: 'pais', rotulo: 'Pais' },
      { k: 'data', rotulo: 'Data da apresentação', tipo: 'date' },
    ],
    obrigatorios: ['nome', 'nascimento', 'pais', 'data'],
  },
  batismo: {
    titulo: 'Batismo nas águas',
    curto: 'Batismo',
    desc: 'Membros com data de batismo',
    pessoa: 'Membro batizado',
    filtro: (m) => Boolean(m.data_batismo),
    campos: [
      { k: 'nome', rotulo: 'Nome' },
      { k: 'data', rotulo: 'Data do batismo', tipo: 'date' },
      { k: 'local', rotulo: 'Local do batismo (opcional)' },
      { k: 'emissao', rotulo: 'Local e data de emissão' },
    ],
    obrigatorios: ['nome', 'data'],
  },
};

const CARGOS = {
  cooperador: ['Cooperador', 'Cooperadora'],
  diacono: ['Diácono', 'Diaconisa'],
  presbitero: ['Presbítero', 'Presbítera'],
  evangelista: ['Evangelista', 'Evangelista'],
  pastor: ['Pastor', 'Pastora'],
  missionario: ['Missionário', 'Missionária'],
  missionaria: ['Missionária', 'Missionária'],
};

const BADGE = {
  ordenacao: 'bg-violet-100 text-violet-800',
  apresentacao: 'bg-sky-100 text-sky-800',
  batismo: 'bg-green-100 text-green-800',
};

const hojeIso = () => new Date().toISOString().slice(0, 10);
const ehFeminino = (m) => (m?.sexo || '').toLowerCase().startsWith('f');
const limpar = (t) => String(t || '').trim();

/** Campos iniciais do certificado a partir do cadastro. */
function camposDoCadastro(tipo, m, cidade) {
  const feminino = ehFeminino(m);
  const emissao = `${cidade ? `${cidade}, ` : ''}${dataExtenso(hojeIso())}`;
  if (tipo === 'ordenacao') {
    const chave = limpar(m?.cargo_obreiro).toLowerCase();
    const cargo = CARGOS[chave] ? CARGOS[chave][feminino ? 1 : 0] : limpar(m?.cargo_obreiro);
    return { nome: limpar(m?.nome_completo), cargo, data: m?.data_obreiro || '', secretario: '', emissao, feminino };
  }
  if (tipo === 'apresentacao') {
    const pais = [limpar(m?.pai), limpar(m?.mae)].filter(Boolean).join(' e ');
    return { nome: limpar(m?.nome_completo), nascimento: m?.data_nascimento || '', pais, data: hojeIso(), feminino };
  }
  return { nome: limpar(m?.nome_completo), data: m?.data_batismo || '', local: limpar(m?.local_batismo), emissao, feminino };
}

/** Carrega as fontes dos certificados só nesta tela. */
function useFontesCertificado() {
  useEffect(() => {
    if (document.querySelector('link[data-fontes-certificado]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONTES_CERTIFICADO_URL;
    link.dataset.fontesCertificado = '1';
    document.head.appendChild(link);
  }, []);
}

/** Prévia que encolhe o certificado para a largura disponível. */
function Previa({ children }) {
  const caixaRef = useRef(null);
  const [escala, setEscala] = useState(0.5);
  useLayoutEffect(() => {
    const el = caixaRef.current;
    if (!el) return undefined;
    const medir = () => setEscala(Math.min(1, el.clientWidth / LARGURA));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={caixaRef} className="w-full">
      <div className="mx-auto overflow-hidden shadow-xl rounded-sm" style={{ width: LARGURA * escala, height: ALTURA * escala }}>
        <div style={{ width: LARGURA, height: ALTURA, transform: `scale(${escala})`, transformOrigin: '0 0' }}>{children}</div>
      </div>
    </div>
  );
}

export default function Certificados() {
  useFontesCertificado();
  const { user } = useAuth();
  const { config, igrejaAtiva } = useChurch();
  const perms = usePermissions('Certificados');
  const podeEmitir = perms.canCreate || perms.canEdit;
  const queryClient = useQueryClient();

  const [aba, setAba] = useState('emitir');
  const [tipo, setTipo] = useState('ordenacao');
  const [busca, setBusca] = useState('');
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const [membroId, setMembroId] = useState(null);
  const [campos, setCampos] = useState(null);
  const [acao, setAcao] = useState(null); // 'imprimir' | 'pdf'
  const [filtroHistorico, setFiltroHistorico] = useState('todos');
  const exportRef = useRef(null);

  const { data: membrosTodos = [] } = useQuery({
    queryKey: ['membros'],
    queryFn: () => base44.entities.Membro.list('nome_completo'),
    initialData: [],
  });
  const membros = useMemo(() => (membrosTodos || []).filter((m) => !isArchivedMember(m)), [membrosTodos]);

  const { data: historico = [], isError: historicoIndisponivel } = useQuery({
    queryKey: ['certificados_emitidos'],
    queryFn: () => base44.entities.CertificadoEmitido.list('-emitido_em'),
    retry: false,
  });

  const registrar = useMutation({
    mutationFn: (payload) => base44.entities.CertificadoEmitido.create(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['certificados_emitidos'] }),
  });

  const def = TIPOS[tipo];
  const igrejaNome = limpar(config?.nome_igreja) || limpar(igrejaAtiva?.nome) || 'Igreja';
  const cidade = limpar(config?.cidade);
  const cidadeIgreja = [cidade, limpar(config?.estado)].filter(Boolean).join(' – ');
  const pastorNome = limpar(config?.pastor_presidente);

  const candidatos = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return membros
      .filter((m) => mostrarTodos || def.filtro(m))
      .filter((m) => !termo || (m.nome_completo || '').toLowerCase().includes(termo) || String(m.matricula || '').includes(termo))
      .slice(0, termo ? 30 : 12);
  }, [membros, def, busca, mostrarTodos]);

  const totalTipo = useMemo(() => membros.filter(def.filtro).length, [membros, def]);
  const membroSelecionado = membros.find((m) => m.id === membroId) || null;

  const escolherTipo = (t) => {
    setTipo(t);
    setMembroId(null);
    setCampos(null);
    setBusca('');
  };

  const escolherMembro = (m) => {
    setMembroId(m.id);
    setCampos(camposDoCadastro(tipo, m, cidade));
  };

  const mudar = (k, v) => setCampos((c) => ({ ...(c || {}), [k]: v }));

  const dadosCertificado = {
    ...(campos || camposDoCadastro(tipo, null, cidade)),
    igreja: igrejaNome,
    cidadeIgreja,
    cidade,
    pastor: pastorNome ? `Pr. ${pastorNome.replace(/^pr\.?\s+/i, '')}` : 'Pastor Presidente',
    logoUrl: config?.logo_url || '',
    assinaturaUrl: config?.assinatura_url || '',
  };
  const Modelo = MODELOS[tipo];
  const faltando = campos ? def.campos.filter((c) => def.obrigatorios.includes(c.k) && !limpar(campos[c.k])).map((c) => c.rotulo) : [];

  const exportar = async (qual) => {
    if (!campos || !exportRef.current) return;
    if (faltando.length && !window.confirm(`Ainda falta: ${faltando.join(', ')}.\n\nEmitir mesmo assim (sai com linha em branco)?`)) return;
    setAcao(qual);
    try {
      // Registra no histórico (se a tabela ainda não existir, emite mesmo assim).
      try {
        await registrar.mutateAsync({
          igreja_id: igrejaAtiva?.id || membroSelecionado?.igreja_id || null,
          tipo,
          membro_id: membroSelecionado?.id || null,
          membro_nome: campos.nome || membroSelecionado?.nome_completo || '',
          dados: campos,
          emitido_em: new Date().toISOString(),
          emitido_por: user?.full_name || user?.email || 'Sistema',
        });
      } catch (err) {
        console.warn('Histórico de certificados indisponível:', err);
      }
      await document.fonts?.ready;
      const nome = nomeArquivoSeguro(`certificado-${def.curto}-${campos.nome || 'membro'}`);
      const opcoes = { orientacao: 'paisagem', margemMm: 6, umaPagina: true, titulo: `Certificado de ${def.curto}` };
      if (qual === 'imprimir') {
        await imprimirElemento(exportRef.current, {
          ...opcoes,
          nomeArquivo: nome,
          cssExtra: '.cert-export{width:auto!important;height:auto!important}.cert-pagina{zoom:.93;margin:0 auto}',
        });
      } else {
        await baixarPdf(exportRef.current, nome, opcoes);
      }
    } catch (err) {
      console.error('Falha ao exportar certificado:', err);
      window.alert(`Não foi possível gerar o certificado.\n\nDetalhe: ${err?.message || err}`);
    } finally {
      setAcao(null);
    }
  };

  const reemitir = (h) => {
    setTipo(h.tipo);
    setMembroId(h.membro_id || null);
    setCampos({ ...(h.dados || {}) });
    setAba('emitir');
  };

  const historicoFiltrado = (historico || []).filter(
    (h) => (filtroHistorico === 'todos' || h.tipo === filtroHistorico) && (!igrejaAtiva || !h.igreja_id || h.igreja_id === igrejaAtiva.id)
  );

  return (
    <div className="p-4 md:p-8 min-h-screen">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
              <Award className="w-8 h-8 text-violet-600" />
              Certificados
            </h1>
            <p className="text-slate-500 mt-1">
              Emita certificados de ordenação de obreiro, apresentação de criança e batismo com os dados do cadastro.
            </p>
          </div>
          <div role="tablist" aria-label="Seções" className="inline-flex bg-slate-200 rounded-lg p-1 gap-1 self-start">
            {[
              ['emitir', 'Emitir'],
              ['historico', 'Histórico'],
            ].map(([id, rotulo]) => (
              <button
                key={id}
                role="tab"
                aria-selected={aba === id}
                onClick={() => setAba(id)}
                className={`px-4 py-2 rounded-md text-sm font-semibold transition ${aba === id ? 'bg-white shadow text-slate-900' : 'text-slate-600'}`}
              >
                {rotulo}
              </button>
            ))}
          </div>
        </div>

        {aba === 'emitir' && (
          <div className="grid lg:grid-cols-[420px_minmax(0,1fr)] gap-6 items-start">
            <Card className="shadow-lg border-0">
              <CardContent className="p-5 space-y-5">
                <div className="space-y-2">
                  <p className="text-sm font-bold text-slate-600">1. Tipo de certificado</p>
                  <div className="grid gap-2">
                    {Object.entries(TIPOS).map(([id, t]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => escolherTipo(id)}
                        aria-pressed={tipo === id}
                        className={`text-left rounded-xl px-4 py-3 transition ${tipo === id ? 'border-2 border-violet-600 bg-violet-50' : 'border border-slate-200 bg-white hover:bg-slate-50'}`}
                      >
                        <span className="block font-semibold text-slate-900 text-sm">{t.titulo}</span>
                        <span className="block text-xs text-slate-500">{t.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="cert-busca" className="text-sm font-bold text-slate-600">
                    2. {def.pessoa} <span className="font-normal text-slate-500">({totalTipo} no cadastro)</span>
                  </Label>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input id="cert-busca" className="pl-9" placeholder="Buscar por nome ou matrícula" value={busca} onChange={(e) => setBusca(e.target.value)} />
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                    {candidatos.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => escolherMembro(m)}
                        className={`rounded-full px-3 py-1.5 text-xs border transition ${m.id === membroId ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'}`}
                      >
                        {m.nome_completo}
                      </button>
                    ))}
                    {candidatos.length === 0 && <p className="text-xs text-slate-500">Ninguém encontrado.</p>}
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-600">
                    <input type="checkbox" checked={mostrarTodos} onChange={(e) => setMostrarTodos(e.target.checked)} />
                    Buscar em todos os cadastros
                  </label>
                </div>

                {campos && (
                  <div className="space-y-3">
                    <p className="text-sm font-bold text-slate-600">
                      3. Conferir dados <span className="font-normal text-slate-500">— vêm do cadastro, pode ajustar</span>
                    </p>
                    {def.campos.map((c) => (
                      <div key={c.k} className="space-y-1">
                        <Label htmlFor={`cert-${c.k}`} className="text-xs">
                          {c.rotulo}
                        </Label>
                        <Input id={`cert-${c.k}`} type={c.tipo || 'text'} value={campos[c.k] || ''} onChange={(e) => mudar(c.k, e.target.value)} />
                      </div>
                    ))}
                    <div className="space-y-1">
                      <Label className="text-xs">Concordância do texto</Label>
                      <Select value={campos.feminino ? 'f' : 'm'} onValueChange={(v) => mudar('feminino', v === 'f')}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="m">Masculino (consagrado, batizado…)</SelectItem>
                          <SelectItem value="f">Feminino (consagrada, batizada…)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {faltando.length > 0 && (
                      <p className="text-xs text-amber-800 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2 flex gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        Falta: {faltando.join(', ')}. Preencha aqui ou no cadastro antes de emitir.
                      </p>
                    )}
                  </div>
                )}

                <div className="border-t pt-4 space-y-2">
                  <div className="flex gap-2">
                    <Button variant="outline" className="flex-1" disabled={!campos || !podeEmitir || !!acao} onClick={() => exportar('imprimir')}>
                      {acao === 'imprimir' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Printer className="w-4 h-4 mr-2" />}
                      Imprimir
                    </Button>
                    <Button className="flex-1 bg-gradient-to-r from-blue-500 to-purple-600 text-white" disabled={!campos || !podeEmitir || !!acao} onClick={() => exportar('pdf')}>
                      {acao === 'pdf' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
                      {acao === 'pdf' ? 'Gerando...' : 'Baixar PDF'}
                    </Button>
                  </div>
                  <p className="text-xs text-slate-500">
                    {!campos ? `Escolha ${def.pessoa.toLowerCase()} para preencher o certificado.` : 'Ao imprimir ou baixar, o certificado fica registrado no Histórico.'}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-lg border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex justify-between items-center">
                  Prévia — A4 paisagem <span className="text-xs font-normal text-slate-500">297 × 210 mm</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="bg-slate-100 rounded-b-xl p-4">
                <Previa>
                  <Modelo d={dadosCertificado} />
                </Previa>
              </CardContent>
            </Card>
          </div>
        )}

        {aba === 'historico' && (
          <Card className="shadow-lg border-0">
            <CardHeader className="flex flex-row items-center justify-between gap-3 flex-wrap">
              <CardTitle className="flex items-center gap-2">
                <History className="w-5 h-5 text-violet-600" /> Certificados emitidos
              </CardTitle>
              <Select value={filtroHistorico} onValueChange={setFiltroHistorico}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os tipos</SelectItem>
                  {Object.entries(TIPOS).map(([id, t]) => (
                    <SelectItem key={id} value={id}>
                      {t.curto}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent>
              {historicoIndisponivel ? (
                <p className="text-sm text-amber-800 bg-amber-50 border border-amber-300 rounded-lg p-3">
                  O histórico ainda não está ativo no banco de dados. Os certificados podem ser emitidos normalmente.
                </p>
              ) : historicoFiltrado.length === 0 ? (
                <p className="text-center text-slate-500 py-8">Nenhum certificado emitido ainda.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-slate-500 border-b">
                        <th className="p-2">Data</th>
                        <th className="p-2">Tipo</th>
                        <th className="p-2">Nome</th>
                        <th className="p-2">Emitido por</th>
                        <th className="p-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {historicoFiltrado.map((h) => (
                        <tr key={h.id} className="border-b last:border-0">
                          <td className="p-2 whitespace-nowrap">{new Date(h.emitido_em).toLocaleDateString('pt-BR')}</td>
                          <td className="p-2">
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${BADGE[h.tipo] || ''}`}>{TIPOS[h.tipo]?.curto || h.tipo}</span>
                          </td>
                          <td className="p-2">{h.membro_nome}</td>
                          <td className="p-2 text-slate-600">{h.emitido_por}</td>
                          <td className="p-2 text-right">
                            <Button size="sm" variant="outline" onClick={() => reemitir(h)}>
                              <RotateCcw className="w-3.5 h-3.5 mr-1" /> Reemitir
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Cópia em tamanho real, fora da tela, usada para imprimir e gerar o PDF */}
      <div aria-hidden="true" style={{ position: 'fixed', left: -20000, top: 0, pointerEvents: 'none' }}>
        <div ref={exportRef} className="cert-export" style={{ width: LARGURA, height: ALTURA }}>
          <Modelo d={dadosCertificado} />
        </div>
      </div>
    </div>
  );
}
