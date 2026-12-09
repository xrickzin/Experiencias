import { conviteDoCeu, memoriaDoDia, montarDadosDosWidgets, rotuloDoMomento } from '@/services/widgets';

import { experiencia } from './apoio/experiencia';

const agora = new Date(2026, 11, 8, 15, 0);
const data = (inicio: string) => ({ referencia: { precisao: 'data' as const, inicio, fim: null, horario: null } });
const foto = (id: string) => ({ fotoDestaque: { id: `f${id}`, caminho: `l1/${id}/f.jpg` } });

describe('widgets: o que mostrar', () => {
  it('o momento: o que está vivendo vem antes do próximo com data', () => {
    const d = montarDadosDosWidgets(
      [
        experiencia('p', 'Paraty', { estado: 'planejamento', inicioEm: '2026-12-11T03:00:00Z', ...data('2026-12-11') }),
        experiencia('v', 'Teatro', { estado: 'vivendo' }),
        experiencia('d', 'Ver neve'),
      ],
      agora
    );
    expect(d.momento).toMatchObject({ id: 'v', vivendo: true });
    expect(d.desejos).toBe(1);
  });

  it('sem nada vivendo, o próximo com data; o álbum só com foto, do mais recente ao mais antigo', () => {
    const d = montarDadosDosWidgets(
      [
        experiencia('p', 'Paraty', { estado: 'planejamento', inicioEm: '2026-12-11T03:00:00Z', ...data('2026-12-11') }),
        experiencia('a', 'Antiga', { estado: 'memoria', ...data('2025-01-01'), ...foto('a') }),
        experiencia('n', 'Nova', { estado: 'memoria', ...data('2026-11-14'), ...foto('n') }),
        experiencia('s', 'Sem foto', { estado: 'memoria', ...data('2026-11-20') }),
        experiencia('dia', 'Simples', { estado: 'memoria', noAlbum: false, ...data('2026-11-21'), ...foto('dia') }),
      ],
      agora
    );
    expect(d.momento).toMatchObject({ id: 'p', vivendo: false, inicio: '2026-12-11' });
    expect(d.album.map((m) => m.id)).toEqual(['n', 'a']);
    expect(d.album[0]).toMatchObject({ caminho: 'l1/n/f.jpg', quando: '14 de novembro de 2026' });
  });

  it('nada pela frente: sem momento', () => {
    expect(montarDadosDosWidgets([experiencia('d', 'Ver neve')], agora).momento).toBeNull();
  });
});

describe('widgets: os rótulos do dia', () => {
  const momento = { id: 'p', titulo: 'Paraty', vivendo: false, inicio: '2026-12-11' };
  it('conta os dias até o início', () => {
    expect(rotuloDoMomento(momento, agora)).toBe('Faltam 3 dias');
    expect(rotuloDoMomento(momento, new Date(2026, 11, 10, 23, 59))).toBe('Amanhã');
    expect(rotuloDoMomento(momento, new Date(2026, 11, 11, 0, 1))).toBe('Hoje');
    expect(rotuloDoMomento({ ...momento, vivendo: true }, agora)).toBe('Vivendo agora');
    expect(rotuloDoMomento({ ...momento, inicio: null }, agora)).toBe('Estamos preparando');
  });

  it('o convite do céu e a memória do dia', () => {
    expect(conviteDoCeu(0)).toBe('Um céu inteiro para sonhar');
    expect(conviteDoCeu(1)).toBe('1 desejo no céu de vocês');
    expect(conviteDoCeu(5)).toBe('5 desejos no céu de vocês');
    expect(memoriaDoDia([], agora)).toBeNull();
    const tres = ['a', 'b', 'c'];
    const hoje = memoriaDoDia(tres, agora);
    expect(memoriaDoDia(tres, new Date(2026, 11, 8, 23, 0))).toBe(hoje); // o mesmo dia, a mesma
    expect(memoriaDoDia(tres, new Date(2026, 11, 9, 9, 0))).not.toBe(hoje); // o dia seguinte, outra
  });
});
