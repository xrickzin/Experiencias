import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/button';
import { Confirmacao } from '@/components/confirmacao';
import { GerenciarCategorias } from '@/components/gerenciar-categorias';
import { MensagemErro } from '@/components/mensagem-erro';
import { Opcoes } from '@/components/opcoes';
import { Retrato } from '@/components/retrato';
import { Screen } from '@/components/screen';
import { ScreenHeader, voltar } from '@/components/screen-header';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSessao } from '@/hooks/use-sessao';
import { useTheme } from '@/hooks/use-theme';
import { definirPreferenciaDeAviso, lerPreferenciasDeAviso, type PreferenciasDeAviso } from '@/services/avisos';
import { definirFotoDePerfil } from '@/services/fotos';
import { atualizarMeuNome } from '@/services/laco';
import { gerarMiniatura } from '@/services/miniatura';
import { escolherTema, lerPreferenciaDeTema, type PreferenciaDeTema } from '@/services/tema';
import { validarNome } from '@/services/validacao';

export default function Ajustes() {
  const theme = useTheme();
  const { perfil, atualizar, sair, acessoLiberado } = useSessao();
  const [nome, setNome] = useState(perfil?.nome ?? '');
  const [erro, setErro] = useState<string>();
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvo, setSalvo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [confirmandoSaida, setConfirmandoSaida] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const [tema, setTema] = useState<PreferenciaDeTema>('automatico');

  useEffect(() => {
    void lerPreferenciaDeTema().then(setTema);
  }, []);

  // Depois de encerrar a sessão, leva à entrada de forma explícita: a troca automática de telas
  // da navegação não basta com este modal aberto sobre as abas.
  useEffect(() => {
    if (saindo && !acessoLiberado) router.replace('/entrada');
  }, [saindo, acessoLiberado]);

  // Se a saída não terminar, a tela volta a responder e avisa, em vez de ficar parada.
  useEffect(() => {
    if (!saindo) return;
    const tempo = setTimeout(() => {
      setSaindo(false);
      setEnviando(false);
      setErroGeral('Não foi possível sair agora. Tente de novo.');
    }, 12000);
    return () => clearTimeout(tempo);
  }, [saindo]);

  async function salvar() {
    const invalido = validarNome(nome);
    if (invalido) return setErro(invalido);
    if (!perfil) return;
    setEnviando(true);
    setErroGeral(undefined);
    const r = await atualizarMeuNome(perfil.membro_id, nome);
    if (r.ok) {
      await atualizar();
      setSalvo(true);
    } else {
      setErroGeral(r.mensagem);
    }
    setEnviando(false);
  }

  async function sairDaConta() {
    setEnviando(true);
    setErroGeral(undefined);
    setSaindo(true);
    await sair();
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader
        eyebrow="Ajustes"
        title="Seu nome no Laço"
        description="É assim que você aparece para a outra pessoa."
        onBack={saindo ? undefined : voltar}
      />

      <View style={{ gap: Spacing.three }}>
        <TextField
          label="Seu nome"
          value={nome}
          onChangeText={(v) => {
            setNome(v);
            setSalvo(false);
            setErro(undefined);
            setErroGeral(undefined);
          }}
          error={erro}
          maxLength={60}
          returnKeyType="done"
          onSubmitEditing={salvar}
        />
        {erroGeral && !confirmandoSaida ? <MensagemErro>{erroGeral}</MensagemErro> : null}
        {salvo ? (
          <ThemedText type="small" accessibilityLiveRegion="polite">
            Nome atualizado.
          </ThemedText>
        ) : null}
      </View>

      <View style={{ gap: Spacing.two, marginTop: Spacing.four }}>
        <Button label="Salvar nome" loading={enviando && !saindo} disabled={saindo} onPress={salvar} />
      </View>

      <FotoDePerfil />

      {/* Aparência: vale só neste aparelho; cada pessoa escolhe a sua (ADR 037). */}
      <View style={{ gap: Spacing.two, marginTop: Spacing.five, borderTopWidth: 1, borderTopColor: theme.border, paddingTop: Spacing.four }}>
        <ThemedText type="subtitle" accessibilityRole="header" style={{ fontSize: 22, lineHeight: 30 }}>
          Aparência
        </ThemedText>
        <Opcoes<PreferenciaDeTema>
          rotulo="Tema"
          opcoes={[
            { valor: 'automatico', rotulo: 'Automático' },
            { valor: 'claro', rotulo: 'Claro' },
            { valor: 'escuro', rotulo: 'Escuro' },
          ]}
          atual={tema}
          onChange={(escolhido) => {
            setTema(escolhido);
            void escolherTema(escolhido);
          }}
        />
        <ThemedText type="small" themeColor="textSecondary">
          No automático, o Laço segue o tema do celular: fica claro ou escuro conforme o que estiver
          escolhido no sistema. A escolha vale só para este aparelho.
        </ThemedText>
      </View>

      <Avisos />

      <View style={{ marginTop: Spacing.five, borderTopWidth: 1, borderTopColor: theme.border, paddingTop: Spacing.four }}>
        <GerenciarCategorias />
      </View>

      <View style={{ gap: Spacing.two, marginTop: Spacing.five }}>
        <Button
          label="Sair da conta"
          variant="destructive"
          disabled={enviando}
          onPress={() => {
            setErroGeral(undefined);
            setConfirmandoSaida(true);
          }}
        />
      </View>

      <Confirmacao
        visible={confirmandoSaida}
        title="Sair da conta?"
        description="Você volta para a tela de entrada. O Laço de vocês continua guardado e você entra de novo com o seu e-mail e a sua senha."
        confirmLabel="Sim, sair da conta"
        loading={saindo}
        error={erroGeral}
        onConfirm={sairDaConta}
        onCancel={() => setConfirmandoSaida(false)}
      />
    </Screen>
  );
}

