// O retrato dos widgets num arquivo do app: o widget o lê mesmo com o app fechado.
import { File, Paths } from 'expo-file-system';

import type { DadosDosWidgets } from '@/services/widgets';

const arquivo = () => new File(Paths.document, 'widgets.json');

export async function lerDadosDosWidgets(): Promise<DadosDosWidgets | null> {
  try {
    const f = arquivo();
    if (!f.exists) return null;
    return JSON.parse(await f.text()) as DadosDosWidgets;
  } catch {
    return null;
  }
}

export function gravarDadosDosWidgets(dados: DadosDosWidgets) {
  const f = arquivo();
  if (!f.exists) f.create();
  f.write(JSON.stringify(dados));
}
