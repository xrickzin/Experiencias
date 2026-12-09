// Avisos (ADR 046) no app: a rota que um aviso abre e as preferências de cada pessoa em Ajustes.
import { act, fireEvent, screen } from 'expo-router/testing-library';

import * as avisos from '@/services/avisos';
import * as experiencias from '@/services/experiencias';

import { abrir } from './apoio/abrir';
import { definirSessao, reiniciarSessao } from './apoio/sessao-falsa';

jest.mock('@/hooks/use-sessao', () => jest.requireActual('./apoio/sessao-falsa').modulo);
jest.mock('@/services/laco');
jest.mock('@/services/experiencias');
jest.mock('@/services/avisos', () => ({
  ...jest.requireActual('@/services/avisos'),
  lerPreferenciasDeAviso: jest.fn(),
  definirPreferenciaDeAviso: jest.fn(),
  registrarEsteAparelho: jest.fn(async () => null),
  notificacoes: () => null,
}));
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));

const servico = jest.mocked(avisos);

beforeEach(() => {
  reiniciarSessao();
  definirSessao({
    estado: 'com-laco',
    usuarioId: 'u1',
    perfil: { membro_id: 'm1', nome: 'Ana', laco_id: 'l1', companheiro_vinculado: true, companheiro_nome: 'Bia' },
  });
  jest.mocked(experiencias.listarExperiencias).mockResolvedValue({ ok: true, experiencias: [] });
  servico.lerPreferenciasDeAviso.mockResolvedValue({ ok: true, preferencias: { outraPessoa: true, comeco: true, impressao: false } });
  servico.definirPreferenciaDeAviso.mockResolvedValue({ ok: true });
});

describe('a rota que um aviso abre', () => {
  it('do endereço do Laço para a tela; o resto é ignorado', () => {
    expect(avisos.rotaDoAviso('laco://experiencia/abc')).toBe('/experiencia/abc');
    expect(avisos.rotaDoAviso('laco://criar')).toBe('/criar');
    expect(avisos.rotaDoAviso('https://exemplo.test')).toBeNull();
    expect(avisos.rotaDoAviso(undefined)).toBeNull();
    expect(avisos.rotaDoAviso('laco://')).toBeNull();
  });
});

describe('avisos em Ajustes', () => {
  const interruptor = (nome: string) => screen.getByRole('switch', { name: nome });

  it('mostra cada tipo como está e liga ou desliga só o que foi tocado', async () => {
    await abrir('/ajustes');
    expect(await screen.findByText('Avisos')).toBeTruthy();
    expect(screen.getByText('Nunca chegam entre 22h e 8h. O que acontecer nesse horário espera até a manhã.')).toBeTruthy();
    expect(interruptor('Quando a outra pessoa escreve').props.accessibilityState).toMatchObject({ checked: true });
    expect(interruptor('Convite para lembrar').props.accessibilityState).toMatchObject({ checked: false });

    await act(async () => {
      await fireEvent.press(interruptor('Antes e no começo'));
    });
    expect(servico.definirPreferenciaDeAviso).toHaveBeenCalledWith('m1', 'comeco', false);
    expect(interruptor('Antes e no começo').props.accessibilityState).toMatchObject({ checked: false });
  });

  it('se não guardar, volta como estava e avisa', async () => {
    servico.definirPreferenciaDeAviso.mockResolvedValue({ ok: false, codigo: 'rede', mensagem: 'Sem conexão.' });
    await abrir('/ajustes');
    await screen.findByText('Avisos');
    await act(async () => {
      await fireEvent.press(interruptor('Convite para lembrar'));
    });
    expect(interruptor('Convite para lembrar').props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.getByText('Sem conexão.')).toBeTruthy();
  });
});
