// Avisos (ADR 046): o celular registra o seu token de push no Laço; o servidor decide o que enviar e
// quando (nunca entre 22h e 8h). Aqui também ficam as preferências de cada pessoa, em Ajustes.
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { ehErroDeRede, falha, type Resultado } from '@/services/laco';
import { supabase } from '@/services/supabase';

type Notificacoes = typeof import('expo-notifications');

/** Carregado só quando usado: sem o módulo (testes, web), não há avisos. */
export function notificacoes(): Notificacoes | null {
  if (Platform.OS === 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as Notificacoes;
  } catch {
    return null;
  }
}

/** O token deste celular, para esquecê-lo ao sair da conta. */
const CHAVE_DO_TOKEN = 'laco.avisos.token';
/** O canal dos avisos no Android: o servidor envia com este `channelId`. */
export const CANAL = 'avisos';

/**
 * Pede a permissão (uma vez; se a pessoa negar, não insiste) e registra o celular. Nulo se não der:
 * sem permissão, sem projeto EAS, sem rede ou no Expo Go, o app segue sem avisos.
 */
export async function registrarEsteAparelho(): Promise<string | null> {
  const n = notificacoes();
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!n || !supabase || !projectId) return null;
  try {
    if (Platform.OS === 'android') {
      await n.setNotificationChannelAsync(CANAL, {
        name: 'Avisos',
        description: 'Quando a outra pessoa escreve, quando algo começa e o convite para lembrar.',
        importance: n.AndroidImportance.DEFAULT,
        lightColor: '#E5636A',
      });
    }
    let { status } = await n.getPermissionsAsync();
    if (status === 'undetermined') status = (await n.requestPermissionsAsync()).status;
    if (status !== 'granted') return null;
    const token = (await n.getExpoPushTokenAsync({ projectId })).data;
    const { error } = await supabase.rpc('registrar_dispositivo', { p_token: token });
    if (error) return null;
    await SecureStore.setItemAsync(CHAVE_DO_TOKEN, token).catch(() => {});
    return token;
  } catch {
    return null;
  }
}

/** Ao sair da conta: este celular deixa de receber os avisos dela. Nunca impede a saída. */
export async function esquecerEsteAparelho() {
  if (!supabase) return;
  try {
    const token = await SecureStore.getItemAsync(CHAVE_DO_TOKEN);
    if (!token) return;
    await supabase.rpc('esquecer_dispositivo', { p_token: token });
    await SecureStore.deleteItemAsync(CHAVE_DO_TOKEN);
  } catch {
    // Sem rede: o token fica; se outra pessoa entrar neste celular, ele passa a ser dela.
  }
}

/** De um aviso ("laco://experiencia/…") para a rota do app ("/experiencia/…"). */
export function rotaDoAviso(url: unknown): string | null {
  if (typeof url !== 'string' || !url.startsWith('laco://')) return null;
  const caminho = url.slice('laco://'.length).replace(/^\/+/, '');
  return caminho ? `/${caminho}` : null;
}

export type PreferenciasDeAviso = { outraPessoa: boolean; comeco: boolean; impressao: boolean };
const COLUNA = { outraPessoa: 'avisar_outra_pessoa', comeco: 'avisar_comeco', impressao: 'avisar_impressao' } as const;

export async function lerPreferenciasDeAviso(membroId: string): Promise<Resultado<{ preferencias: PreferenciasDeAviso }>> {
  if (!supabase) return falha('sem_configuracao');
  try {
    const { data, error } = await supabase
      .from('membros')
      .select('avisar_outra_pessoa, avisar_comeco, avisar_impressao')
      .eq('id', membroId)
      .single();
    if (error) return ehErroDeRede(error) ? falha('rede') : falha('desconhecido');
    return {
      ok: true,
      preferencias: { outraPessoa: data.avisar_outra_pessoa, comeco: data.avisar_comeco, impressao: data.avisar_impressao },
    };
  } catch {
    return falha('rede');
  }
}

export async function definirPreferenciaDeAviso(membroId: string, qual: keyof PreferenciasDeAviso, ligado: boolean): Promise<Resultado> {
  if (!supabase) return falha('sem_configuracao');
  try {
    const { error } = await supabase.from('membros').update({ [COLUNA[qual]]: ligado }).eq('id', membroId);
    if (error) return ehErroDeRede(error) ? falha('rede') : falha('desconhecido');
    return { ok: true };
  } catch {
    return falha('rede');
  }
}