/**
 * A foto de perfil (ADR 043): aparece pequena ao lado do nome, na legenda das fotos, nas cartas e nos
 * bilhetes. Cada pessoa escolhe e troca só a própria. Recortada em quadrado no seletor do aparelho.
 */
function FotoDePerfil() {
  const theme = useTheme();
  const { perfil, atualizar } = useSessao();
  const [trocando, setTrocando] = useState(false);
  const [erro, setErro] = useState<string>();
  if (!perfil) return null;
  const temFoto = Boolean(perfil.foto_caminho);

  async function trocar(base64: string | null) {
    if (!perfil) return;
    setTrocando(true);
    setErro(undefined);
    const r = await definirFotoDePerfil(perfil.laco_id, perfil.membro_id, base64, perfil.foto_caminho ?? null);
    if (r.ok) await atualizar();
    else setErro(r.mensagem);
    setTrocando(false);
  }

  async function escolher() {
    setErro(undefined);
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (r.canceled) return;
    const imagem = r.assets[0];
    // Pequena de propósito: aparece em tamanho de selo.
    const base64 = await gerarMiniatura(imagem.uri, imagem.width, imagem.height);
    if (!base64) return setErro('Não foi possível preparar essa foto. Tente outra.');
    await trocar(base64);
  }

  return (
    <View style={{ gap: Spacing.three, marginTop: Spacing.five, borderTopWidth: 1, borderTopColor: theme.border, paddingTop: Spacing.four }}>
      <ThemedText type="subtitle" accessibilityRole="header" style={{ fontSize: 22, lineHeight: 30 }}>
        Sua foto
      </ThemedText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.three }}>
        <Retrato membroId={perfil.membro_id} tamanho={72} />
        <ThemedText type="small" themeColor="textSecondary" style={{ flex: 1 }}>
          Aparece pequena ao lado do seu nome, nas fotos que você guardar, nas suas cartas e nos seus bilhetes.
        </ThemedText>
      </View>
      {erro ? <MensagemErro>{erro}</MensagemErro> : null}
      <Button label={temFoto ? 'Trocar foto' : 'Escolher foto'} variant="secondary" loading={trocando} onPress={() => void escolher()} />
      {temFoto ? <Button label="Tirar a foto" variant="text" disabled={trocando} onPress={() => void trocar(null)} /> : null}
    </View>
  );
}

