// Widgets (ADR 046): o que eles mostram. O widget não fala com o servidor: o app guarda aqui um
// retrato do que viu (o próximo momento e algumas memórias do álbum, com a foto já embutida) e o
// widget desenha a partir dele, mesmo com o app fechado. Os rótulos que mudam com o dia ("faltam 3
// dias", a memória do dia) são calculados na hora de desenhar.
import type { Experiencia } from '@/services/experiencias';
import { organizarInicio } from '@/services/inicio';
import { descreverReferencia } from '@/services/referencia-temporal';

export type MomentoDoWidget = {
  id: string;
  titulo: string;
  vivendo: boolean;
  /** Dia de início (AAAA-MM-DD), quando há; para contar os dias na hora de desenhar. */
  inicio: string | null;
};

export type MemoriaDoWidget = {
  id: string;
  titulo: string;
  quando: string;
  /** A foto de destaque, reduzida, como `data:image/jpeg;base64,…` (links assinados expiram). */
  foto: string;
};

export type DadosDosWidgets = {
  momento: MomentoDoWidget | null;
  desejos: number;
  memorias: MemoriaDoWidget[];
};

/** Os nomes dos widgets, iguais aos do app.json (plugin react-native-android-widget). */
export const NOMES_DOS_WIDGETS = { laco: 'Laco', memoria: 'NossaMemoria' } as const;

/** Quantas memórias o widget "Nossa memória" alterna (uma por dia). */
export const MEMORIAS_NO_WIDGET = 7;

/**
 * O retrato, sem as fotos: o momento (o que está Vivendo, senão o próximo com data, senão o que
 * está em preparação), quantos desejos há e as memórias do álbum com foto de destaque, das mais
 * recentes às mais antigas.
 */
export function montarDadosDosWidgets(experiencias: Experiencia[], agora: Date) {
  const inicio = organizarInicio(experiencias, agora);
  const escolhido = inicio.vivendo[0] ?? inicio.proximas[0] ?? inicio.planejamentos[0] ?? null;
  const momento: MomentoDoWidget | null = escolhido
    ? {
        id: escolhido.id,
        titulo: escolhido.titulo,
        vivendo: escolhido.estado === 'vivendo',
        inicio: escolhido.referencia.precisao === 'sem_data' ? null : escolhido.referencia.inicio,
      }
    : null;
  const album = experiencias
    .filter((e) => e.estado === 'memoria' && e.noAlbum && e.fotoDestaque)
    .sort((a, b) => (b.referencia.inicio ?? '').localeCompare(a.referencia.inicio ?? ''))
    .slice(0, MEMORIAS_NO_WIDGET)
    .map((e) => ({ id: e.id, titulo: e.titulo, quando: descreverReferencia(e.referencia) ?? '', caminho: e.fotoDestaque!.caminho }));
  return { momento, desejos: inicio.totalDeDesejos, album };
}

const diaLocal = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());

/** O que se diz sobre o momento, no dia de hoje. */
export function rotuloDoMomento(momento: MomentoDoWidget, hoje: Date): string {
  if (momento.vivendo) return 'Vivendo agora';
  if (!momento.inicio) return 'Estamos preparando';
  const [ano, mes, dia] = momento.inicio.split('-').map(Number);
  const dias = Math.round((Date.UTC(ano, mes - 1, dia) - diaLocal(hoje)) / 86_400_000);
  if (dias <= 0) return 'Hoje';
  if (dias === 1) return 'Amanhã';
  return `Faltam ${dias} dias`;
}

/** Sem momento pela frente: o convite do céu. */
export const conviteDoCeu = (desejos: number) =>
  desejos === 0 ? 'Um céu inteiro para sonhar' : desejos === 1 ? '1 desejo no céu de vocês' : `${desejos} desejos no céu de vocês`;

/** A memória do dia: muda à meia-noite, sempre na mesma ordem. */
export function memoriaDoDia<T>(memorias: T[], hoje: Date): T | null {
  if (!memorias.length) return null;
  return memorias[Math.floor(diaLocal(hoje) / 86_400_000) % memorias.length];
}
