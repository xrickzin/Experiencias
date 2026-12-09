import { router, type Href } from 'expo-router';
import { useEffect } from 'react';

import { notificacoes, registrarEsteAparelho, rotaDoAviso } from '@/services/avisos';

/**
 * Com a sessão aberta (ADR 046): registra este celular para os avisos e, quando a pessoa toca num
 * aviso (com o app aberto, em segundo plano ou fechado), abre a experiência dele.
 */
export function AvisosDoApp() {
  useEffect(() => {
    void registrarEsteAparelho();
  }, []);

  useEffect(() => {
    const n = notificacoes();
    if (!n) return;
    const abrir = (resposta: { notification: { request: { content: { data?: Record<string, unknown> | null } } } } | null) => {
      const rota = rotaDoAviso(resposta?.notification.request.content.data?.url);
      if (rota) router.push(rota as Href);
    };
    // Se o módulo nativo faltar ou falhar, o app segue sem avisos: nunca derruba a tela.
    try {
      // Com o app aberto, o aviso também aparece (sem som: a pessoa já está no Laço).
      n.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
      });
      // O toque que abriu o app fechado.
      void n.getLastNotificationResponseAsync().then(abrir).catch(() => {});
      const inscricao = n.addNotificationResponseReceivedListener(abrir);
      return () => inscricao.remove();
    } catch {
      return;
    }
  }, []);

  return null;
}