const TIPOS_DE_AVISO: { qual: keyof PreferenciasDeAviso; titulo: string; descricao: string }[] = [
  {
    qual: 'outraPessoa',
    titulo: 'Quando a outra pessoa escreve',
    descricao: 'Fotos novas numa experiência e, depois de você escrever a sua, a impressão dela.',
  },
  { qual: 'comeco', titulo: 'Antes e no começo', descricao: 'Na véspera, às 19h, e quando a experiência começa.' },
  { qual: 'impressao', titulo: 'Convite para lembrar', descricao: 'No dia seguinte ao fim, se você ainda não escreveu a sua.' },
];

/**
 * Os avisos de cada pessoa (ADR 046): cada tipo liga e desliga na hora, só para quem mexe. Nunca
 * chegam entre 22h e 8h.
 */
function Avisos() {
  const theme = useTheme();
  const { perfil } = useSessao();
  const [preferencias, setPreferencias] = useState<PreferenciasDeAviso | null>(null);
  const [erro, setErro] = useState<string>();
  const membroId = perfil?.membro_id;

  useEffect(() => {
    if (!membroId) return;
    let ativo = true;
    void lerPreferenciasDeAviso(membroId).then((r) => {
      if (!ativo || !r) return;
      if (r.ok) setPreferencias(r.preferencias);
      else setErro(r.mensagem);
    });
    return () => {
      ativo = false;
    };
  }, [membroId]);

  async function mudar(qual: keyof PreferenciasDeAviso) {
    if (!membroId || !preferencias) return;
    const ligado = !preferencias[qual];
    setPreferencias({ ...preferencias, [qual]: ligado });
    setErro(undefined);
    const r = await definirPreferenciaDeAviso(membroId, qual, ligado);
    if (!r?.ok) {
      // Não guardou: volta como estava e avisa.
      setPreferencias((atuais) => (atuais ? { ...atuais, [qual]: !ligado } : atuais));
      setErro(r?.mensagem ?? 'Não foi possível guardar agora.');
    }
  }

  return (
    <View style={{ gap: Spacing.three, marginTop: Spacing.five, borderTopWidth: 1, borderTopColor: theme.border, paddingTop: Spacing.four }}>
      <ThemedText type="subtitle" accessibilityRole="header" style={{ fontSize: 22, lineHeight: 30 }}>
        Avisos
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Nunca chegam entre 22h e 8h. O que acontecer nesse horário espera até a manhã.
      </ThemedText>
      {erro ? <MensagemErro>{erro}</MensagemErro> : null}
      {TIPOS_DE_AVISO.map(({ qual, titulo, descricao }) => {
        const ligado = preferencias?.[qual] ?? false;
        return (
          <Pressable
            key={qual}
            accessibilityRole="switch"
            accessibilityLabel={titulo}
            accessibilityHint={descricao}
            accessibilityState={{ checked: ligado, disabled: !preferencias }}
            disabled={!preferencias}
            onPress={() => void mudar(qual)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 56, opacity: pressed ? 0.7 : 1 })}>
            <View style={{ flex: 1, gap: Spacing.half }}>
              <ThemedText>{titulo}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {descricao}
              </ThemedText>
            </View>
            {/* Ligado: o trilho no fio e a bolinha à direita; não só pela cor. */}
            <View
              style={{
                width: 46,
                height: 28,
                borderRadius: 14,
                padding: 3,
                justifyContent: 'center',
                alignItems: ligado ? 'flex-end' : 'flex-start',
                backgroundColor: ligado ? theme.accent : theme.backgroundSelected,
                borderWidth: 1,
                borderColor: ligado ? theme.accent : theme.outline,
              }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: ligado ? theme.background : theme.textSecondary }} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
