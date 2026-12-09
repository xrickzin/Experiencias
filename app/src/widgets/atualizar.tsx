// O app atualiza o retrato dos widgets sempre que as experiências mudam, e pede ao Android para
// redesenhá-los. Só no Android; em qualquer falha, os widgets ficam com o último retrato bom.
import { File, Paths } from 'expo-file-system';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useExperiencias } from '@/hooks/use-experiencias';
import type { Experiencia } from '@/services/experiencias';
import { assinarCaminhos } from '@/services/fotos';
import { montarDadosDosWidgets, NOMES_DOS_WIDGETS, type DadosDosWidgets, type MemoriaDoWidget } from '@/services/widgets';
import { gravarDadosDosWidgets, lerDadosDosWidgets } from '@/widgets/armazenamento';

/** A foto no widget: pequena o bastante para o arquivo do retrato não pesar. */
const LADO_NO_WIDGET = 640;

type Biblioteca = typeof import('react-native-android-widget');
type Manipulador = typeof import('expo-image-manipulator');
type Desenhos = typeof import('@/widgets/widget-laco') & typeof import('@/widgets/widget-memoria');

/**
 * Carregados só no Android e só quando usados: fora dele (e nos testes) não há widget nenhum, e
 * importar a biblioteca de widgets no topo atrapalha a ordem de carregamento do React Native.
 */
function bibliotecas(): { widget: Biblioteca; manipulador: Manipulador; desenhos: Desenhos } | null {
  if (Platform.OS !== 'android') return null;
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    return {
      widget: require('react-native-android-widget'),
      manipulador: require('expo-image-manipulator'),
      desenhos: { ...require('@/widgets/widget-laco'), ...require('@/widgets/widget-memoria') },
    };
    /* eslint-enable @typescript-eslint/no-require-imports */
  } catch {
    return null;
  }
}

async function fotoEmbutida(m: Manipulador, url: string, id: string): Promise<string | null> {
  try {
    const destino = new File(Paths.cache, `widget-${id}.jpg`);
    const baixada = await File.downloadFileAsync(url, destino, { idempotent: true });
    const imagem = await m.ImageManipulator.manipulate(baixada.uri).resize({ width: LADO_NO_WIDGET }).renderAsync();
    const salva = await imagem.saveAsync({ format: m.SaveFormat.JPEG, compress: 0.7, base64: true });
    return salva.base64 ? `data:image/jpeg;base64,${salva.base64}` : null;
  } catch {
    return null;
  }
}

export async function atualizarWidgets(experiencias: Experiencia[]) {
  const libs = bibliotecas();
  if (!libs) return;
  const { momento, desejos, album } = montarDadosDosWidgets(experiencias, new Date());

  // As fotos já embutidas antes são reaproveitadas: só baixa o que é novo.
  const anterior = await lerDadosDosWidgets();
  const jaTinha = new Map((anterior?.memorias ?? []).map((m) => [m.id, m]));
  const faltam = album.filter((m) => !jaTinha.has(m.id));
  const urls = faltam.length ? await assinarCaminhos(faltam.map((m) => m.caminho)) : new Map<string, string>();
  const memorias: MemoriaDoWidget[] = [];
  for (const m of album) {
    const antes = jaTinha.get(m.id);
    const url = urls.get(m.caminho);
    const foto = antes?.foto ?? (url ? await fotoEmbutida(libs.manipulador, url, m.id) : null);
    if (foto) memorias.push({ id: m.id, titulo: m.titulo, quando: m.quando, foto });
  }

  const dados: DadosDosWidgets = { momento, desejos, memorias };
  gravarDadosDosWidgets(dados);
  const hoje = new Date();
  const { WidgetLaco, WidgetMemoria } = libs.desenhos;
  await libs.widget.requestWidgetUpdate({ widgetName: NOMES_DOS_WIDGETS.laco, renderWidget: () => <WidgetLaco dados={dados} hoje={hoje} /> });
  await libs.widget.requestWidgetUpdate({
    widgetName: NOMES_DOS_WIDGETS.memoria,
    renderWidget: (info) => <WidgetMemoria dados={dados} hoje={hoje} largura={info.width} altura={info.height} />,
  });
}

/** Fica junto da navegação: a cada mudança nas experiências, o retrato dos widgets acompanha. */
export function AtualizadorDosWidgets() {
  const { experiencias, carregando } = useExperiencias();
  useEffect(() => {
    if (carregando) return;
    const espera = setTimeout(() => void atualizarWidgets(experiencias).catch(() => {}), 1500);
    return () => clearTimeout(espera);
  }, [experiencias, carregando]);
  return null;
}
