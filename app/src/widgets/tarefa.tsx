// O Android chama esta tarefa quando um widget é adicionado, redimensionado ou atualizado (também
// periodicamente, para a memória e os "faltam N dias" mudarem com o dia), com o app aberto ou não.
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { NOMES_DOS_WIDGETS } from '@/services/widgets';
import { lerDadosDosWidgets } from '@/widgets/armazenamento';
import { WidgetLaco } from '@/widgets/widget-laco';
import { WidgetMemoria } from '@/widgets/widget-memoria';

export async function tarefaDosWidgets({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  const dados = await lerDadosDosWidgets();
  const hoje = new Date();
  if (widgetInfo.widgetName === NOMES_DOS_WIDGETS.memoria) {
    renderWidget(<WidgetMemoria dados={dados} hoje={hoje} largura={widgetInfo.width} altura={widgetInfo.height} />);
  } else {
    renderWidget(<WidgetLaco dados={dados} hoje={hoje} />);
  }
}
