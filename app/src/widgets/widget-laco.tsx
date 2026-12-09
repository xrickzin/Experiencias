import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

import { conviteDoCeu, rotuloDoMomento, type DadosDosWidgets } from '@/services/widgets';

// O widget é desenhado pelo Android, fora do app: as cores do tema escuro do Laço vão por extenso.
export const COR = {
  fundo: '#1B1815',
  papel: '#463B31',
  texto: '#F3EDE2',
  secundario: '#B5ACA0',
  fio: '#E5636A',
} as const;

// O fio ondulado dando o laço, como nas abas do app (components/abas.tsx).
export const LACO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 24"><path d="M0 17 Q8 15.5 16 17 Q24 18.5 32 17 Q40 15.5 46 17 C50 17 52 15 55 13 C60 9 61 2 55 2 C49 2 49 9 57 14 C62 17 66 17 74 17 Q82 18.5 90 17 Q98 15.5 106 17 Q114 18.5 120 17" fill="none" stroke="${COR.fio}" stroke-width="1.6" stroke-linecap="round"/></svg>`;

/**
 * "Laço" (ADR 046): o próximo momento (ou o que está Vivendo) e um botão "+ desejo" que abre o
 * criar direto. Sem nada pela frente, o convite do céu. Tocar no momento abre a experiência.
 */
export function WidgetLaco({ dados, hoje }: { dados: DadosDosWidgets | null; hoje: Date }) {
  const momento = dados?.momento ?? null;
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: momento ? `laco://experiencia/${momento.id}` : 'laco://desejos' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: COR.fundo,
        borderRadius: 24,
        padding: 16,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}>
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
        <TextWidget
          text={momento ? rotuloDoMomento(momento, hoje) : 'O que sonhamos viver'}
          style={{ fontFamily: 'Fraunces-Italic', fontSize: 13, color: COR.secundario }}
        />
        <TextWidget
          text={momento ? momento.titulo : conviteDoCeu(dados?.desejos ?? 0)}
          maxLines={2}
          truncate="END"
          style={{ fontFamily: 'Fraunces-SemiBold', fontSize: 20, color: COR.texto, marginTop: 2 }}
        />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center', justifyContent: 'space-between' }}>
        <SvgWidget svg={LACO_SVG} style={{ width: 96, height: 20 }} />
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'laco://criar' }}
          style={{ backgroundColor: COR.texto, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7 }}>
          <TextWidget text="+ desejo" style={{ fontFamily: 'Figtree-SemiBold', fontSize: 13, color: COR.fundo }} />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
