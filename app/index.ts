// A entrada do app: antes do Expo Router, registra a tarefa que desenha os widgets do Android
// (ADR 046), que o sistema chama mesmo com o app fechado. No Expo Go (sem o módulo nativo dos
// widgets) o registro falha em silêncio e o resto do app segue funcionando.
try {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { registerWidgetTaskHandler } = require('react-native-android-widget') as typeof import('react-native-android-widget');
  const { tarefaDosWidgets } = require('./src/widgets/tarefa') as typeof import('./src/widgets/tarefa');
  /* eslint-enable @typescript-eslint/no-require-imports */
  registerWidgetTaskHandler(tarefaDosWidgets);
} catch {
  // Sem widgets neste ambiente.
}

// eslint-disable-next-line import/first
import 'expo-router/entry';
