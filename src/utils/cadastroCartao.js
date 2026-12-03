import { elegivelCartao } from '@/components/cartoes/CartaoMembro.jsx';
import { resolveMemberPhotoUrl } from '@/utils/resolveMemberPhotoUrl';

/**
 * Campos que aparecem no cartão de membro (frente e verso).
 * Ordem = ordem de exibição das pendências.
 */
export const CAMPOS_CARTAO = [
  { campo: 'foto', label: 'Foto', falta: (m) => !resolveMemberPhotoUrl(m) },
  { campo: 'cpf', label: 'CPF', falta: (m) => String(m.cpf || '').replace(/\D/g, '').length !== 11 },
  { campo: 'data_nascimento', label: 'Nascimento', falta: (m) => !m.data_nascimento },
  { campo: 'data_batismo', label: 'Batismo', falta: (m) => !m.data_batismo },
  { campo: 'filiacao', label: 'Filiação', falta: (m) => !String(m.pai || '').trim() && !String(m.mae || '').trim() },
  { campo: 'cargo', label: 'Cargo (obreiro)', falta: (m) => Boolean(m.obreiro) && !String(m.cargo_obreiro || '').trim() },
  { campo: 'matricula', label: 'Matrícula', falta: (m) => m.matricula === null || m.matricula === undefined || m.matricula === '' },
];

/** Lista de pendências do cartão para o membro (vazia = completo). Só vale para quem recebe cartão. */
export const pendenciasCartao = (membro) => {
  if (!membro || !elegivelCartao(membro)) return [];
  return CAMPOS_CARTAO.filter((c) => c.falta(membro));
};

/** Contagem de pendências por campo numa lista de membros. */
export const resumoPendencias = (membros) => {
  const porCampo = Object.fromEntries(CAMPOS_CARTAO.map((c) => [c.campo, 0]));
  let elegiveis = 0;
  let incompletos = 0;
  (membros || []).forEach((m) => {
    if (!elegivelCartao(m)) return;
    elegiveis += 1;
    const p = pendenciasCartao(m);
    if (p.length) incompletos += 1;
    p.forEach((c) => { porCampo[c.campo] += 1; });
  });
  return { elegiveis, incompletos, completos: elegiveis - incompletos, porCampo };
};
