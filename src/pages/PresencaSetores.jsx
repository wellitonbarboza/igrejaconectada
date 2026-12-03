import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, Plus, Users, Save, Trash2, FileText, CloudUpload, Cloud, CloudOff, Loader2, History } from 'lucide-react';
import AtaModal from '@/components/relatorios/AtaModal.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { format } from 'date-fns';
import { useAuth } from '@/context/AuthContext.jsx';
import { useChurch } from '@/context/ChurchContext.jsx';
import usePermissions from '@/hooks/usePermissions';
import { isArchivedMember } from '@/utils/memberStatus';

// ---------------------------------------------------------------------------
// Rascunho automático
// - Toda alteração grava na hora no aparelho (localStorage): não se perde nada
//   se o app fechar ou a internet cair.
// - Poucos segundos depois, o rascunho vai para o servidor (coluna
//   setor_reunioes.rascunho), visível em qualquer aparelho.
// - "Salvar presenças" grava em definitivo e limpa o rascunho.
// ---------------------------------------------------------------------------
const SEM_PRESENCAS = []; // referência estável (evita re-render em loop)
const RASCUNHO_ESPERA_MS = 3000; // após parar de digitar/marcar
const RASCUNHO_MAX_ESPERA_MS = 15000; // salva mesmo digitando sem parar
const chaveLocal = (reuniaoId) => `igrejaconectada:ata-rascunho:${reuniaoId}`;

const lerRascunhoLocal = (reuniaoId) => {
  try {
    const bruto = window.localStorage.getItem(chaveLocal(reuniaoId));
    return bruto ? JSON.parse(bruto) : null;
  } catch {
    return null;
  }
};
const gravarRascunhoLocal = (reuniaoId, dados) => {
  try {
    window.localStorage.setItem(chaveLocal(reuniaoId), JSON.stringify({ em: new Date().toISOString(), dados }));
  } catch {
    /* armazenamento cheio/bloqueado: segue só com o servidor */
  }
};
const apagarRascunhoLocal = (reuniaoId) => {
  try {
    window.localStorage.removeItem(chaveLocal(reuniaoId));
  } catch {
    /* ignore */
  }
};
const horaCurta = (iso) => (iso ? format(new Date(iso), 'HH:mm') : '');
const dataHora = (iso) => (iso ? format(new Date(iso), "dd/MM 'às' HH:mm") : '');
/** Presenças sem o id do banco (o rascunho guarda só o que o usuário marcou). */
const presencasParaRascunho = (map) =>
  Object.fromEntries(
    Object.entries(map || {}).map(([membroId, v]) => [
      membroId,
      { ...(v?.presente !== undefined ? { presente: v.presente } : {}), justificativa: v?.justificativa || '' },
    ])
  );

