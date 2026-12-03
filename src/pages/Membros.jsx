import React, { useState, useEffect, useRef, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import {
  Users,
  Search,
  Filter,
  UserPlus,
  Eye,
  Edit,
  MoreVertical,
  Archive,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  AlertTriangle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import ModalMembro from '@/components/membros/ModalMembro.jsx';
import { format } from 'date-fns';
import { useAuth } from '@/context/AuthContext.jsx';
import MemberAvatar from '@/components/membros/MemberAvatar.jsx';
import { isArchivedMember } from '@/utils/memberStatus';
import { useDebounce } from '@/hooks/useDebounce';
import { usePagination } from '@/hooks/usePagination';
import usePermissions from '@/hooks/usePermissions';
import { CAMPOS_CARTAO, pendenciasCartao, resumoPendencias } from '@/utils/cadastroCartao';
import { elegivelCartao as isElegivelCartao } from '@/components/cartoes/CartaoMembro.jsx';

const PAGE_SIZE = 20;

export default function Membros() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState('todos');
  const [statusFiltro, setStatusFiltro] = useState('todos');
  const [congregacaoFiltro, setCongregacaoFiltro] = useState('todas');
  const [ordenacaoFiltro, setOrdenacaoFiltro] = useState('az');
  // Cadastro p/ cartão: 'todos' | 'incompletos' | 'completos' | 'falta:<campo>'
  const [cadastroFiltro, setCadastroFiltro] = useState(() => {
    const p = new URLSearchParams(window.location.search).get('cadastro');
    return p === 'incompletos' || p === 'completos' || p?.startsWith('falta:') ? p : 'todos';
  });
  const [showModal, setShowModal] = useState(false);
  const [membroSelecionado, setMembroSelecionado] = useState(null);
  const editHandledRef = useRef(false);

  const debouncedSearch = useDebounce(searchTerm, 300);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'novo') {
      setShowModal(true);
    }
  }, []);

  const isAdmin = user?.role === 'admin';
  const perms = usePermissions('Membros');

  const { data: membros = [], isLoading } = useQuery({
    queryKey: ['membros'],
    queryFn: () => base44.entities.Membro.list('-created_date'),
    initialData: [],
  });

  const { data: congregacoes = [] } = useQuery({
    queryKey: ['congregacoes'],
    queryFn: () => base44.entities.Congregacao.list('nome'),
    initialData: [],
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') !== 'editar' || editHandledRef.current) return;
    if (!perms.canEdit) return;
    const membroId = params.get('id');
    if (!membroId || membros.length === 0) return;
    const membro = membros.find((item) => item.id === membroId);
    if (!membro) return;
    setMembroSelecionado(membro);
    setShowModal(true);
    editHandledRef.current = true;
  }, [membros, perms.canEdit]);

  const archiveMutation = useMutation({
    mutationFn: ({ id, status }) =>
      base44.entities.Membro.update(id, {
        status,
        ativo: status === 'ativo',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['membros'] });
    },
  });

  const activeMembros = membros.filter((membro) => !isArchivedMember(membro));

  // Pendências dos dados que aparecem no cartão de membro
  const resumoCartao = useMemo(() => resumoPendencias(activeMembros), [membros]); // eslint-disable-line react-hooks/exhaustive-deps

  const matchesCadastro = (membro) => {
    if (cadastroFiltro === 'todos') return true;
    const pend = pendenciasCartao(membro);
    if (cadastroFiltro === 'incompletos') return pend.length > 0;
    if (cadastroFiltro === 'completos') return pend.length === 0 && isElegivelCartao(membro);
    const campo = cadastroFiltro.replace('falta:', '');
    return pend.some((c) => c.campo === campo);
  };

  const filteredMembros = activeMembros.filter((membro) => {
    const term = debouncedSearch.toLowerCase();
    const matchesSearch =
      !term ||
      membro.nome_completo?.toLowerCase().includes(term) ||
      membro.telefone?.includes(term) ||
      membro.email?.toLowerCase().includes(term);

    const matchesTipo = tipoFiltro === 'todos' || membro.tipo === tipoFiltro;
    const matchesStatus = statusFiltro === 'todos' || membro.status === statusFiltro;
    const matchesCongregacao =
      congregacaoFiltro === 'todas' || membro.congregacao_id === congregacaoFiltro;
    return (
      matchesSearch &&
      matchesTipo &&
      matchesStatus &&
      matchesCongregacao &&
      matchesCadastro(membro)
    );
  });

  const sortedMembros = [...filteredMembros].sort((a, b) => {
    const nomeA = a.nome_completo || '';
    const nomeB = b.nome_completo || '';
    const direction = ordenacaoFiltro === 'az' ? 1 : -1;
    return nomeA.localeCompare(nomeB, 'pt-BR', { sensitivity: 'base' }) * direction;
  });

  const {
    currentPage,
    totalPages,
    paginatedItems,
    goToPage,
    hasNext,
    hasPrev,
    totalItems,
  } = usePagination(sortedMembros, PAGE_SIZE);

  const handleEdit = (membro) => {
    setMembroSelecionado(membro);
    setShowModal(true);
  };

  const handleView = (membro) => {
    navigate(`${createPageUrl('DetalhesMembro')}?id=${membro.id}`);
  };

  const handleArchive = async (membro) => {
    const shouldArchive = window.confirm(
      'Deseja mover este membro para o arquivo morto? O registro não será excluído.'
    );
    if (!shouldArchive) return;

    await archiveMutation.mutateAsync({ id: membro.id, status: 'inativo' });
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setMembroSelecionado(null);
    const url = new URL(window.location);
    url.searchParams.delete('action');
    url.searchParams.delete('id');
    window.history.replaceState({}, '', url);
  };

  const getTipoBadgeColor = (tipo) => {
    const colors = {
      membro: 'bg-blue-100 text-blue-700 border-blue-200',
      congregado: 'bg-green-100 text-green-700 border-green-200',
      visitante: 'bg-yellow-100 text-yellow-700 border-yellow-200',
      crianca: 'bg-purple-100 text-purple-700 border-purple-200',
    };
    return colors[tipo] || 'bg-gray-100 text-gray-700 border-gray-200';
  };

  const getStatusBadgeColor = (status) => {
    const colors = {
      ativo: 'bg-green-100 text-green-700 border-green-200',
      inativo: 'bg-red-100 text-red-700 border-red-200',
      transferido: 'bg-orange-100 text-orange-700 border-orange-200',
    };
    return colors[status] || 'bg-gray-100 text-gray-700 border-gray-200';
  };

  const colSpan = 7;

  return (
    <div className="p-4 md:p-8 min-h-screen">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
              <Users className="w-8 h-8 text-blue-600" />
              Membros
            </h1>
            <p className="text-slate-500 mt-1">
              Gerencie os membros ativos da sua igreja
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => navigate(createPageUrl('ArquivoMorto'))}
            >
              Arquivo Morto
            </Button>
            {perms.canCreate && (
              <Button
                onClick={() => {
                  setMembroSelecionado(null);
                  setShowModal(true);
                }}
                className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 shadow-lg"
              >
                <UserPlus className="w-4 h-4 mr-2" />
                Novo Membro
              </Button>
            )}
          </div>
        </div>

        <Card className="shadow-lg border-0">
          <CardHeader className="border-b bg-gradient-to-r from-slate-50 to-blue-50">
            <CardTitle className="flex items-center gap-2">
              <Filter className="w-5 h-5" />
              Filtros
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-6">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  placeholder="Buscar por nome, telefone ou email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>

              <Select value={tipoFiltro} onValueChange={setTipoFiltro}>
                <SelectTrigger>
                  <SelectValue placeholder="Tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os tipos</SelectItem>
                  <SelectItem value="membro">Membro</SelectItem>
                  <SelectItem value="congregado">Congregado</SelectItem>
                  <SelectItem value="visitante">Visitante</SelectItem>
                  <SelectItem value="crianca">Criança</SelectItem>
                </SelectContent>
              </Select>

              <Select value={statusFiltro} onValueChange={setStatusFiltro}>
                <SelectTrigger>
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os status</SelectItem>
                  <SelectItem value="ativo">Ativo</SelectItem>
                  <SelectItem value="inativo">Inativo</SelectItem>
                  <SelectItem value="transferido">Transferido</SelectItem>
                </SelectContent>
              </Select>

              <Select value={ordenacaoFiltro} onValueChange={setOrdenacaoFiltro}>
                <SelectTrigger>
                  <SelectValue placeholder="Ordenação" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="az">Nome A-Z</SelectItem>
                  <SelectItem value="za">Nome Z-A</SelectItem>
                </SelectContent>
              </Select>

              <Select value={congregacaoFiltro} onValueChange={setCongregacaoFiltro}>
                <SelectTrigger>
                  <SelectValue placeholder="Congregação" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas as congregações</SelectItem>
                  {congregacoes.map((cong) => (
                    <SelectItem key={cong.id} value={cong.id}>
                      {cong.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={cadastroFiltro} onValueChange={setCadastroFiltro}>
                <SelectTrigger className={cadastroFiltro !== 'todos' ? 'border-amber-400 bg-amber-50' : ''}>
                  <SelectValue placeholder="Cadastro (cartão)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Cadastro: todos</SelectItem>
                  <SelectItem value="incompletos">Incompletos p/ cartão ({resumoCartao.incompletos})</SelectItem>
                  <SelectItem value="completos">Completos p/ cartão ({resumoCartao.completos})</SelectItem>
                  {CAMPOS_CARTAO.filter((c) => resumoCartao.porCampo[c.campo] > 0).map((c) => (
                    <SelectItem key={c.campo} value={`falta:${c.campo}`}>
                      Sem {c.label} ({resumoCartao.porCampo[c.campo]})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {resumoCartao.elegiveis > 0 && (
          <Card className={`border-0 shadow-md ${resumoCartao.incompletos ? 'bg-amber-50' : 'bg-green-50'}`}>
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  {resumoCartao.incompletos ? (
                    <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 shrink-0" />
                  )}
                  <div>
                    <p className="font-semibold text-slate-900 flex items-center gap-2">
                      <CreditCard className="w-4 h-4" /> Dados do cartão de membro
                    </p>
                    <p className="text-sm text-slate-600">
                      {resumoCartao.incompletos
                        ? `${resumoCartao.incompletos} de ${resumoCartao.elegiveis} cadastros aptos ao cartão estão com dados faltando.`
                        : `Todos os ${resumoCartao.elegiveis} cadastros aptos ao cartão estão completos.`}
                    </p>
                  </div>
                </div>
                {resumoCartao.incompletos > 0 && (
                  cadastroFiltro === 'todos' ? (
                    <Button variant="outline" className="border-amber-400 text-amber-800 hover:bg-amber-100 shrink-0" onClick={() => setCadastroFiltro('incompletos')}>
                      Ver incompletos
                    </Button>
                  ) : (
                    <Button variant="outline" className="shrink-0" onClick={() => setCadastroFiltro('todos')}>
                      <X className="w-4 h-4 mr-1" /> Limpar filtro
                    </Button>
                  )
                )}
              </div>
              {resumoCartao.incompletos > 0 && (
                <div className="flex flex-wrap gap-2">
                  {CAMPOS_CARTAO.filter((c) => resumoCartao.porCampo[c.campo] > 0).map((c) => {
                    const ativo = cadastroFiltro === `falta:${c.campo}`;
                    return (
                      <button
                        key={c.campo}
                        type="button"
                        onClick={() => setCadastroFiltro(ativo ? 'incompletos' : `falta:${c.campo}`)}
                        className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                          ativo ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-amber-800 border-amber-300 hover:bg-amber-100'
                        }`}
                      >
                        Sem {c.label}: <strong>{resumoCartao.porCampo[c.campo]}</strong>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card className="shadow-lg border-0">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Nome</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Congregação</TableHead>
                    <TableHead>Telefone</TableHead>
                    <TableHead>Data Cadastro</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 8 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Skeleton className="w-9 h-9 rounded-full" />
                            <div className="space-y-1">
                              <Skeleton className="h-4 w-36" />
                              <Skeleton className="h-3 w-24" />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                        <TableCell />
                      </TableRow>
                    ))
                  ) : paginatedItems.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={colSpan} className="text-center py-8 text-slate-500">
                        Nenhum membro encontrado
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedItems.map((membro) => (
                      <TableRow
                        key={membro.id}
                        className="hover:bg-slate-50 cursor-pointer"
                        onClick={() => handleView(membro)}
                      >
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <MemberAvatar membro={membro} />
                            <div>
                              <p className="font-semibold text-slate-900">{membro.nome_completo}</p>
                              {membro.email && (
                                <p className="text-sm text-slate-500">{membro.email}</p>
                              )}
                              {(() => {
                                const pend = pendenciasCartao(membro);
                                if (!pend.length) return null;
                                return (
                                  <p className="text-xs text-amber-700 mt-0.5 flex items-center gap-1">
                                    <AlertTriangle className="w-3 h-3 shrink-0" />
                                    Falta p/ cartão: {pend.map((c) => c.label).join(', ')}
                                  </p>
                                );
                              })()}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className={`${getTipoBadgeColor(membro.tipo)} border`}>
                            {membro.tipo}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className={`${getStatusBadgeColor(membro.status)} border`}>
                            {membro.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-slate-600">
                          {membro.congregacao_nome || '-'}
                        </TableCell>
                        <TableCell className="text-slate-600">{membro.telefone || '-'}</TableCell>
                        <TableCell className="text-slate-600">
                          {membro.created_date ? format(new Date(membro.created_date), 'dd/MM/yyyy') : '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" onClick={(event) => event.stopPropagation()}>
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={(event) => {
                                  event.stopPropagation();
                                  handleView(membro);
                                }}
                              >
                                <Eye className="w-4 h-4 mr-2" />
                                Visualizar
                              </DropdownMenuItem>
                              {perms.canEdit && (
                                <DropdownMenuItem
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    handleEdit(membro);
                                  }}
                                >
                                  <Edit className="w-4 h-4 mr-2" />
                                  Editar
                                </DropdownMenuItem>
                              )}
                              {perms.canDelete && (
                                <DropdownMenuItem
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    handleArchive(membro);
                                  }}
                                  className="text-red-600"
                                >
                                  <Archive className="w-4 h-4 mr-2" />
                                  Arquivar
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {!isLoading && totalItems > PAGE_SIZE && (
              <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100">
                <p className="text-sm text-slate-500">
                  Exibindo {((currentPage - 1) * PAGE_SIZE) + 1}–{Math.min(currentPage * PAGE_SIZE, totalItems)} de {totalItems} membros
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={!hasPrev}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm text-slate-700 font-medium">
                    {currentPage} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={!hasNext}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {showModal && (
        <ModalMembro
          membro={membroSelecionado}
          onClose={handleCloseModal}
          congregacoes={congregacoes}
          userCongregacaoId={user?.congregacao_id}
          isAdmin={isAdmin}
          readOnly={membroSelecionado ? !perms.canEdit : !perms.canCreate}
        />
      )}
    </div>
  );
}
