import { FlexWidget, ImageWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

import { memoriaDoDia, type DadosDosWidgets } from '@/services/widgets';
import { COR, LACO_SVG } from '@/widgets/widget-laco';

type Props = { dados: DadosDosWidgets | null; hoje: Date; largura: number; altura: number };

/**
 * "Nossa memória" (ADR 046): a foto de uma memória do álbum, que troca a cada dia, com o título e
 * quando foi no pé, como na moldura do álbum. Tocar abre a memória.
 */
export function WidgetMemoria({ dados, hoje, largura, altura }: Props) {
  const memoria = memoriaDoDia(dados?.memorias ?? [], hoje);
  if (!memoria) {
    return (
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'laco://nossa-historia' }}
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: COR.fundo,
          borderRadius: 24,
          padding: 16,
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
        }}>
        <SvgWidget svg={LACO_SVG} style={{ width: 96, height: 20 }} />
        <TextWidget
          text="Quando vocês guardarem uma memória com foto no álbum, ela aparece aqui."
          maxLines={3}
          style={{ fontFamily: 'Fraunces-Italic', fontSize: 14, color: COR.secundario, textAlign: 'center', marginTop: 8 }}
        />
      </FlexWidget>
    );
  }
  return (
    <OverlapWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: `laco://experiencia/${memoria.id}` }}
      style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, overflow: 'hidden', backgroundColor: COR.papel }}>
      <ImageWidget image={memoria.foto as `data:image${string}`} imageWidth={largura} imageHeight={altura} resizeMode="cover" radius={24} />
      <FlexWidget style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'column', justifyContent: 'flex-end' }}>
        <FlexWidget
          style={{
            width: 'match_parent',
            paddingHorizontal: 14,
            paddingVertical: 10,
            backgroundGradient: { from: 'rgba(27, 24, 21, 0)', to: 'rgba(27, 24, 21, 0.85)', orientation: 'TOP_BOTTOM' },
            flexDirection: 'column',
          }}>
          <TextWidget text={memoria.titulo} maxLines={1} truncate="END" style={{ fontFamily: 'Fraunces-SemiBold', fontSize: 17, color: COR.texto }} />
          <TextWidget text={memoria.quando} maxLines={1} truncate="END" style={{ fontFamily: 'Fraunces-Italic', fontSize: 12, color: COR.secundario }} />
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}