export default function PresencaSetores() {
  const { user } = useAuth();
  const { igrejaAtiva } = useChurch();
  const queryClient = useQueryClient();
  const perms = usePermissions('PresencaSetores');

  const [departamentoId, setDepartamentoId] = useState('');
  const [reuniaoId, setReuniaoId] = useState('');
  const [showNovaReuniao, setShowNovaReuniao] = useState(false);
  const [novaReuniao, setNovaReuniao] = useState({
    data_reuniao: format(new Date(), 'yyyy-MM-dd'),
    hora_inicio: '',
    tema: '',
  });
  const [observacoes, setObservacoes] = useState('');
  const [presencas, setPresencas] = useState({}); // { membroId: { presente, justificativa, id? } }
  const [ataAberta, setAtaAberta] = useState(false);
  const [ataExtras, setAtaExtras] = useState(null); // { local, secretario, pastor }

  // Rascunho
  const [versao, setVersao] = useState(0); // incrementa a cada alteração do usuário
  const [rascunho, setRascunho] = useState({ estado: 'ocioso', em: null }); // ocioso|pendente|salvando|salvo|local|erro
  const [rascunhoRestaurado, setRascunhoRestaurado] = useState(null); // { em, por, origem }
  const hidratadoRef = useRef(null); // reuniaoId já carregada na tela
  const versaoSalvaRef = useRef(0);
  const primeiraPendenteRef = useRef(null);
  const marcarAlteracao = useCallback(() => setVersao((v) => v + 1), []);

  const { data: departamentos = [] } = useQuery({
    queryKey: ['departamentos'],
    queryFn: () => base44.entities.Departamento.list('nome'),
    initialData: [],
  });

  const { data: membrosTodos = [] } = useQuery({
    queryKey: ['membros'],
    queryFn: () => base44.entities.Membro.list('nome_completo'),
    initialData: [],
  });

  // membros filtra fora arquivados (inativo/transferido) — mostrar arquivados só em ArquivoMorto
  const membros = React.useMemo(
    () => (membrosTodos || []).filter((m) => !isArchivedMember(m)),
    [membrosTodos]
  );

  const { data: reunioes = [] } = useQuery({
    queryKey: ['setor_reunioes', igrejaAtiva?.id],
    queryFn: () => base44.entities.SetorReuniao.list('-data_reuniao'),
    initialData: [],
  });

  const { data: presencasDb = SEM_PRESENCAS, isSuccess: presencasCarregadas } = useQuery({
    queryKey: ['setor_presencas', reuniaoId],
    queryFn: () => base44.entities.SetorPresenca.list(),
    enabled: !!reuniaoId,
  });

  const departamentosFiltrados = useMemo(
    () => (departamentos || []).filter((d) => !igrejaAtiva || !d.igreja_id || d.igreja_id === igrejaAtiva.id),
    [departamentos, igrejaAtiva]
  );

  const reuniaoAtual = useMemo(() => reunioes.find((r) => r.id === reuniaoId) || null, [reunioes, reuniaoId]);

  const reunioesDoDepartamento = useMemo(() => {
    if (!departamentoId) return [];
    return (reunioes || [])
      .filter((r) => r.departamento_id === departamentoId)
      .sort((a, b) => (b.data_reuniao || '').localeCompare(a.data_reuniao || ''));
  }, [reunioes, departamentoId]);

  const departamentoSelecionado = useMemo(
    () => (departamentos || []).find((d) => d.id === departamentoId),
    [departamentos, departamentoId]
  );
  const membrosDoDepartamento = useMemo(() => {
    if (!departamentoId) return [];
    // Departamento fixo "Obreiros" lista membros com flag obreiro=true
    if (departamentoSelecionado?.slug === 'obreiros') {
      return (membros || []).filter((m) => m.obreiro === true);
    }
    return membros
      .filter((m) => {
        const ids = Array.isArray(m.departamentos_ids) ? m.departamentos_ids : (m.departamento_id ? [m.departamento_id] : []);
        return ids.includes(departamentoId);
      })
      .sort((a, b) => (a.nome_completo || '').localeCompare(b.nome_completo || '', 'pt-BR'));
  }, [membros, departamentoId]);

  // O banco já tem as colunas do rascunho? (migração aplicada)
  const servidorTemRascunho = !!reuniaoAtual && Object.prototype.hasOwnProperty.call(reuniaoAtual, 'rascunho');
  const podeEditar = perms.canEdit || perms.canCreate;

  const dadosAtuais = useCallback(
    () => ({ observacoes, presencas: presencasParaRascunho(presencas), ata: ataExtras || undefined }),
    [observacoes, presencas, ataExtras]
  );

  // Carrega a reunião UMA vez (dados oficiais + rascunho mais recente).
  // Recargas posteriores não sobrescrevem o que está sendo digitado.
  useEffect(() => {
    if (!reuniaoId || !reuniaoAtual) {
      if (!reuniaoId && hidratadoRef.current !== '') {
        hidratadoRef.current = '';
        setObservacoes('');
        setPresencas({});
        setAtaExtras(null);
        setRascunhoRestaurado(null);
        setRascunho({ estado: 'ocioso', em: null });
      }
      return;
    }
    if (hidratadoRef.current === reuniaoId || !presencasCarregadas) return;

    const oficiais = {};
    (presencasDb || [])
      .filter((p) => p.reuniao_id === reuniaoId && p.membro_id)
      .forEach((p) => {
        oficiais[p.membro_id] = { presente: p.presente !== false, justificativa: p.justificativa || '', id: p.id };
      });

    // Rascunho: o mais novo entre servidor e aparelho
    const doServidor = reuniaoAtual.rascunho
      ? { dados: reuniaoAtual.rascunho, em: reuniaoAtual.rascunho_em, por: reuniaoAtual.rascunho_por, origem: 'servidor' }
      : null;
    let doAparelho = lerRascunhoLocal(reuniaoId);
    if (doAparelho) doAparelho = { ...doAparelho, origem: 'aparelho' };
    // Rascunho só do aparelho e mais antigo que o último salvamento oficial = já foi salvo.
    const ultimaAlteracaoOficial = reuniaoAtual.updated_at || reuniaoAtual.created_at;
    if (doAparelho && !doServidor && ultimaAlteracaoOficial && new Date(doAparelho.em) < new Date(ultimaAlteracaoOficial)) {
      if (servidorTemRascunho) {
        apagarRascunhoLocal(reuniaoId);
        doAparelho = null;
      }
    }
    const escolhido = [doServidor, doAparelho]
      .filter(Boolean)
      .sort((a, b) => new Date(b.em || 0) - new Date(a.em || 0))[0];

    let obs = reuniaoAtual.observacoes || '';
    let mapa = oficiais;
    let extras = reuniaoAtual.ata_dados || null;
    if (escolhido?.dados) {
      const d = escolhido.dados;
      if (typeof d.observacoes === 'string') obs = d.observacoes;
      mapa = { ...oficiais };
      Object.entries(d.presencas || {}).forEach(([membroId, v]) => {
        mapa[membroId] = { ...(oficiais[membroId] || {}), ...v };
      });
      if (d.ata) extras = { ...(extras || {}), ...d.ata };
      setRascunhoRestaurado({ em: escolhido.em, por: escolhido.por, origem: escolhido.origem });
      setRascunho({ estado: escolhido.origem === 'servidor' ? 'salvo' : 'local', em: escolhido.em });
    } else {
      setRascunhoRestaurado(null);
      setRascunho({ estado: 'ocioso', em: null });
    }

    setObservacoes(obs);
    setPresencas(mapa);
    setAtaExtras(extras);
    versaoSalvaRef.current = 0;
    primeiraPendenteRef.current = null;
    setVersao(0);
    hidratadoRef.current = reuniaoId;
  }, [reuniaoId, reuniaoAtual, presencasDb, presencasCarregadas, servidorTemRascunho]);

  // Após salvar em definitivo, traz os ids das presenças criadas (sem mexer no que foi marcado).
  useEffect(() => {
    if (!reuniaoId || hidratadoRef.current !== reuniaoId) return;
    const doBanco = (presencasDb || []).filter((p) => p.reuniao_id === reuniaoId && p.membro_id);
    setPresencas((prev) => {
      let mudou = false;
      const novo = { ...prev };
      doBanco.forEach((p) => {
        const atual = novo[p.membro_id];
        if (!atual) {
          novo[p.membro_id] = { presente: p.presente !== false, justificativa: p.justificativa || '', id: p.id };
          mudou = true;
        } else if (!atual.id) {
          novo[p.membro_id] = { ...atual, id: p.id };
          mudou = true;
        }
      });
      return mudou ? novo : prev;
    });
  }, [presencasDb, reuniaoId]);

  // Envia o rascunho ao servidor (se o banco suportar). Retorna true/false.
  const enviarRascunho = useCallback(
    async (manual = false) => {
      if (!reuniaoId || !podeEditar) return false;
      const versaoEnviada = versao;
      const dados = dadosAtuais();
      gravarRascunhoLocal(reuniaoId, dados);
      if (!servidorTemRascunho) {
        versaoSalvaRef.current = versaoEnviada;
        primeiraPendenteRef.current = null;
        setRascunho({ estado: 'local', em: new Date().toISOString() });
        return true;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setRascunho({ estado: 'local', em: new Date().toISOString() });
        return false;
      }
      setRascunho((r) => ({ ...r, estado: 'salvando' }));
      try {
        const em = new Date().toISOString();
        await base44.entities.SetorReuniao.update(reuniaoId, {
          rascunho: dados,
          rascunho_em: em,
          rascunho_por: user?.full_name || user?.email || '',
        });
        versaoSalvaRef.current = Math.max(versaoSalvaRef.current, versaoEnviada);
        primeiraPendenteRef.current = null;
        setRascunho({ estado: 'salvo', em });
        return true;
      } catch (err) {
        console.error('Rascunho não enviado:', err);
        setRascunho({ estado: 'local', em: new Date().toISOString(), erro: err?.message });
        if (manual) alert('Sem conexão com o servidor. O rascunho ficou guardado neste aparelho e será enviado depois.');
        return false;
      }
    },
    [reuniaoId, podeEditar, versao, dadosAtuais, servidorTemRascunho, user]
  );

  // A cada alteração: grava no aparelho na hora e agenda o envio.
  useEffect(() => {
    if (!reuniaoId || hidratadoRef.current !== reuniaoId || versao === 0 || !podeEditar) return undefined;
    gravarRascunhoLocal(reuniaoId, dadosAtuais());
    if (versao <= versaoSalvaRef.current) return undefined;
    if (!primeiraPendenteRef.current) primeiraPendenteRef.current = Date.now();
    setRascunho((r) => (r.estado === 'salvando' ? r : { ...r, estado: 'pendente' }));
    const decorrido = Date.now() - primeiraPendenteRef.current;
    const espera = Math.max(0, Math.min(RASCUNHO_ESPERA_MS, RASCUNHO_MAX_ESPERA_MS - decorrido));
    const t = window.setTimeout(() => enviarRascunho(), espera);
    return () => window.clearTimeout(t);
  }, [versao]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ao sair da tela/minimizar o app, tenta enviar o que estiver pendente.
  useEffect(() => {
    const aoEsconder = () => {
      if (document.visibilityState === 'hidden' && versao > versaoSalvaRef.current) enviarRascunho();
    };
    const aoReconectar = () => {
      if (versao > versaoSalvaRef.current || rascunho.estado === 'local') enviarRascunho();
    };
    document.addEventListener('visibilitychange', aoEsconder);
    window.addEventListener('online', aoReconectar);
    return () => {
      document.removeEventListener('visibilitychange', aoEsconder);
      window.removeEventListener('online', aoReconectar);
    };
  }, [versao, enviarRascunho, rascunho.estado]);

  // Antes de trocar de reunião, envia o que estiver pendente.
  const trocarReuniao = (novoId) => {
    if (reuniaoId && versao > versaoSalvaRef.current) enviarRascunho();
    hidratadoRef.current = null;
    setReuniaoId(novoId);
  };

  const descartarRascunho = async () => {
    if (!window.confirm('Descartar o rascunho e voltar ao último salvamento definitivo?')) return;
    apagarRascunhoLocal(reuniaoId);
    if (servidorTemRascunho) {
      try {
        await base44.entities.SetorReuniao.update(reuniaoId, { rascunho: null, rascunho_em: null, rascunho_por: null });
      } catch (err) {
        alert('Não foi possível descartar no servidor: ' + (err?.message || ''));
        return;
      }
    }
    hidratadoRef.current = null;
    setRascunhoRestaurado(null);
    await queryClient.invalidateQueries({ queryKey: ['setor_reunioes'] });
    await queryClient.invalidateQueries({ queryKey: ['setor_presencas'] });
  };

  const criarReuniaoMutation = useMutation({
    mutationFn: async () => {
      if (!departamentoId) throw new Error('Selecione um departamento.');
      const dep = departamentos.find((d) => d.id === departamentoId);
      return base44.entities.SetorReuniao.create({
        igreja_id: igrejaAtiva?.id || dep?.igreja_id || null,
        departamento_id: departamentoId,
        departamento_nome: dep?.nome || '',
        data_reuniao: novaReuniao.data_reuniao,
        hora_inicio: novaReuniao.hora_inicio || null,
        tema: novaReuniao.tema || '',
        responsavel_nome: user?.full_name || '',
      });
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['setor_reunioes'] });
      const novoId = Array.isArray(created) ? created[0]?.id : created?.id;
      if (novoId) setReuniaoId(novoId);
      setShowNovaReuniao(false);
      setNovaReuniao({ data_reuniao: format(new Date(), 'yyyy-MM-dd'), hora_inicio: '', tema: '' });
    },
    onError: (err) => alert('Erro ao criar reunião: ' + (err?.message || '')),
  });

  const salvarMutation = useMutation({
    mutationFn: async ({ silencioso } = {}) => {
      if (!reuniaoId) throw new Error('Selecione uma reunião.');
      const patch = { observacoes };
      if (servidorTemRascunho) {
        Object.assign(patch, { rascunho: null, rascunho_em: null, rascunho_por: null });
        if (ataExtras) patch.ata_dados = ataExtras;
      }
      await base44.entities.SetorReuniao.update(reuniaoId, patch);
      // Busca o que já existe no banco para nunca duplicar a presença de um membro.
      const existentes = {};
      (await base44.entities.SetorPresenca.list())
        .filter((p) => p.reuniao_id === reuniaoId && p.membro_id)
        .forEach((p) => { existentes[p.membro_id] = p.id; });
      for (const membro of membrosDoDepartamento) {
        const atual = presencas[membro.id];
        const presenca = { presente: true, justificativa: '', ...(atual || {}) };
        const idExistente = atual?.id || existentes[membro.id];
        if (idExistente) {
          await base44.entities.SetorPresenca.update(idExistente, {
            presente: presenca.presente,
            justificativa: presenca.justificativa || '',
          });
        } else {
          await base44.entities.SetorPresenca.create({
            reuniao_id: reuniaoId,
            membro_id: membro.id,
            membro_nome: membro.nome_completo,
            presente: presenca.presente,
            justificativa: presenca.justificativa || '',
          });
        }
      }
    },
    onSuccess: (_data, vars) => {
      apagarRascunhoLocal(reuniaoId);
      versaoSalvaRef.current = versao;
      primeiraPendenteRef.current = null;
      setRascunhoRestaurado(null);
      setRascunho({ estado: 'ocioso', em: null });
      queryClient.invalidateQueries({ queryKey: ['setor_presencas'] });
      queryClient.invalidateQueries({ queryKey: ['setor_reunioes'] });
      if (!vars?.silencioso) alert('Presenças e ATA salvas em definitivo!');
    },
    onError: (err) => alert('Erro ao salvar: ' + (err?.message || '')),
  });

  const deletarReuniaoMutation = useMutation({
    mutationFn: (id) => base44.entities.SetorReuniao.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['setor_reunioes'] });
      setReuniaoId('');
    },
  });

  const togglePresente = (membroId) => {
    marcarAlteracao();
    setPresencas((prev) => {
      const atual = prev[membroId] || { presente: true, justificativa: '' };
      return { ...prev, [membroId]: { ...atual, presente: !atual.presente } };
    });
  };

  const marcarPresenca = (membroId, presente) => {
    marcarAlteracao();
    setPresencas((prev) => ({ ...prev, [membroId]: { ...(prev[membroId] || {}), presente } }));
  };

  const marcarTodos = (presente) => {
    marcarAlteracao();
    setPresencas((prev) => {
      const novo = { ...prev };
      membrosDoDepartamento.forEach((m) => { novo[m.id] = { ...(novo[m.id] || {}), presente }; });
      return novo;
    });
  };

  const setJustificativa = (membroId, texto) => {
    marcarAlteracao();
    setPresencas((prev) => {
      const atual = prev[membroId] || { presente: false, justificativa: '' };
      return { ...prev, [membroId]: { ...atual, justificativa: texto } };
    });
  };

  // Presenças atuais (inclui marcações ainda não salvas) para montar a ATA
  const presencasParaAta = useMemo(
    () =>
      membrosDoDepartamento.map((m) => ({
        reuniao_id: reuniaoId,
        membro_id: m.id,
        membro_nome: m.nome_completo,
        presente: presencas[m.id]?.presente !== false,
      })),
    [membrosDoDepartamento, presencas, reuniaoId]
  );

  const gerarAta = async () => {
    if (perms.canEdit) {
      try {
        await salvarMutation.mutateAsync({ silencioso: true });
      } catch {
        return; // erro já exibido pelo onError
      }
    }
    setAtaAberta(true);
  };

  const presentesCount = membrosDoDepartamento.filter((m) => presencas[m.id]?.presente !== false && presencas[m.id]?.presente !== undefined).length;

  return (
    <div className="p-4 md:p-8 min-h-screen">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
            <ClipboardCheck className="w-8 h-8 text-teal-600" />
            Reuniões · ATA
          </h1>
          <p className="text-slate-500 mt-1">
            Crie a reunião do setor, marque a presença, registre o que foi tratado e gere a ATA para imprimir ou baixar.
          </p>
        </div>

        <Card className="shadow-lg border-0">
          <CardHeader><CardTitle>Seleção</CardTitle></CardHeader>
          <CardContent className="grid md:grid-cols-3 gap-3">
            <div>
              <Label>Departamento / Setor *</Label>
              <Select value={departamentoId} onValueChange={(v) => { trocarReuniao(''); setDepartamentoId(v); }}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {departamentosFiltrados.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Reunião</Label>
              <Select value={reuniaoId} onValueChange={trocarReuniao} disabled={!departamentoId}>
                <SelectTrigger><SelectValue placeholder={departamentoId ? 'Selecione' : 'Escolha o setor primeiro'} /></SelectTrigger>
                <SelectContent>
                  {reunioesDoDepartamento.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {format(new Date(`${r.data_reuniao}T00:00:00`), 'dd/MM/yyyy')}{r.tema ? ` · ${r.tema}` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              {perms.canCreate && (
                <Button
                  onClick={() => setShowNovaReuniao(true)}
                  disabled={!departamentoId}
                  className="bg-gradient-to-r from-teal-500 to-blue-600"
                >
                  <Plus className="w-4 h-4 mr-2" /> Nova reunião
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {departamentoId && (
          <Card className="shadow-lg border-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="w-5 h-5" />
                Membros do setor
              </CardTitle>
              <p className="text-xs text-slate-500 mt-1">
                Só aparece aqui quem está vinculado ao departamento no cadastro de membros.
              </p>
              {reuniaoId && membrosDoDepartamento.length > 0 && podeEditar && (
                <div className="flex gap-2 pt-2">
                  <Button size="sm" variant="outline" onClick={() => marcarTodos(true)}>Marcar todos presentes</Button>
                  <Button size="sm" variant="outline" onClick={() => marcarTodos(false)}>Marcar todos ausentes</Button>
                </div>
              )}
            </CardHeader>
            <CardContent>
              {membrosDoDepartamento.length === 0 ? (
                <p className="text-slate-500 text-center py-4">Nenhum membro vinculado ao setor.</p>
              ) : (
                <>
                  <div className="space-y-2">
                    {membrosDoDepartamento.map((m) => {
                      const estado = presencas[m.id];
                      const presente = estado?.presente === true;
                      const ausente = estado && estado.presente === false;
                      return (
                        <div key={m.id} className={`grid md:grid-cols-12 gap-2 items-center p-3 rounded-lg border ${presente ? 'bg-green-50 border-green-200' : ausente ? 'bg-red-50 border-red-200' : 'bg-white border-slate-200'}`}>
                          <div className="md:col-span-5">
                            <p className="font-medium text-slate-900">{m.nome_completo}</p>
                            {m.congregacao_nome && <p className="text-xs text-slate-500">{m.congregacao_nome}</p>}
                          </div>
                          <div className="md:col-span-3 flex gap-2">
                            <Button
                              size="sm"
                              variant={presente ? 'default' : 'outline'}
                              className={presente ? 'bg-green-600 hover:bg-green-700' : ''}
                              disabled={!reuniaoId || !podeEditar}
                              onClick={() => marcarPresenca(m.id, true)}
                            >
                              Presente
                            </Button>
                            <Button
                              size="sm"
                              variant={ausente ? 'default' : 'outline'}
                              className={ausente ? 'bg-red-600 hover:bg-red-700' : ''}
                              disabled={!reuniaoId || !podeEditar}
                              onClick={() => marcarPresenca(m.id, false)}
                            >
                              Ausente
                            </Button>
                          </div>
                          <div className="md:col-span-4">
                            <Input
                              placeholder="Justificativa (se ausente)"
                              value={estado?.justificativa || ''}
                              onChange={(e) => setJustificativa(m.id, e.target.value)}
                              disabled={!reuniaoId}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {reuniaoId && (
                    <p className="text-sm text-slate-600 mt-4">
                      Presentes marcados: <strong>{presentesCount}</strong> de {membrosDoDepartamento.length}
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        )}

        {reuniaoAtual && (
          <Card className="shadow-lg border-0">
            <CardHeader>
              <CardTitle>
                Reunião {format(new Date(`${reuniaoAtual.data_reuniao}T00:00:00`), 'dd/MM/yyyy')}
                {reuniaoAtual.tema ? ` · ${reuniaoAtual.tema}` : ''}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {rascunhoRestaurado && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  <span className="flex items-center gap-2">
                    <History className="w-4 h-4 shrink-0" />
                    Rascunho de {dataHora(rascunhoRestaurado.em)}
                    {rascunhoRestaurado.por ? ` (${rascunhoRestaurado.por})` : ''} restaurado
                    {rascunhoRestaurado.origem === 'aparelho' ? ' deste aparelho' : ''}. Ainda não salvo em definitivo.
                  </span>
                  {podeEditar && (
                    <Button size="sm" variant="ghost" className="text-amber-900 hover:bg-amber-100" onClick={descartarRascunho}>
                      Descartar rascunho
                    </Button>
                  )}
                </div>
              )}
              <div>
                <Label>Assuntos tratados / deliberações (texto da ATA)</Label>
                <Textarea rows={6} placeholder="Descreva a pauta, decisões e encaminhamentos da reunião."  value={observacoes} onChange={(e) => { setObservacoes(e.target.value); marcarAlteracao(); }} disabled={!podeEditar} />
              </div>
              <div className="flex justify-between items-center gap-2 flex-wrap">
                {perms.canDelete && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (window.confirm('Excluir esta reunião e toda a lista de presença?')) {
                        deletarReuniaoMutation.mutate(reuniaoId);
                      }
                    }}
                  >
                    <Trash2 className="w-4 h-4 mr-2 text-red-500" /> Excluir reunião
                  </Button>
                )}
                {podeEditar && (
                  <span className="text-xs text-slate-500 flex items-center gap-1.5 w-full sm:w-auto sm:mr-auto order-first sm:order-none">
                    {rascunho.estado === 'salvando' && (<><Loader2 className="w-3.5 h-3.5 animate-spin" /> Salvando rascunho...</>)}
                    {rascunho.estado === 'pendente' && (<><CloudUpload className="w-3.5 h-3.5" /> Alterações serão salvas em instantes</>)}
                    {rascunho.estado === 'salvo' && (<><Cloud className="w-3.5 h-3.5 text-green-600" /> Rascunho salvo às {horaCurta(rascunho.em)}</>)}
                    {rascunho.estado === 'local' && (<><CloudOff className="w-3.5 h-3.5 text-amber-600" /> Rascunho guardado neste aparelho às {horaCurta(rascunho.em)}</>)}
                  </span>
                )}
                {podeEditar && (
                  <Button
                    variant="outline"
                    onClick={() => enviarRascunho(true)}
                    disabled={rascunho.estado === 'salvando' || salvarMutation.isPending}
                  >
                    <CloudUpload className="w-4 h-4 mr-2" />
                    Salvar rascunho
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={gerarAta}
                  disabled={salvarMutation.isPending}
                  className="border-amber-300 text-amber-700 hover:bg-amber-50"
                >
                  <FileText className="w-4 h-4 mr-2" />
                  {perms.canEdit ? 'Salvar e gerar ATA' : 'Gerar ATA'}
                </Button>
                {perms.canEdit && (
                  <Button
                    onClick={() => salvarMutation.mutate()}
                    disabled={salvarMutation.isPending}
                    className="bg-gradient-to-r from-green-500 to-blue-600"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    {salvarMutation.isPending ? 'Salvando...' : 'Salvar definitivo'}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {ataAberta && reuniaoAtual && (
        <AtaModal
          open={ataAberta}
          onClose={() => setAtaAberta(false)}
          reuniao={{ ...reuniaoAtual, observacoes, ata_dados: ataExtras || reuniaoAtual.ata_dados }}
          presencas={presencasParaAta}
          membros={membros}
          departamento={departamentoSelecionado}
          extras={ataExtras || undefined}
          onExtrasChange={(v) => { setAtaExtras(v); marcarAlteracao(); }}
        />
      )}

      <Dialog open={showNovaReuniao} onOpenChange={setShowNovaReuniao}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nova reunião</DialogTitle>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div>
              <Label>Data *</Label>
              <Input
                type="date"
                value={novaReuniao.data_reuniao}
                onChange={(e) => setNovaReuniao({ ...novaReuniao, data_reuniao: e.target.value })}
              />
            </div>
            <div>
              <Label>Hora de início</Label>
              <Input
                type="time"
                value={novaReuniao.hora_inicio}
                onChange={(e) => setNovaReuniao({ ...novaReuniao, hora_inicio: e.target.value })}
              />
            </div>
            <div>
              <Label>Tema / Assunto</Label>
              <Input
                value={novaReuniao.tema}
                onChange={(e) => setNovaReuniao({ ...novaReuniao, tema: e.target.value })}
                placeholder="Ex.: Planejamento do mês"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowNovaReuniao(false)}>Cancelar</Button>
              <Button
                onClick={() => criarReuniaoMutation.mutate()}
                disabled={criarReuniaoMutation.isPending}
                className="bg-gradient-to-r from-teal-500 to-blue-600"
              >
                {criarReuniaoMutation.isPending ? 'Criando...' : 'Criar reunião'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
