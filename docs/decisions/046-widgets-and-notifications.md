# 046 — Widgets e avisos

**Status:** Aceita (pedido do casal, 2026-12-08). Tira "notificações" da lista de fora do MVP ([mvp.md](../product/mvp.md)) e realiza parte das ideias de [future.md](../product/future.md#notificações).

## Contexto
O casal quer o Laço também fora do app: na tela inicial do celular e em avisos que convidem a viver e a lembrar. O princípio de [future.md](../product/future.md#notificações) continua: **convidar, nunca cobrar produtividade**.

## Decisão

### Widgets (Android)
- **"Laço"**: o próximo momento ("Paraty · faltam 3 dias", ou o que está Vivendo agora). Sem nada pela frente, um convite. Tem um botão **"+ desejo"**, que abre o criar desejo direto, sem nenhuma configuração. Tocar no momento abre a experiência.
- **"Nossa memória"**: a foto de destaque de uma memória do álbum, com o título e quando foi; troca a cada dia. Tocar abre a memória.
- Os dois são escolhidos ao adicionar widgets na tela inicial. Mostram o que o app viu da última vez que foi aberto: o widget não acessa o servidor sozinho.

### Avisos (notificações)
| Aviso | Quando | Para quem |
|---|---|---|
| **A outra pessoa escreveu** | A outra pessoa escreve a impressão ("A Bia também escreveu sobre esse dia. Já dá para ler."), só para quem **já escreveu a própria**, sem mostrar o texto: a regra de privacidade ([ADR 005](./005-memory-and-impressions.md)) esconde até se a outra pessoa escreveu, para quem ainda não escreveu. Ou guarda fotos ("A Bia guardou fotos novas."), no máximo um aviso de fotos por experiência por dia. | Quem não fez |
| **Amanhã começa** | Na véspera do dia de início de uma experiência em Planejamento, às 19h. | Os dois |
| **Começou** | Quando a experiência passa para Vivendo (à mão ou pela automação). | Os dois |
| **Convite à impressão** | No dia seguinte ao fim (finalizar), às 10h, só para quem ainda não escreveu a própria impressão. | Cada um |

- **Na voz do álbum**, sem cobrança e sem pontos de exclamação em série.
- **Nunca entre 22h e 8h**, no fuso do Laço: o que cairia nesse intervalo espera até as 8h.
- Sem limite diário: todos são entregues.
- **Cada tipo pode ser desligado em Ajustes**, por pessoa ("Avisos"): a outra pessoa escreveu, antes e no começo, convite à impressão.
- Tocar no aviso abre a experiência ou a memória.

## Como funciona
- **Avisos pelo servidor:** os eventos (impressão, foto, mudança de estado) entram numa fila no banco (`avisos`), já com o horário de envio respeitando o silêncio e as preferências. A cada minuto, o `pg_cron` (já usado na [ADR 019](./019-automation-implementation.md)) envia o que venceu ao serviço de push do Expo pelo `pg_net`, direto do banco: sem Edge Function e sem segredo guardado. Cada aparelho registra o seu token (`dispositivos`).
- **Por que tudo pelo servidor:** os eventos acontecem no aparelho da outra pessoa, ou com o app fechado (a automação do início). Um só caminho é mais simples do que misturar avisos agendados no aparelho com avisos do servidor.
- **Widgets:** `react-native-android-widget`, que permite o toque abrir uma tela do app (`laco://experiencia/…`, `laco://criar`). O `expo-widgets` oficial foi avaliado e descartado: no Android, o toque num widget dele só redesenha o widget, sem abrir o app. A foto vai embutida como miniatura, porque os links assinados do Storage expiram.
- **Só Android:** é o que o casal usa. iOS fica para quando houver necessidade.

## Consequências
- O app deixa de rodar no Expo Go (widgets e push exigem código nativo): os testes passam a ser numa **versão de desenvolvimento** (`expo-dev-client`) ou num APK.
- Push no Android exige um projeto Firebase: o `google-services.json` no app e a chave FCM enviada ao EAS. É configuração do dono do projeto.
- Migração `20261208120000_avisos.sql` (tabelas `dispositivos` e `avisos`, preferências em `membros`, gatilhos, envio), aplicada no projeto real pelo usuário, que também precisa ativar a extensão `pg_net`.

## Implementação (2026-12-08)
- **Banco:** [`20261208120000_avisos.sql`](../../supabase/migrations/20261208120000_avisos.sql). Preferências em `membros` (`avisar_outra_pessoa`, `avisar_comeco`, `avisar_impressao`); `dispositivos` (RPC `registrar_dispositivo` e `esquecer_dispositivo`); fila `avisos` com chave única por acontecimento; `interno_horario_de_aviso` (silêncio no fuso do Laço); gatilhos em `impressoes`, `registros` e `experiencias`; `gerar_avisos_de_vespera` (de hora em hora) e `despachar_avisos` (a cada minuto, pelo `pg_net`). Testes em `supabase/tests/avisos.mjs`.
- **App:** `services/avisos.ts` (registro do celular, preferências, rota do toque), `components/avisos-do-app.tsx` (registra e abre a tela do aviso), seção "Avisos" em Ajustes; `services/widgets.ts` (o que mostrar), `widgets/` (desenho, retrato em arquivo, tarefa do Android), `index.ts` (registra a tarefa antes do Expo Router).
- **Testes:** o Jest passou a registrar a simulação do detector do gesture-handler também pelo nome do módulo (`src/__tests__/apoio/gestos.js`); sem isso, algumas telas falhavam de forma intermitente.

## O que o dono do projeto precisa fazer
1. **Supabase real:** ativar a extensão `pg_net` (Database → Extensions) e aplicar a migração `20261208120000_avisos.sql`.
2. **Firebase (push no Android):** criar um projeto no Firebase com o app Android `com.xrickzin.laco`, baixar o `google-services.json` para `app/` e acrescentar `"googleServicesFile": "./google-services.json"` em `expo.android` no `app.json`; gerar a chave de conta de serviço (FCM V1) e enviá-la ao EAS (`eas credentials` → Android → Push Notifications). Sem isso, o app funciona, mas o celular não se registra para avisos.
3. **Versão de desenvolvimento:** `eas build -p android --profile development` e instalar o APK; depois, `npx expo start` com o celular. Os widgets e os avisos não funcionam no Expo Go (o resto do app continua funcionando nele).
